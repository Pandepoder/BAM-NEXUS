import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { schema } from "@tonala/shared/database";

import { getDatabaseClient } from "@/lib/db-client";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";
import { cargarContextoIncidencia, motivoSiAvisoPorAceptar, motivoSiNoPuedeAceptar, puedeSobreIncidencia } from "@/lib/permisos-incidencias";

export type AdjuntoTicket = {
  url: string;
  type?: "image" | "video" | "document";
  name?: string;
  size?: number;
};

export type ComentarioDeTicket = {
  id: string;
  kind: string;
  visibility: "public" | "internal";
  note: string;
  attachments: AdjuntoTicket[];
  actorId: string;
  actorNombre: string;
  actorRol: string;
  createdAt: string;
};

export type DetalleDeTicket = {
  id: string;
  folio: string | null;
  titulo: string;
  descripcion: string;
  categoria: string;
  estado: string;
  prioridad: string;
  fechaCompromiso: string | null;
  creada: string;
  actualizada: string;
  cerrada: string | null;
  cancelReason: string | null;
  adjuntos: Array<AdjuntoTicket | string>;
  clienteId: string | null;
  clienteNombre: string | null;
  clienteEmpresa: string | null;
  clienteEmail: string | null;
  creadorNombre: string | null;
  asignadaAId: string | null;
  asignadaNombre: string | null;
  equipoId: string | null;
  equipoNombre: string | null;
};

export type RespuestaDetalleTicket = {
  ticket: DetalleDeTicket;
  comentarios: ComentarioDeTicket[];
  permisos: {
    esCliente: boolean;
    esEquipoBam: boolean;
    puedeCambiarEstado: boolean;
    /** Los estados que el servidor le acepta a esta persona (incluido el actual): «Gestión operativa» no ofrece otros. */
    estadosPermitidos: string[];
    puedeAsignar: boolean;
    puedeComentarInterno: boolean;
    puedeAprobarORechazarEntrega: boolean;
    puedeRetirar: boolean;
  };
};

export type TicketDeCliente = {
  id: string;
  folio: string | null;
  titulo: string;
  descripcion: string;
  categoria: string;
  estado: string;
  prioridad: string;
  fechaCompromiso: string | null;
  creada: string;
  cerrada: string | null;
  cancelReason: string | null;
  adjuntosCount: number;
  comentariosCount: number;
  atiendeEquipo: string | null;
};

export type ClienteActivo = {
  id: string;
  nombre: string;
  email: string;
  empresa: string | null;
};

function normalizarAdjuntosDeData(data: unknown): AdjuntoTicket[] {
  if (!data || typeof data !== "object") return [];
  const raw = (data as { attachments?: unknown }).attachments;
  if (!Array.isArray(raw)) return [];
  const salida: AdjuntoTicket[] = [];
  for (const item of raw) {
    if (item && typeof item === "object" && typeof (item as { url?: unknown }).url === "string") {
      const o = item as { url: string; type?: unknown; name?: unknown; size?: unknown };
      const tipo = o.type === "video" || o.type === "document" || o.type === "image" ? o.type : undefined;
      salida.push({
        url: o.url,
        ...(tipo ? { type: tipo } : {}),
        ...(typeof o.name === "string" ? { name: o.name } : {}),
        ...(typeof o.size === "number" ? { size: o.size } : {})
      });
    }
  }
  return salida;
}

/**
 * Carga un ticket y su hilo de comentarios respetando el aislamiento multi-cliente:
 * - Si el actor no tiene acceso al ticket → `null` (404).
 * - Si el actor es `cliente` → SOLO recibe comentarios con `visibility = 'public'`.
 */
