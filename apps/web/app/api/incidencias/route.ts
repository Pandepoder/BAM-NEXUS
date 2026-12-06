import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import { randomUUID } from "crypto";
import { and, desc, eq, gte, inArray, or, sql } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { motivoSiAdjuntosAjenos, urlsDeAdjuntos } from "@/lib/archivos";
import { puedeLevantarComoAviso, requireLiderParaIncidencias } from "@/lib/authorization";
import { camposDeTextoDeIncidencia, seccionPorId } from "@/lib/campos-incidencia";
import { esCategoriaValida, esPrioridadValida } from "@/lib/categorias-incidencia";
import { getDatabaseClient } from "@/lib/db-client";
import { ESTADOS_ABIERTOS } from "@/lib/estados-incidencia";
import { crearUnaSolaVez } from "@/lib/idempotencia";
import { esUuid } from "@/lib/ids";
import { esAlcanceCliente, esAlcancePm, incidentScopeCondition } from "@/lib/incident-visibility";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { withOutbox } from "@/lib/outbox-helper";
import { motivoAsignacionFueraDeAlcance, puedeSobreIncidencia } from "@/lib/permisos-incidencias";
import { registrarError } from "@/lib/registro";

const { eventReports } = schema;

const DIAS_DE_RESUELTAS = 30;
const MAXIMO_DE_PUNTOS = 2000;

