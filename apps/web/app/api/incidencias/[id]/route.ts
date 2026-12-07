import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import { and, eq } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { motivoSiAdjuntosAjenos, urlsDeAdjuntos } from "@/lib/archivos";
import { camposDeTextoDeIncidencia, territorioDeIncidencia } from "@/lib/campos-incidencia";
import { accionesDeAuditoria, cambiosDelTicket, notasDeCambios } from "@/lib/cambios-ticket";
import { esPrioridadValida } from "@/lib/categorias-incidencia";
import { getDatabaseClient } from "@/lib/db-client";
import { ESTADOS_INCIDENCIA, esEstadoValido } from "@/lib/estados-incidencia";
import { esUuid } from "@/lib/ids";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import {
  MOTIVO_ACTUALIZAR,
  MOTIVO_BORRAR,
  MOTIVO_BORRAR_AVISO,
  MOTIVO_CAMPOS_SOLO_BAM,
  MOTIVO_CONTENIDO_CERRADO,
  MOTIVO_ES_ACTIVIDAD,
  MOTIVO_RETIRADO,
  cargarContextoIncidencia,
  motivoAsignacionFueraDeAlcance,
  motivoSiAvisoPorAceptar,
  motivoSiNoPuedeAceptar,
  puedeSobreIncidencia
} from "@/lib/permisos-incidencias";
import { registrarError } from "@/lib/registro";
import { obtenerDetalleTicket } from "@/lib/tickets-detalle";

const { eventReports } = schema;

/** Una cuenta activa y su rol, para validar a quién se asigna o vincula un ticket. */
async function personaActiva(id: string): Promise<{ id: string; roleKey: string } | null> {
  const [fila] = await getDatabaseClient()
    .select({ id: schema.userProfiles.id, roleKey: schema.roles.key })
    .from(schema.userProfiles)
    .innerJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
    .where(and(eq(schema.userProfiles.id, id), eq(schema.userProfiles.status, "active")))
    .limit(1);
  return fila ?? null;
}

/** Lo que el cliente recibe de vuelta: sin los identificadores internos de BAM (el GET ya los ocultaba). */
function paraCliente(fila: typeof eventReports.$inferSelect) {
  const { assignedToUserId: _a, assignedTeamId: _e, createdByUserId: _c, closedByUserId: _x, ...visible } = fila;
  return visible;
}