export async function obtenerDetalleTicket(ticketId: string, actorId: string): Promise<RespuestaDetalleTicket | null> {
  const ctx = await cargarContextoIncidencia(ticketId, actorId);
  if (!ctx.incidencia || ctx.incidencia.activityTypeId) return null;

  const db = getDatabaseClient();
  const er = schema.eventReports;
  const creador = alias(schema.userProfiles, "creador_ticket");
  const cliente = alias(schema.userProfiles, "cliente_ticket");
  const asignado = alias(schema.userProfiles, "asignado_ticket");

  const [fila] = await db
    .select({
      id: er.id,
      folio: er.ticketCode,
      titulo: er.title,
      descripcion: er.description,
      categoria: er.category,
      estado: er.status,
      prioridad: er.priority,
      fechaCompromiso: er.dueAt,
      creada: er.createdAt,
      actualizada: er.updatedAt,
      cerrada: er.closedAt,
      cancelReason: er.cancelReason,
      adjuntos: er.mediaUrls,
      clienteId: er.clientUserId,
      clienteNombre: cliente.displayName,
      clienteEmpresa: cliente.companyName,
      clienteEmail: cliente.email,
      creadorNombre: creador.displayName,
      asignadaAId: er.assignedToUserId,
      asignadaNombre: asignado.displayName,
      equipoId: er.assignedTeamId,
      equipoNombre: schema.teams.name
    })
    .from(er)
    .leftJoin(creador, eq(er.createdByUserId, creador.id))
    .leftJoin(cliente, eq(er.clientUserId, cliente.id))
    .leftJoin(asignado, eq(er.assignedToUserId, asignado.id))
    .leftJoin(schema.teams, eq(er.assignedTeamId, schema.teams.id))
    .where(eq(er.id, ticketId))
    .limit(1);

  if (!fila) return null;

  const autor = alias(schema.userProfiles, "autor_comentario");
  const rolAutor = alias(schema.roles, "rol_autor_comentario");

  const historial = await db
    .select({
      id: schema.activityHistory.id,
      kind: schema.activityHistory.kind,
      visibility: schema.activityHistory.visibility,
      note: schema.activityHistory.note,
      data: schema.activityHistory.data,
      actorId: schema.activityHistory.actorUserId,
      actorNombre: autor.displayName,
      actorRol: rolAutor.key,
      createdAt: schema.activityHistory.createdAt
    })
    .from(schema.activityHistory)
    .innerJoin(autor, eq(schema.activityHistory.actorUserId, autor.id))
    .leftJoin(rolAutor, eq(autor.roleId, rolAutor.id))
    .where(
      and(
        eq(schema.activityHistory.eventReportId, ticketId),
        // Regla de privacidad estricta: los clientes jamás ven notas internas.
        ctx.esCliente ? eq(schema.activityHistory.visibility, "public") : undefined
      )
    )
    .orderBy(asc(schema.activityHistory.createdAt));

  const puedeTrabajar = puedeSobreIncidencia(
    "actualizar",
    ctx.incidencia,
    actorId,
    ctx.esAdmin,
    ctx.equipos,
    ctx.personas,
    { esCliente: ctx.esCliente, esPm: ctx.esPm }
  );
  // Las mismas reglas de «por aceptar» que `PATCH /api/incidencias/[id]`, estado por estado.
  const incidencia = ctx.incidencia;
  const estadosPermitidos = Object.keys(ESTADOS_INCIDENCIA).filter(
    (k) =>
      k === incidencia.status ||
      (!motivoSiAvisoPorAceptar(incidencia, actorId, ctx.coordina, k, ctx.equipos, ctx.esCliente) && !motivoSiNoPuedeAceptar(incidencia, actorId, ctx, k))
  );

  return {
    ticket: {
      id: fila.id,
      folio: fila.folio ?? null,
      titulo: fila.titulo,
      descripcion: fila.descripcion,
      categoria: fila.categoria,
      estado: fila.estado,
      prioridad: fila.prioridad,
      fechaCompromiso: fila.fechaCompromiso ? fila.fechaCompromiso.toISOString() : null,
      creada: fila.creada.toISOString(),
      actualizada: fila.actualizada.toISOString(),
      cerrada: fila.cerrada ? fila.cerrada.toISOString() : null,
      cancelReason: fila.cancelReason ?? null,
      adjuntos: Array.isArray(fila.adjuntos) ? (fila.adjuntos as Array<AdjuntoTicket | string>) : [],
      clienteId: fila.clienteId ?? null,
      clienteNombre: fila.clienteNombre ?? null,
      clienteEmpresa: fila.clienteEmpresa ?? null,
      clienteEmail: ctx.esCliente ? null : fila.clienteEmail ?? null,
      creadorNombre: fila.creadorNombre ?? null,
      asignadaAId: ctx.esCliente ? null : fila.asignadaAId ?? null,
      asignadaNombre: fila.asignadaNombre ?? null,
      equipoId: ctx.esCliente ? null : fila.equipoId ?? null,
      equipoNombre: fila.equipoNombre ?? null
    },
    comentarios: historial.map((h) => ({
      id: h.id,
      kind: h.kind,
      visibility: h.visibility === "public" ? "public" : "internal",
      note: h.note ?? "",
      attachments: normalizarAdjuntosDeData(h.data),
      actorId: h.actorId,
      actorNombre: h.actorNombre,
      actorRol: h.actorRol ?? "",
      createdAt: h.createdAt.toISOString()
    })),
    permisos: {
      esCliente: ctx.esCliente,
      esEquipoBam: !ctx.esCliente,
      puedeCambiarEstado: !ctx.esCliente && puedeTrabajar,
      estadosPermitidos,
      puedeAsignar: ctx.asigna,
      puedeComentarInterno: !ctx.esCliente,
      puedeAprobarORechazarEntrega: ctx.esCliente && fila.estado === "en_revision",
      puedeRetirar: ctx.esCliente && fila.estado === "pendiente"
    }
  };
}