export async function GET(_request: Request) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();

  const db = getDatabaseClient();

  try {
    const actorId = actor.actorId as string;
    const alcance = await resolveUserNetworkScope(actorId);

    const visibilidad = incidentScopeCondition(alcance);
    const hace = new Date(Date.now() - DIAS_DE_RESUELTAS * 24 * 60 * 60 * 1000);
    const ventana = or(
      inArray(eventReports.status, ESTADOS_ABIERTOS),
      and(eq(eventReports.status, "resolved"), gte(sql`COALESCE(${eventReports.closedAt}, ${eventReports.updatedAt})`, hace))
    );

    const reports = await db
      .select({
        id: eventReports.id,
        ticketCode: eventReports.ticketCode,
        clientUserId: eventReports.clientUserId,
        priority: eventReports.priority,
        dueAt: eventReports.dueAt,
        title: eventReports.title,
        description: eventReports.description,
        category: eventReports.category,
        status: eventReports.status,
        municipality: eventReports.municipality,
        district: eventReports.district,
        sectionId: eventReports.sectionId,
        assignedToUserId: eventReports.assignedToUserId,
        assignedTeamId: eventReports.assignedTeamId,
        createdByUserId: eventReports.createdByUserId,
        activityTypeId: eventReports.activityTypeId,
        eventDate: eventReports.eventDate,
        createdAt: eventReports.createdAt,
        longitude: eventReports.longitude,
        latitude: eventReports.latitude,
        mediaUrls: eventReports.mediaUrls,
        sectionNum: schema.electoralSections.sectionNum
      })
      .from(eventReports)
      .leftJoin(schema.electoralSections, eq(eventReports.sectionId, schema.electoralSections.id))
      .where(and(visibilidad, ventana))
      .orderBy(desc(eventReports.createdAt))
      .limit(MAXIMO_DE_PUNTOS + 1);

    const truncado = reports.length > MAXIMO_DE_PUNTOS;
    const esAdmin = alcance.isAdmin;
    const esCliente = esAlcanceCliente(alcance);
    const esPm = esAlcancePm(alcance);
    const personas = alcance.commandUserIds ?? [];

    const geoJson = {
      type: "FeatureCollection",
      truncado,
      diasDeResueltas: DIAS_DE_RESUELTAS,
      features: reports.slice(0, MAXIMO_DE_PUNTOS).map((report) => {
        const esActividad = report.activityTypeId != null;
        const incidencia = {
          createdByUserId: report.createdByUserId,
          clientUserId: report.clientUserId,
          assignedToUserId: report.assignedToUserId,
          assignedTeamId: report.assignedTeamId,
          description: report.description
        };
        return {
          type: "Feature",
          properties: {
            id: report.id,
            ticketCode: report.ticketCode,
            clientUserId: report.clientUserId,
            priority: report.priority,
            dueAt: report.dueAt,
            title: report.title,
            description: report.description,
            category: report.category,
            status: report.status,
            municipality: report.municipality,
            district: report.district,
            sectionId: report.sectionId,
            sectionNum: report.sectionNum,
            assignedToUserId: esCliente ? null : report.assignedToUserId,
            assignedTeamId: esCliente ? null : report.assignedTeamId,
            eventDate: report.eventDate,
            mediaUrls: Array.isArray(report.mediaUrls) ? report.mediaUrls : [],
            createdAt: report.createdAt,
            esActividad,
            puedeActualizar: !esActividad && puedeSobreIncidencia("actualizar", incidencia, actorId, esAdmin, alcance.teamIds, personas, { esCliente, esPm }),
            puedeBorrar: !esActividad && puedeSobreIncidencia("borrar", incidencia, actorId, esAdmin, alcance.teamIds, personas, { esCliente, esPm })
          },
          geometry: {
            type: "Point",
            coordinates: [Number(report.longitude), Number(report.latitude)]
          }
        };
      })
    };

    return NextResponse.json(geoJson);
  } catch (error: unknown) {
    registrarError("Failed to fetch reports", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const sesion = await actorFromSession();
  if (!sesion) return unauthorized();
  const alcanceDeQuienLevanta = await resolveUserNetworkScope(sesion.actorId);
  const esCliente = esAlcanceCliente(alcanceDeQuienLevanta);
  const esPm = esAlcancePm(alcanceDeQuienLevanta);
  const coordina = !esCliente && (alcanceDeQuienLevanta.isAdmin || esPm || alcanceDeQuienLevanta.isLeader);
  const esAviso = !esCliente && !coordina && puedeLevantarComoAviso(sesion.roles);

  const actor = esCliente || esAviso ? sesion : await requireLiderParaIncidencias();
  if (actor instanceof NextResponse) return actor;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const {
      title,
      description,
      latitude = 0,
      longitude = 0,
      category,
      municipality,
      district,
      eventDate,
      dueAt,
      priority,
      sectionId,
      mediaUrls,
      clientRequestId
    } = body;

    // Un cliente o un aviso no puede autoasignarse ni elegir otro dueño cliente.
    const assignedToUserId = esCliente || esAviso ? null : (typeof body.assignedToUserId === "string" && body.assignedToUserId ? body.assignedToUserId : null);
    const assignedTeamId = esCliente || esAviso ? null : (typeof body.assignedTeamId === "string" && body.assignedTeamId ? body.assignedTeamId : null);
    let clientUserId: string | null = esCliente ? actor.actorId : null;

    if (!esCliente && !esAviso && body.clientUserId !== undefined && body.clientUserId !== null && body.clientUserId !== "") {
      if (!esUuid(body.clientUserId)) {
        return NextResponse.json({ error: "El cliente seleccionado no es válido.", campo: "clientUserId" }, { status: 400 });
      }
      const [cli] = await getDatabaseClient()
        .select({ id: schema.userProfiles.id })
        .from(schema.userProfiles)
        .where(and(eq(schema.userProfiles.id, body.clientUserId), eq(schema.userProfiles.status, "active")))
        .limit(1);
      if (!cli) {
        return NextResponse.json({ error: "El cliente seleccionado no existe o no está activo.", campo: "clientUserId" }, { status: 400 });
      }
      clientUserId = cli.id;
    }

    if (clientRequestId !== undefined && clientRequestId !== null && !esUuid(clientRequestId)) {
      return NextResponse.json({ error: "La clave de la solicitud no es válida.", campo: "clientRequestId" }, { status: 400 });
    }

    if (!title || !description || !category) {
      return NextResponse.json({ error: "Faltan datos obligatorios del ticket (título, descripción y departamento)." }, { status: 400 });
    }

    const puedeAceptar = !esCliente && (actor.roles.includes("admin") || actor.roles.includes("pm") || actor.roles.includes("direction"));

    if (!esCategoriaValida(category)) {
      const categoriaTexto = typeof category === "string" ? category : "inválida";
      return NextResponse.json(
        { error: `La categoría "${categoriaTexto}" no existe. Elige un departamento de la lista.`, campo: "category" },
        { status: 400 }
      );
    }

    const finalPriority = priority === undefined || priority === null || priority === "" ? "media" : priority;
    if (!esPrioridadValida(finalPriority)) {
      return NextResponse.json({ error: "La prioridad elegida no es válida.", campo: "priority" }, { status: 400 });
    }

    let parsedDueAt: Date | null = null;
    if (dueAt !== undefined && dueAt !== null && dueAt !== "") {
      const d = typeof dueAt === "string" || typeof dueAt === "number" ? new Date(dueAt) : new Date(NaN);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "La fecha compromiso no es válida.", campo: "dueAt" }, { status: 400 });
      }
      parsedDueAt = d;
    }

    const textos = camposDeTextoDeIncidencia({ title, description, category, eventDate }, true);
    if (!textos.ok) return NextResponse.json({ error: textos.error, campo: textos.campo }, { status: 400 });

    const lat = Number(latitude ?? 0);
    const lng = Number(longitude ?? 0);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ error: "Las coordenadas indicadas no son válidas.", campo: "latitude" }, { status: 400 });
    }

    if (!esCliente) {
      const motivoDestino = motivoAsignacionFueraDeAlcance(alcanceDeQuienLevanta, { assignedToUserId, assignedTeamId });
      if (motivoDestino) {
        return NextResponse.json({ error: motivoDestino }, { status: 403 });
      }
    }

    const id = randomUUID();
    let newReport: typeof eventReports.$inferSelect | null = null;

    const parsedEventDate = textos.valores.eventDate ?? undefined;
    const safeMediaUrls = Array.isArray(mediaUrls) ? mediaUrls : [];
    const adjuntosAjenos = await motivoSiAdjuntosAjenos(actor.actorId, urlsDeAdjuntos(safeMediaUrls));
    if (adjuntosAjenos) return NextResponse.json({ error: adjuntosAjenos, campo: "mediaUrls" }, { status: 400 });

    let finalSectionId: string | undefined = undefined;
    let detectedSectionMuni: string | null = null;
    if (!esCliente && sectionId) {
      const elegida = await seccionPorId(sectionId);
      if (!elegida) return NextResponse.json({ error: "La sección elegida no existe.", campo: "sectionId" }, { status: 400 });
      finalSectionId = elegida.id;
      detectedSectionMuni = elegida.municipio;
    }

    const municipioTexto = !esCliente && typeof municipality === "string" && municipality.trim() ? municipality.trim().slice(0, 100) : null;
    const finalMunicipality = detectedSectionMuni ?? municipioTexto;
    const finalDistrict = !esCliente && typeof district === "string" && district.trim() ? district.trim().slice(0, 60) : null;

    const resultado = await crearUnaSolaVez({
      clave: typeof clientRequestId === "string" ? clientRequestId : null,
      indice: "event_reports_client_request_idx",
      buscar: async (clave: string) => {
        const [previa] = await getDatabaseClient().select().from(eventReports).where(eq(eventReports.clientRequestId, clave)).limit(1);
        return previa;
      },
      creadaPor: (fila) => fila.createdByUserId,
      quien: actor.actorId,
      crear: async () => {
        await withOutbox(
          "event_report",
          id,
          "EventReportCreated.v1",
          {
            id,
            title: textos.valores.title,
            description: textos.valores.description,
            category,
            priority: finalPriority,
            clientUserId,
            dueAt: parsedDueAt,
            assignedToUserId,
            assignedTeamId,
            mediaUrls: safeMediaUrls
          },
          actor.actorId,
          async (tx) => {
            const [inserted] = await tx
              .insert(eventReports)
              .values({
                id,
                title: textos.valores.title!,
                description: textos.valores.description!,
                latitude: lat,
                longitude: lng,
                category,
                priority: finalPriority,
                clientUserId,
                dueAt: parsedDueAt,
                municipality: finalMunicipality,
                district: finalDistrict,
                sectionId: finalSectionId,
                assignedToUserId,
                assignedTeamId,
                eventDate: parsedEventDate,
                mediaUrls: safeMediaUrls,
                status: puedeAceptar && !esAviso ? "active" : "pendiente",
                createdByUserId: actor.actorId,
                clientRequestId: typeof clientRequestId === "string" ? clientRequestId : null
              })
              .returning();
            newReport = inserted ?? null;

            await tx.insert(schema.activityHistory).values({
              eventReportId: id,
              actorUserId: actor.actorId,
              kind: "created",
              visibility: "public",
              note: esCliente ? "Pedido enviado por el cliente." : "Ticket registrado en BAM NEXUS."
            });
          }
        );
        return newReport as typeof eventReports.$inferSelect;
      }
    });
    if (!resultado.ok) return NextResponse.json({ error: "Esta solicitud ya se usó.", code: "solicitud_repetida" }, { status: 409 });
    if (resultado.repetida) return NextResponse.json(resultado.fila, { status: 200 });

    return NextResponse.json(newReport, { status: 201 });
  } catch (error: unknown) {
    registrarError("Failed to create report", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
