import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { motivoSiAdjuntosAjenos, urlsDeAdjuntos } from "@/lib/archivos";
import { getDatabaseClient } from "@/lib/db-client";
import { cargarContextoIncidencia, MOTIVO_ES_ACTIVIDAD } from "@/lib/permisos-incidencias";
import { registrarError } from "@/lib/registro";
import { obtenerDetalleTicket } from "@/lib/tickets-detalle";

const LARGO_MAXIMO_COMENTARIO = 2000;

export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  const { id } = await props.params;

  const detalle = await obtenerDetalleTicket(id, actor.actorId);
  if (!detalle) {
    return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
  }
  return NextResponse.json({ comentarios: detalle.comentarios });
}

/**
 * Agrega un comentario al hilo del ticket.
 * - Si el actor es `cliente`, SIEMPRE se fuerza `visibility = 'public'`.
 * - Si el actor es equipo BAM (`admin`/`pm`/`especialista`/etc.), puede elegir `'public'` o `'internal'`.
 */
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  const { id } = await props.params;

  try {
    let body: Record<string, unknown>;
    try {
      const crudo: unknown = await request.json();
      if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) throw new Error("invalid");
      body = crudo as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
    }

    const ctx = await cargarContextoIncidencia(id, actor.actorId);
    if (!ctx.incidencia) {
      return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
    }
    if (ctx.incidencia.activityTypeId) {
      return NextResponse.json({ error: MOTIVO_ES_ACTIVIDAD, code: "es_actividad" }, { status: 409 });
    }

    const note = typeof body.note === "string" ? body.note.trim() : "";
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    if (!note && attachments.length === 0) {
      return NextResponse.json({ error: "Escribe un mensaje o adjunta al menos un archivo.", campo: "note" }, { status: 400 });
    }
    if (note.length > LARGO_MAXIMO_COMENTARIO) {
      return NextResponse.json(
        { error: `El comentario puede tener hasta ${LARGO_MAXIMO_COMENTARIO} caracteres.`, campo: "note" },
        { status: 400 }
      );
    }

    if (attachments.length > 0) {
      const ajenos = await motivoSiAdjuntosAjenos(actor.actorId, urlsDeAdjuntos(attachments));
      if (ajenos) return NextResponse.json({ error: ajenos, campo: "attachments" }, { status: 400 });
    }

    // Regla crítica de privacidad: un cliente jamás puede escribir notas internas.
    const visibility: "public" | "internal" = ctx.esCliente
      ? "public"
      : body.visibility === "internal"
        ? "internal"
        : "public";

    const db = getDatabaseClient();
    const [insertado] = await db.transaction(async (tx) => {
      const filas = await tx
        .insert(schema.activityHistory)
        .values({
          eventReportId: id,
          actorUserId: actor.actorId,
          kind: "note",
          visibility,
          note: note || "Adjuntó archivos al ticket.",
          data: attachments.length > 0 ? { attachments } : null
        })
        .returning({
          id: schema.activityHistory.id,
          createdAt: schema.activityHistory.createdAt
        });

      await tx
        .update(schema.eventReports)
        .set({ updatedAt: new Date() })
        .where(eq(schema.eventReports.id, id));

      return filas;
    });

    return NextResponse.json(
      {
        ok: true,
        id: insertado?.id,
        visibility,
        createdAt: insertado?.createdAt.toISOString()
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    registrarError("Failed to post ticket comment", error);
    return NextResponse.json({ error: "No se pudo guardar el comentario." }, { status: 500 });
  }
}