/**
 * Portal del Cliente: lista estrictamente los pedidos/tickets propios de `userId`.
 */
export async function listarMisTicketsCliente(userId: string): Promise<TicketDeCliente[]> {
  const db = getDatabaseClient();
  const er = schema.eventReports;

  const filas = await db
    .select({
      id: er.id,
      folio: er.ticketCode,
      titulo: er.title,
      descripcion: er.description,
      categoria: er.category,
      estado: er.status,
      prioridad: er.priority,
      fechaCompromiso: er.dueAt,
      creada: er.createdAt,
      cerrada: er.closedAt,
      cancelReason: er.cancelReason,
      adjuntos: er.mediaUrls,
      equipoNombre: schema.teams.name,
      comentariosCount: sql<number>`(SELECT count(*)::int FROM activity_history ah WHERE ah.event_report_id = ${er.id} AND ah.visibility = 'public' AND ah.kind = 'note')`
    })
    .from(er)
    .leftJoin(schema.teams, eq(er.assignedTeamId, schema.teams.id))
    .where(
      and(
        isNull(er.activityTypeId),
        or(
          eq(er.clientUserId, userId),
          and(isNull(er.clientUserId), eq(er.createdByUserId, userId))
        )
      )
    )
    .orderBy(
      desc(sql`(${er.status} = 'en_revision')`),
      desc(sql`(${er.status} NOT IN ('resolved', 'archived', 'rechazada', 'cancelada'))`),
      desc(er.createdAt)
    )
    .limit(100);

  return filas.map((r) => ({
    id: r.id,
    folio: r.folio ?? null,
    titulo: r.titulo,
    descripcion: r.descripcion,
    categoria: r.categoria,
    estado: r.estado,
    prioridad: r.prioridad,
    fechaCompromiso: r.fechaCompromiso ? r.fechaCompromiso.toISOString() : null,
    creada: r.creada.toISOString(),
    cerrada: r.cerrada ? r.cerrada.toISOString() : null,
    cancelReason: r.cancelReason ?? null,
    adjuntosCount: Array.isArray(r.adjuntos) ? r.adjuntos.length : 0,
    comentariosCount: Number(r.comentariosCount ?? 0),
    atiendeEquipo: r.equipoNombre ?? null
  }));
}

export type PedidoRelacionado = { id: string; folio: string | null; titulo: string; categoria: string };

/**
 * El pedido del que sale uno nuevo («¿Volvió a fallar?», normalmente al escanear el QR de un ticket cerrado).
 * Con el mismo alcance que la ficha: si quien pide no ve ese ticket, `null` y el pedido nuevo sale sin
 * referencia.
 */
export async function pedidoRelacionado(ticketId: string, actorId: string): Promise<PedidoRelacionado | null> {
  const ctx = await cargarContextoIncidencia(ticketId, actorId);
  if (!ctx.incidencia || ctx.incidencia.activityTypeId) return null;
  const er = schema.eventReports;
  const [fila] = await getDatabaseClient()
    .select({ id: er.id, folio: er.ticketCode, titulo: er.title, categoria: er.category })
    .from(er)
    .where(eq(er.id, ticketId))
    .limit(1);
  return fila ? { id: fila.id, folio: fila.folio ?? null, titulo: fila.titulo, categoria: fila.categoria } : null;
}

/** Lista de cuentas activas con rol `cliente` para asignación y filtros de Admin/PM. */
export async function listarClientesActivos(): Promise<ClienteActivo[]> {
  const db = getDatabaseClient();
  const filas = await db
    .select({
      id: schema.userProfiles.id,
      nombre: schema.userProfiles.displayName,
      email: schema.userProfiles.email,
      empresa: schema.userProfiles.companyName
    })
    .from(schema.userProfiles)
    .innerJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
    .where(and(eq(schema.roles.key, "cliente"), eq(schema.userProfiles.status, "active")))
    .orderBy(asc(schema.userProfiles.displayName));
  return filas;
}