export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  const { id } = await props.params;

  try {
    const detalle = await obtenerDetalleTicket(id, actor.actorId);
    if (!detalle) {
      return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
    }
    return NextResponse.json(detalle);
  } catch (error: unknown) {
    registrarError("Failed to fetch ticket detail", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const actor = await actorFromSession();
  if (!actor) return unauthorized();

  const id = params.id;

  try {
    let body: Record<string, unknown>;
    try {
      const crudo: unknown = await request.json();
      if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) throw new Error("no es un objeto");
      body = crudo as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
    }

    const { incidencia, esAdmin, esPm, esCliente, equipos, personas, coordina } = await cargarContextoIncidencia(id, actor.actorId);
    if (!incidencia) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    if (!puedeSobreIncidencia("actualizar", incidencia, actor.actorId, esAdmin, equipos, personas, { esCliente, esPm })) {
      return NextResponse.json({ error: MOTIVO_ACTUALIZAR }, { status: 403 });
    }

    const motivoAviso = motivoSiAvisoPorAceptar(
      incidencia,
      actor.actorId,
      coordina,
      typeof body.status === "string" ? body.status : body.status === undefined ? undefined : "",
      equipos,
      esCliente
    );
    if (motivoAviso) {
      return NextResponse.json({ error: motivoAviso, code: "por_aceptar" }, { status: 403 });
    }
    const motivoAceptar = motivoSiNoPuedeAceptar(
      incidencia,
      actor.actorId,
      { esAdmin, esPm, esCliente },
      typeof body.status === "string" ? body.status : body.status === undefined ? undefined : ""
    );
    if (motivoAceptar) {
      return NextResponse.json({ error: motivoAceptar, code: "por_aceptar" }, { status: 403 });
    }
    if (incidencia.activityTypeId) {
      return NextResponse.json({ error: MOTIVO_ES_ACTIVIDAD, code: "es_actividad" }, { status: 409 });
    }

    // Bloquear campos administrativos para clientes externos
    const tocaCamposInternos =
      body.assignedToUserId !== undefined ||
      body.assignedTeamId !== undefined ||
      body.clientUserId !== undefined ||
      body.priority !== undefined ||
      body.dueAt !== undefined ||
      body.municipality !== undefined ||
      body.district !== undefined ||
      body.sectionId !== undefined;
    if (esCliente && tocaCamposInternos) {
      return NextResponse.json({ error: MOTIVO_CAMPOS_SOLO_BAM }, { status: 403 });
    }
    // Lo que el cliente pidió (título, descripción, categoría, adjuntos) solo lo corrige mientras BAM no
    // lo acepta: después, quitar un adjunto podía borrar de la lista los entregables que subió BAM.
    const tocaContenido =
      body.title !== undefined ||
      body.description !== undefined ||
      body.category !== undefined ||
      body.eventDate !== undefined ||
      body.mediaUrls !== undefined;
    if (esCliente && tocaContenido && incidencia.status !== "pendiente") {
      return NextResponse.json({ error: MOTIVO_CONTENIDO_CERRADO }, { status: 403 });
    }

    const reasigna = body.assignedToUserId !== undefined || body.assignedTeamId !== undefined;
    if (reasigna) {
      const alcance = await resolveUserNetworkScope(actor.actorId);
      if (!alcance.permisos.coordina) {
        return NextResponse.json(
          { error: "Solo administración, PM o quien tiene el permiso de abrir pedidos puede reasignar un ticket." },
          { status: 403 }
        );
      }
      const motivoDestino = motivoAsignacionFueraDeAlcance(alcance, {
        assignedToUserId: body.assignedToUserId,
        assignedTeamId: body.assignedTeamId
      });
      if (motivoDestino) {
        return NextResponse.json({ error: motivoDestino }, { status: 403 });
      }
    }

    const { status, district, assignedToUserId, assignedTeamId, priority, dueAt, clientUserId, mediaUrls, statusNote } = body;

    const [guardada] = await getDatabaseClient()
      .select({
        title: eventReports.title,
        description: eventReports.description,
        category: eventReports.category,
        municipality: eventReports.municipality,
        sectionId: eventReports.sectionId,
        mediaUrls: eventReports.mediaUrls,
        status: eventReports.status
      })
      .from(eventReports)
      .where(eq(eventReports.id, id))
      .limit(1);
    if (!guardada) return NextResponse.json({ error: "Report not found" }, { status: 404 });

    const siCambia = (campo: "title" | "description" | "category" | "municipality" | "sectionId") => {
      const v = body[campo];
      const actual = guardada[campo] ?? "";
      return v === undefined || (v ?? "") === actual ? undefined : v;
    };

    const textos = camposDeTextoDeIncidencia(
      { title: siCambia("title"), description: siCambia("description"), category: siCambia("category"), eventDate: body.eventDate },
      false
    );
    if (!textos.ok) return NextResponse.json({ error: textos.error, campo: textos.campo }, { status: 400 });
    const territorio = await territorioDeIncidencia(
      { municipality: siCambia("municipality"), sectionId: siCambia("sectionId") },
      { municipality: guardada.municipality, sectionId: guardada.sectionId }
    );
    if (!territorio.ok) return NextResponse.json({ error: territorio.error, campo: territorio.campo }, { status: 400 });

    const updatePayload: Record<string, unknown> = { ...textos.valores, ...territorio.valores };

    if (priority !== undefined) {
      if (!esPrioridadValida(priority)) {
        return NextResponse.json({ error: "La prioridad indicada no es válida.", campo: "priority" }, { status: 400 });
      }
      updatePayload.priority = priority;
    }

    if (dueAt !== undefined) {
      if (dueAt === null || dueAt === "") {
        updatePayload.dueAt = null;
      } else {
        const d = typeof dueAt === "string" || typeof dueAt === "number" ? new Date(dueAt) : new Date(NaN);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: "La fecha compromiso no es válida.", campo: "dueAt" }, { status: 400 });
        }
        updatePayload.dueAt = d;
      }
    }

    if (clientUserId !== undefined) {
      if (!esAdmin && !esPm) {
        return NextResponse.json({ error: "Solo administración o PM puede vincular un cliente al ticket." }, { status: 403 });
      }
      if (clientUserId === null || clientUserId === "") {
        updatePayload.clientUserId = null;
      } else {
        if (!esUuid(clientUserId)) {
          return NextResponse.json({ error: "El cliente seleccionado no es válido.", campo: "clientUserId" }, { status: 400 });
        }
        const cli = await personaActiva(clientUserId);
        if (!cli) {
          return NextResponse.json({ error: "El cliente seleccionado no existe o no está activo.", campo: "clientUserId" }, { status: 400 });
        }
        if (cli.roleKey !== "cliente") {
          return NextResponse.json({ error: "Solo una cuenta de cliente puede ser la dueña del ticket.", campo: "clientUserId" }, { status: 400 });
        }
        updatePayload.clientUserId = cli.id;
      }
    }

    if (mediaUrls !== undefined) {
      if (!Array.isArray(mediaUrls)) {
        return NextResponse.json({ error: "La lista de adjuntos no es válida.", campo: "mediaUrls" }, { status: 400 });
      }
      const prevUrls = urlsDeAdjuntos(guardada.mediaUrls);
      const nextUrls = urlsDeAdjuntos(mediaUrls);
      const ajenos = await motivoSiAdjuntosAjenos(actor.actorId, nextUrls, prevUrls);
      if (ajenos) return NextResponse.json({ error: ajenos, campo: "mediaUrls" }, { status: 400 });
      updatePayload.mediaUrls = mediaUrls;
    }

    let notaDeEstado: string | null = null;
    if (status !== undefined) {
      if (!esEstadoValido(status)) {
        return NextResponse.json({ error: `El estado "${typeof status === "string" ? status : ""}" no existe.` }, { status: 400 });
      }
      if (status === "cambios_solicitados" && esCliente) {
        const textoMotivo = typeof statusNote === "string" ? statusNote.trim() : "";
        if (!textoMotivo) {
          return NextResponse.json(
            { error: "Describe brevemente qué cambios necesitas antes de devolver el entregable.", campo: "statusNote" },
            { status: 400 }
          );
        }
        notaDeEstado = textoMotivo.slice(0, 2000);
      } else if (typeof statusNote === "string" && statusNote.trim()) {
        notaDeEstado = statusNote.trim().slice(0, 2000);
      }

      updatePayload.status = status;
      const cerrada = ESTADOS_INCIDENCIA[status]!.cerrada;
      updatePayload.closedAt = cerrada ? new Date() : null;
      updatePayload.closedByUserId = cerrada ? actor.actorId : null;
      if (!coordina && status === "rechazada" && (incidencia.createdByUserId === actor.actorId || esCliente)) {
        updatePayload.cancelReason = MOTIVO_RETIRADO;
      }
    }

    if (district !== undefined) {
      if (district !== null && (typeof district !== "string" || district.length > 60)) {
        return NextResponse.json({ error: "El distrito no es válido.", campo: "district" }, { status: 400 });
      }
      updatePayload.district = district || null;
    }
    // A quién se asigna: una persona activa del equipo (nunca un cliente) o un equipo que exista. Un
    // identificador mal formado respondía 500 desde la base.
    if (assignedToUserId !== undefined) {
      if (assignedToUserId === null || assignedToUserId === "") {
        updatePayload.assignedToUserId = null;
      } else {
        if (!esUuid(assignedToUserId)) {
          return NextResponse.json({ error: "La persona asignada no es válida.", campo: "assignedToUserId" }, { status: 400 });
        }
        const persona = await personaActiva(assignedToUserId);
        if (!persona) {
          return NextResponse.json({ error: "La persona asignada no existe o no está activa.", campo: "assignedToUserId" }, { status: 400 });
        }
        if (persona.roleKey === "cliente") {
          return NextResponse.json({ error: "Un ticket se asigna a alguien del equipo de BAM, no a un cliente.", campo: "assignedToUserId" }, { status: 400 });
        }
        updatePayload.assignedToUserId = persona.id;
      }
    }
    if (assignedTeamId !== undefined) {
      if (assignedTeamId === null || assignedTeamId === "") {
        updatePayload.assignedTeamId = null;
      } else {
        if (!esUuid(assignedTeamId)) {
          return NextResponse.json({ error: "El equipo asignado no es válido.", campo: "assignedTeamId" }, { status: 400 });
        }
        const [equipo] = await getDatabaseClient()
          .select({ id: schema.teams.id })
          .from(schema.teams)
          .where(eq(schema.teams.id, assignedTeamId))
          .limit(1);
        if (!equipo) {
          return NextResponse.json({ error: "El equipo asignado no existe.", campo: "assignedTeamId" }, { status: 400 });
        }
        updatePayload.assignedTeamId = equipo.id;
      }
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }
    updatePayload.updatedAt = new Date();

    let updatedReport: typeof eventReports.$inferSelect | null = null;

    await getDatabaseClient().transaction(async (tx) => {
      const [updated] = await tx
        .update(eventReports)
        .set(updatePayload)
        .where(eq(eventReports.id, id))
        .returning();
      updatedReport = updated ?? null;

      if (typeof status === "string" && status !== guardada.status) {
        const etiquetaEstado = ESTADOS_INCIDENCIA[status]?.label ?? status;
        const resumenCambio = notaDeEstado
          ? `Estado cambiado a «${etiquetaEstado}»: ${notaDeEstado}`
          : `Estado actualizado a «${etiquetaEstado}».`;
        await tx.insert(schema.activityHistory).values({
          eventReportId: id,
          actorUserId: actor.actorId,
          kind: status === "resolved" ? "completed" : status === "rechazada" ? "cancelled" : "edited",
          visibility: "public",
          note: resumenCambio,
          data: { fromStatus: guardada.status, toStatus: status }
        });
      }

      // Todo cambio que no es de estado también deja huella: en el historial del ticket y, si es de
      // gobierno (asignación, prioridad, fecha, cliente, estado), en `audit_logs`.
      const cambios = cambiosDelTicket(
        {
          status: guardada.status,
          priority: incidencia.priority ?? null,
          assignedToUserId: incidencia.assignedToUserId,
          assignedTeamId: incidencia.assignedTeamId,
          clientUserId: incidencia.clientUserId ?? null,
          dueAt: incidencia.dueAt ?? null,
          title: guardada.title,
          description: guardada.description,
          category: guardada.category,
          mediaUrls: urlsDeAdjuntos(guardada.mediaUrls)
        },
        "mediaUrls" in updatePayload ? { ...updatePayload, mediaUrls: urlsDeAdjuntos(updatePayload.mediaUrls) } : updatePayload
      );
      const notas = notasDeCambios(cambios, esCliente);
      for (const [visibilidad, texto] of [["public", notas.publica], ["internal", notas.interna]] as const) {
        if (!texto) continue;
        await tx.insert(schema.activityHistory).values({
          eventReportId: id,
          actorUserId: actor.actorId,
          kind: visibilidad === "internal" && cambios.some((c) => c.campo === "assignedToUserId" || c.campo === "assignedTeamId") ? "reassigned" : "edited",
          visibility: visibilidad,
          note: texto,
          data: { campos: cambios.map((c) => c.campo) }
        });
      }
      for (const accion of accionesDeAuditoria(cambios)) {
        await tx.insert(schema.auditLogs).values({
          actorUserId: actor.actorId,
          action: accion.action,
          entityType: "event_report",
          entityId: id,
          correlationId: actor.correlationId,
          beforeData: accion.antes,
          afterData: accion.despues
        });
      }
    });

    if (!updatedReport) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const fila: typeof eventReports.$inferSelect = updatedReport;
    return NextResponse.json(esCliente ? paraCliente(fila) : fila);
  } catch (error: unknown) {
    registrarError("Failed to update report", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const actor = await actorFromSession();
  if (!actor) return unauthorized();

  const id = params.id;

  try {
    const { incidencia, esAdmin, esPm, esCliente, equipos, personas, coordina } = await cargarContextoIncidencia(id, actor.actorId);
    if (!incidencia) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    if (!coordina || esCliente) {
      return NextResponse.json({ error: MOTIVO_BORRAR_AVISO }, { status: 403 });
    }
    if (!puedeSobreIncidencia("borrar", incidencia, actor.actorId, esAdmin, equipos, personas, { esCliente, esPm })) {
      return NextResponse.json({ error: MOTIVO_BORRAR }, { status: 403 });
    }
    if (incidencia.activityTypeId) {
      return NextResponse.json({ error: MOTIVO_ES_ACTIVIDAD, code: "es_actividad" }, { status: 409 });
    }

    let deletedReport: typeof eventReports.$inferSelect | null = null;

    await getDatabaseClient().transaction(async (tx) => {
      const [deleted] = await tx
        .delete(eventReports)
        .where(eq(eventReports.id, id))
        .returning();
      deletedReport = deleted ?? null;
    });

    if (!deletedReport) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Report deleted successfully",
      deletedReport
    });
  } catch (error: unknown) {
    registrarError("Failed to delete report", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
