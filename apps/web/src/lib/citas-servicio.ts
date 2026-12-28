import { and, asc, count, eq, gt, gte, inArray, isNotNull, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import {
  enlaceDeReunion,
  esDuracionCita,
  esModalidadCita,
  LARGO_LUGAR_CITA,
  LARGO_MOTIVO_CANCELACION,
  LARGO_MOTIVO_CITA,
  LARGO_NOTA_CITA,
  MAXIMO_CITAS_ABIERTAS,
  motivoSiHorarioInvalido,
  type EstadoCita,
  type ModalidadCita
} from "@/lib/citas";
import { correosDeCita, type AvisoDeCita, type CitaParaCorreo, type Persona } from "@/lib/citas-correos";
import { enviarEnSegundoPlano, urlPublica } from "@/lib/correo";
import { getDatabaseClient } from "@/lib/db-client";
import { esUuid } from "@/lib/ids";
import { esAlcanceCliente, esAlcancePm, incidentScopeCondition } from "@/lib/incident-visibility";
import { resolveUserNetworkScope, type UserNetworkScope } from "@/lib/network-hierarchy";
import { cargarContextoIncidencia, puedeSobreIncidencia } from "@/lib/permisos-incidencias";

/**
 * Citas con clientes (diciembre de 2026; tabla `client_appointments`, migración 0035). Las rutas validan la
 * forma de la petición y llaman aquí: quién pide, quién ve y quién decide viven en un solo lugar.
 *
 * - **Pide** solo el cliente, para sí y, si quiere, sobre uno de sus pedidos.
 * - **Ve** el cliente las suyas; administración y PM, todas; el especialista, las que atiende y las de los
 *   pedidos que ve. Fuera de eso, una cita «no existe» (404).
 * - **Decide** (confirmar, cambiar el horario, rechazar, cancelar) administración y PM; el especialista,
 *   las que atiende y las de los pedidos que puede trabajar, y solo se pone a sí mismo como responsable.
 * - **Cancela** también el cliente la suya mientras no haya pasado.
 */

type Db = ReturnType<typeof getDatabaseClient>;
type FilaCita = typeof schema.clientAppointments.$inferSelect;

export type Fallo = { ok: false; status: number; code: string; message: string };
const fallo = (status: number, code: string, message: string): Fallo => ({ ok: false, status, code, message });

const NO_EXISTE = fallo(404, "no_encontrada", "La cita no existe.");
const ROLES_INTERNOS = ["admin", "pm", "especialista"] as const;

/** Administración (también el maestro) y PM deciden sobre cualquier cita. */
const coordinaCitas = (alcance: UserNetworkScope) => alcance.isMaster || alcance.isAdmin || esAlcancePm(alcance);

/** Los pedidos que ve un alcance, como subconsulta. */
function pedidosQueVe(db: Db, alcance: UserNetworkScope) {
  const er = schema.eventReports;
  return db
    .select({ id: er.id })
    .from(er)
    .where(and(sql`${er.activityTypeId} IS NULL`, incidentScopeCondition(alcance)));
}

/** Qué citas ve un alcance, en SQL. */
function condicionDeCitas(db: Db, alcance: UserNetworkScope): SQL | undefined {
  const ca = schema.clientAppointments;
  if (esAlcanceCliente(alcance)) return eq(ca.clientUserId, alcance.userId);
  if (coordinaCitas(alcance)) return undefined;
  return or(eq(ca.attendedByUserId, alcance.userId), and(isNotNull(ca.ticketId), inArray(ca.ticketId, pedidosQueVe(db, alcance))));
}

/** ¿Decide el especialista sobre esta cita? La atiende, o es de un pedido que puede trabajar. */
async function decideSobre(alcance: UserNetworkScope, cita: FilaCita): Promise<boolean> {
  if (esAlcanceCliente(alcance)) return false;
  if (coordinaCitas(alcance)) return true;
  if (cita.attendedByUserId === alcance.userId) return true;
  if (!cita.ticketId) return false;
  const ctx = await cargarContextoIncidencia(cita.ticketId, alcance.userId);
  if (!ctx.incidencia || ctx.incidencia.activityTypeId) return false;
  return puedeSobreIncidencia("actualizar", ctx.incidencia, alcance.userId, ctx.esAdmin, ctx.equipos, ctx.personas, {
    esCliente: ctx.esCliente,
    esPm: ctx.esPm
  });
}

async function cargarCita(id: string, alcance: UserNetworkScope): Promise<FilaCita | null> {
  if (!esUuid(id)) return null;
  const db = getDatabaseClient();
  const [fila] = await db
    .select()
    .from(schema.clientAppointments)
    .where(and(eq(schema.clientAppointments.id, id), condicionDeCitas(db, alcance)))
    .limit(1);
  return fila ?? null;
}

async function auditar(db: Db, actor: ActorContext, accion: string, citaId: string, antes: unknown, despues: unknown) {
  await db.insert(schema.auditLogs).values({
    actorUserId: actor.actorId,
    action: accion,
    entityType: "client_appointment",
    entityId: citaId,
    correlationId: actor.correlationId,
    beforeData: antes ?? null,
    afterData: despues ?? null
  });
}

// ── Avisos por correo ────────────────────────────────────────────────────────────────────────────

/**
 * Los correos de un cambio (`citas-correos.ts` dice a quién y qué). Van en segundo plano, después de guardar y
 * auditar, y releen la cita: llevan lo que quedó, y un fallo del correo no deshace nada.
 */
function avisarPorCorreo(aviso: AvisoDeCita, citaId: string, actorId: string, atendiaAntes: string | null = null): void {
  enviarEnSegundoPlano(
    async () => {
      const db = getDatabaseClient();
      const ca = schema.clientAppointments;
      const er = schema.eventReports;
      const up = schema.userProfiles;
      const [c] = await db.select().from(ca).where(eq(ca.id, citaId)).limit(1);
      if (!c) return [];
      const [pedido] = c.ticketId
        ? await db
            .select({ folio: er.ticketCode, titulo: er.title, asignado: er.assignedToUserId, equipoId: er.assignedTeamId })
            .from(er)
            .where(eq(er.id, c.ticketId))
            .limit(1)
        : [];
      const [equipoDelPedido] = pedido?.equipoId
        ? await db.select({ lider: schema.teams.leaderId }).from(schema.teams).where(eq(schema.teams.id, pedido.equipoId)).limit(1)
        : [];
      // Quienes trabajan el pedido: la persona asignada y quien lidera el equipo asignado.
      const trabajanElPedido = [pedido?.asignado, equipoDelPedido?.lider].filter((id): id is string => Boolean(id));
      const ids = [c.clientUserId, c.attendedByUserId, atendiaAntes, ...trabajanElPedido].filter((id): id is string => Boolean(id));
      const filas = await db
        .select({ id: up.id, nombre: up.displayName, correo: up.email, empresa: up.companyName, estado: up.status, rol: schema.roles.key })
        .from(up)
        .innerJoin(schema.roles, eq(up.roleId, schema.roles.id))
        .where(or(inArray(up.id, ids), inArray(schema.roles.key, ["admin", "pm"])));
      const porId = new Map(filas.map((f) => [f.id, f]));
      const persona = (id: string | null | undefined): Persona | null => {
        const f = id ? porId.get(id) : undefined;
        return f ? { id: f.id, nombre: f.nombre, correo: f.correo } : null;
      };
      const cliente = porId.get(c.clientUserId);
      if (!cliente) return [];
      const internos = filas.filter((f) => f.rol !== "cliente");
      const coordinadores = internos.filter((f) => f.rol === "admin" || f.rol === "pm");
      const equipo = [...coordinadores.map((f) => f.id), ...trabajanElPedido]
        .map((id) => porId.get(id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f && f.rol !== "cliente"))
        .map((f) => ({ id: f.id, nombre: f.nombre, correo: f.correo }));
      const cita: CitaParaCorreo = {
        id: c.id,
        modalidad: c.modality as ModalidadCita,
        motivo: c.reason,
        solicitada: c.requestedStart.toISOString(),
        alternativa: c.alternativeStart?.toISOString() ?? null,
        duracion: c.durationMinutes,
        programada: c.scheduledStart?.toISOString() ?? null,
        lugar: c.meetingPlace,
        nota: c.bamNote,
        motivoCancelacion: c.cancelReason,
        canceladaPorCliente: Boolean(c.cancelledByUserId && c.cancelledByUserId === c.clientUserId),
        cliente: { id: cliente.id, nombre: cliente.nombre, correo: cliente.correo, empresa: cliente.empresa },
        atiende: persona(c.attendedByUserId),
        pedido: pedido ? { folio: pedido.folio, titulo: pedido.titulo } : null
      };
      return correosDeCita(aviso, {
        actorId,
        cita,
        atendiaAntes: persona(atendiaAntes),
        equipo,
        venElPedido: new Set([...coordinadores.map((f) => f.id), ...trabajanElPedido]),
        inactivos: new Set(filas.filter((f) => f.estado !== "active").map((f) => f.id)),
        url: urlPublica()
      });
    },
    { aviso: `citas.${aviso}`, citaId }
  );
}

const resumen = (c: FilaCita) => ({
  status: c.status,
  scheduledStart: c.scheduledStart?.toISOString() ?? null,
  attendedByUserId: c.attendedByUserId,
  modality: c.modality
});

const textoLimpio = (valor: unknown, maximo: number) =>
  typeof valor === "string" ? valor.replace(/\r\n/g, "\n").trim().slice(0, maximo + 1) : "";

// ── Ver ──────────────────────────────────────────────────────────────────────────────────────────

export type CitaVista = {
  id: string;
  estado: EstadoCita;
  modalidad: ModalidadCita;
  motivo: string;
  solicitada: string;
  alternativa: string | null;
  duracion: number;
  programada: string | null;
  lugar: string | null;
  nota: string | null;
  motivoCancelacion: string | null;
  canceladaPorCliente: boolean;
  creada: string;
  cliente: { id: string; nombre: string; empresa: string | null; correo: string | null; telefono: string | null };
  pedido: { id: string; folio: string | null; titulo: string } | null;
  atiende: { id: string; nombre: string } | null;
  puedeDecidir: boolean;
  puedeCancelar: boolean;
};

export type ListaDeCitas = { citas: CitaVista[]; esCliente: boolean; coordina: boolean };

/** Las citas que ve quien pregunta, las más próximas primero. */
export async function listarCitas(actorId: string, ahora: Date = new Date()): Promise<ListaDeCitas> {
  const alcance = await resolveUserNetworkScope(actorId);
  const esCliente = esAlcanceCliente(alcance);
  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const cliente = alias(schema.userProfiles, "cliente_cita");
  const atiende = alias(schema.userProfiles, "atiende_cita");

  const filas = await db
    .select({
      cita: ca,
      clienteNombre: cliente.displayName,
      clienteEmpresa: cliente.companyName,
      clienteCorreo: cliente.email,
      clienteTelefono: cliente.phone,
      atiendeNombre: atiende.displayName,
      folio: schema.eventReports.ticketCode,
      titulo: schema.eventReports.title
    })
    .from(ca)
    .innerJoin(cliente, eq(ca.clientUserId, cliente.id))
    .leftJoin(atiende, eq(ca.attendedByUserId, atiende.id))
    .leftJoin(schema.eventReports, eq(ca.ticketId, schema.eventReports.id))
    .where(condicionDeCitas(db, alcance))
    .orderBy(asc(sql`coalesce(${ca.scheduledStart}, ${ca.requestedStart})`))
    .limit(300);

  // El especialista que ve una cita porque la atiende no ve por eso el pedido: folio y título solo si lo ve.
  let pedidosVisibles: Set<string> | null = null;
  if (!esCliente && !coordinaCitas(alcance)) {
    const ids = [...new Set(filas.map((f) => f.cita.ticketId).filter((id): id is string => Boolean(id)))];
    pedidosVisibles = new Set(
      ids.length === 0
        ? []
        : (
            await db
              .select({ id: schema.eventReports.id })
              .from(schema.eventReports)
              .where(and(inArray(schema.eventReports.id, ids), incidentScopeCondition(alcance)))
          ).map((f) => f.id)
    );
  }

  const citas: CitaVista[] = [];
  for (const f of filas) {
    const c = f.cita;
    const pasada = c.scheduledStart ? c.scheduledStart.getTime() < ahora.getTime() : false;
    const abierta = c.status === "solicitada" || (c.status === "confirmada" && !pasada);
    const verPedido = c.ticketId && f.titulo && (!pedidosVisibles || pedidosVisibles.has(c.ticketId));
    const decide = !esCliente && abierta && (await decideSobre(alcance, c));
    citas.push({
      id: c.id,
      estado: c.status as EstadoCita,
      modalidad: c.modality as ModalidadCita,
      motivo: c.reason,
      solicitada: c.requestedStart.toISOString(),
      alternativa: c.alternativeStart?.toISOString() ?? null,
      duracion: c.durationMinutes,
      programada: c.scheduledStart?.toISOString() ?? null,
      lugar: c.meetingPlace,
      nota: c.bamNote,
      motivoCancelacion: c.cancelReason,
      canceladaPorCliente: Boolean(c.cancelledByUserId && c.cancelledByUserId === c.clientUserId),
      creada: c.createdAt.toISOString(),
      cliente: {
        id: c.clientUserId,
        nombre: f.clienteNombre,
        empresa: f.clienteEmpresa,
        // Al cliente no le hace falta su propio correo; a BAM, para localizarlo.
        correo: esCliente ? null : f.clienteCorreo,
        telefono: esCliente ? null : (f.clienteTelefono ?? null)
      },
      pedido: verPedido ? { id: c.ticketId!, folio: f.folio ?? null, titulo: f.titulo! } : null,
      atiende: c.attendedByUserId && f.atiendeNombre ? { id: c.attendedByUserId, nombre: f.atiendeNombre } : null,
      puedeDecidir: decide,
      // El cliente cancela la suya; BAM cancela una confirmada (una por confirmar se rechaza).
      puedeCancelar: esCliente ? abierta : decide && c.status === "confirmada"
    });
  }
  return { citas, esCliente, coordina: coordinaCitas(alcance) };
}

export type CitaDelDia = { id: string; motivo: string; cliente: string; inicio: string };

/** Las citas confirmadas que empiezan en `[desde, hasta)`, de las que ve este alcance, en orden de hora. */
export async function citasConfirmadasEntre(alcance: UserNetworkScope, desde: Date, hasta: Date): Promise<CitaDelDia[]> {
  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const filas = await db
    .select({ id: ca.id, motivo: ca.reason, cliente: schema.userProfiles.displayName, inicio: ca.scheduledStart })
    .from(ca)
    .innerJoin(schema.userProfiles, eq(ca.clientUserId, schema.userProfiles.id))
    .where(and(eq(ca.status, "confirmada"), gte(ca.scheduledStart, desde), lt(ca.scheduledStart, hasta), condicionDeCitas(db, alcance)))
    .orderBy(asc(ca.scheduledStart), asc(ca.id));
  return filas.flatMap((f) => (f.inicio ? [{ id: f.id, motivo: f.motivo, cliente: f.cliente, inicio: f.inicio.toISOString() }] : []));
}

/** Las citas por confirmar que le tocan a alguien del equipo: el número del menú. */
export async function contarCitasPorConfirmar(alcance: UserNetworkScope): Promise<number> {
  if (esAlcanceCliente(alcance)) return 0;
  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const [fila] = await db
    .select({ n: count() })
    .from(ca)
    .where(and(eq(ca.status, "solicitada"), condicionDeCitas(db, alcance)));
  return fila?.n ?? 0;
}

/** A quién puede poner como responsable: administración y PM, a cualquiera del equipo; el especialista, a sí. */
export async function responsablesPosibles(actorId: string): Promise<Array<{ id: string; nombre: string }>> {
  const alcance = await resolveUserNetworkScope(actorId);
  if (esAlcanceCliente(alcance)) return [];
  const db = getDatabaseClient();
  const up = schema.userProfiles;
  return db
    .select({ id: up.id, nombre: up.displayName })
    .from(up)
    .innerJoin(schema.roles, eq(up.roleId, schema.roles.id))
    .where(
      and(
        eq(up.status, "active"),
        inArray(schema.roles.key, [...ROLES_INTERNOS]),
        coordinaCitas(alcance) ? undefined : eq(up.id, alcance.userId)
      )
    )
    .orderBy(asc(up.displayName));
}

// ── Pedir ────────────────────────────────────────────────────────────────────────────────────────

export type EntradaSolicitud = {
  modality?: unknown;
  reason?: unknown;
  requestedStart?: unknown;
  alternativeStart?: unknown;
  durationMinutes?: unknown;
  ticketId?: unknown;
  clientRequestId?: unknown;
};

export type ResultadoCita = { ok: true; id: string; duplicada?: boolean } | Fallo;

export async function solicitarCita(actor: ActorContext, entrada: EntradaSolicitud, ahora: Date = new Date()): Promise<ResultadoCita> {
  const alcance = await resolveUserNetworkScope(actor.actorId);
  if (!esAlcanceCliente(alcance)) return fallo(403, "solo_clientes", "Las citas las pide el cliente desde su portal.");

  const modalidad = entrada.modality;
  if (!esModalidadCita(modalidad)) return fallo(400, "modalidad_invalida", "Elige videollamada, en persona o llamada.");
  const motivo = textoLimpio(entrada.reason, LARGO_MOTIVO_CITA.maximo);
  if (motivo.length < LARGO_MOTIVO_CITA.minimo) return fallo(400, "motivo_corto", "Cuéntanos en una o dos frases de qué quieres hablar.");
  if (motivo.length > LARGO_MOTIVO_CITA.maximo) return fallo(400, "motivo_largo", `El motivo no puede pasar de ${LARGO_MOTIVO_CITA.maximo} caracteres.`);
  const duracion = entrada.durationMinutes ?? 30;
  if (!esDuracionCita(duracion)) return fallo(400, "duracion_invalida", "La duración es de 30 minutos, 1 hora u hora y media.");

  const inicio = typeof entrada.requestedStart === "string" ? entrada.requestedStart : null;
  const motivoInicio = motivoSiHorarioInvalido(inicio, ahora);
  if (motivoInicio) return fallo(400, "horario_invalido", motivoInicio);
  let alternativa: Date | null = null;
  if (entrada.alternativeStart != null && entrada.alternativeStart !== "") {
    const otro = typeof entrada.alternativeStart === "string" ? entrada.alternativeStart : null;
    const motivoOtro = motivoSiHorarioInvalido(otro, ahora);
    if (motivoOtro) return fallo(400, "horario_invalido", `Otra opción: ${motivoOtro.charAt(0).toLowerCase()}${motivoOtro.slice(1)}`);
    alternativa = new Date(otro!);
    if (alternativa.getTime() === new Date(inicio!).getTime()) alternativa = null;
  }

  // Solo sobre un pedido suyo: con uno ajeno, como si no existiera.
  let ticketId: string | null = null;
  if (entrada.ticketId != null && entrada.ticketId !== "") {
    const id = typeof entrada.ticketId === "string" ? entrada.ticketId : "";
    const ctx = await cargarContextoIncidencia(id, actor.actorId);
    if (!ctx.incidencia || ctx.incidencia.activityTypeId) return fallo(404, "pedido_no_encontrado", "El pedido no existe.");
    ticketId = id;
  }

  const clave = typeof entrada.clientRequestId === "string" && esUuid(entrada.clientRequestId) ? entrada.clientRequestId : null;
  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  if (clave) {
    const [previa] = await db.select({ id: ca.id, clientUserId: ca.clientUserId }).from(ca).where(eq(ca.clientRequestId, clave)).limit(1);
    if (previa) {
      if (previa.clientUserId !== actor.actorId) return fallo(409, "solicitud_repetida", "Esta solicitud ya se usó.");
      return { ok: true, id: previa.id, duplicada: true };
    }
  }

  const [abiertas] = await db
    .select({ n: count() })
    .from(ca)
    .where(
      and(
        eq(ca.clientUserId, actor.actorId),
        or(eq(ca.status, "solicitada"), and(eq(ca.status, "confirmada"), gt(ca.scheduledStart, ahora)))
      )
    );
  if ((abiertas?.n ?? 0) >= MAXIMO_CITAS_ABIERTAS) {
    return fallo(429, "demasiadas_citas", `Ya tienes ${MAXIMO_CITAS_ABIERTAS} citas por confirmar o por venir. Cancela alguna o espera a que pasen.`);
  }

  try {
    const [creada] = await db
      .insert(ca)
      .values({
        clientUserId: actor.actorId,
        ticketId,
        modality: modalidad,
        reason: motivo,
        requestedStart: new Date(inicio!),
        alternativeStart: alternativa,
        durationMinutes: duracion,
        clientRequestId: clave
      })
      .returning();
    if (!creada) throw new Error("No se pudo guardar la cita.");
    await auditar(db, actor, "citas.request", creada.id, null, resumen(creada));
    avisarPorCorreo("pedida", creada.id, actor.actorId);
    return { ok: true, id: creada.id };
  } catch (error) {
    // Doble toque con la misma clave: uno gana y el otro recibe la cita creada.
    const codigo = (error as { code?: string; cause?: { code?: string } } | null);
    if (clave && (codigo?.code === "23505" || codigo?.cause?.code === "23505")) {
      const [previa] = await db.select({ id: ca.id, clientUserId: ca.clientUserId }).from(ca).where(eq(ca.clientRequestId, clave)).limit(1);
      if (previa && previa.clientUserId === actor.actorId) return { ok: true, id: previa.id, duplicada: true };
    }
    throw error;
  }
}

// ── Decidir ──────────────────────────────────────────────────────────────────────────────────────

export type EntradaConfirmacion = {
  scheduledStart?: unknown;
  durationMinutes?: unknown;
  attendedByUserId?: unknown;
  meetingPlace?: unknown;
  bamNote?: unknown;
};

/** Confirmar una cita por confirmar, o cambiar el horario de una confirmada. */
export async function confirmarCita(actor: ActorContext, id: string, entrada: EntradaConfirmacion, ahora: Date = new Date()): Promise<ResultadoCita> {
  const alcance = await resolveUserNetworkScope(actor.actorId);
  const cita = await cargarCita(id, alcance);
  if (!cita) return NO_EXISTE;
  if (!(await decideSobre(alcance, cita))) return fallo(403, "prohibido", "Esta cita la decide administración, PM o quien atiende el pedido.");
  if (cita.status !== "solicitada" && cita.status !== "confirmada") {
    return fallo(409, "cita_cerrada", "Esta cita ya se canceló o se rechazó: el cliente puede pedir otra.");
  }
  if (cita.status === "confirmada" && cita.scheduledStart && cita.scheduledStart.getTime() < ahora.getTime()) {
    return fallo(409, "cita_pasada", "Esta cita ya pasó.");
  }

  const inicio = typeof entrada.scheduledStart === "string" ? entrada.scheduledStart : null;
  const motivoInicio = motivoSiHorarioInvalido(inicio, ahora);
  if (motivoInicio) return fallo(400, "horario_invalido", motivoInicio);
  const duracion = entrada.durationMinutes ?? cita.durationMinutes;
  if (!esDuracionCita(duracion)) return fallo(400, "duracion_invalida", "La duración es de 30 minutos, 1 hora u hora y media.");

  const responsable = typeof entrada.attendedByUserId === "string" ? entrada.attendedByUserId : "";
  const posibles = await responsablesPosibles(actor.actorId);
  if (!posibles.some((p) => p.id === responsable)) {
    return fallo(400, "responsable_invalido", coordinaCitas(alcance) ? "Elige a alguien activo del equipo de BAM." : "Solo puedes ponerte a ti como responsable.");
  }

  let lugar: string | null;
  const texto = textoLimpio(entrada.meetingPlace, LARGO_LUGAR_CITA);
  if (cita.modality === "videollamada") {
    lugar = enlaceDeReunion(texto);
    if (!lugar) return fallo(400, "enlace_invalido", "Pega el enlace de la videollamada (Meet, Zoom o Teams), empezando con https://.");
  } else if (cita.modality === "presencial") {
    if (texto.length < 3) return fallo(400, "lugar_requerido", "Escribe dónde será la cita.");
    if (texto.length > LARGO_LUGAR_CITA) return fallo(400, "lugar_largo", `El lugar no puede pasar de ${LARGO_LUGAR_CITA} caracteres.`);
    lugar = texto;
  } else {
    if (texto.length > LARGO_LUGAR_CITA) return fallo(400, "lugar_largo", `La indicación no puede pasar de ${LARGO_LUGAR_CITA} caracteres.`);
    lugar = texto || null;
  }
  const nota = textoLimpio(entrada.bamNote, LARGO_NOTA_CITA);
  if (nota.length > LARGO_NOTA_CITA) return fallo(400, "nota_larga", `La nota no puede pasar de ${LARGO_NOTA_CITA} caracteres.`);

  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const [cambiada] = await db
    .update(ca)
    .set({
      status: "confirmada",
      scheduledStart: new Date(inicio!),
      durationMinutes: duracion,
      attendedByUserId: responsable,
      meetingPlace: lugar,
      bamNote: nota || null,
      decidedByUserId: actor.actorId,
      updatedAt: ahora
    })
    // Si alguien la canceló mientras tanto, no se revive.
    .where(and(eq(ca.id, cita.id), eq(ca.status, cita.status)))
    .returning();
  if (!cambiada) return fallo(409, "cita_cambio", "La cita cambió mientras la veías. Vuelve a cargar la lista.");
  await auditar(db, actor, cita.status === "confirmada" ? "citas.reschedule" : "citas.confirm", cita.id, resumen(cita), resumen(cambiada));
  avisarPorCorreo(cita.status === "confirmada" ? "cambiada" : "confirmada", cita.id, actor.actorId, cita.attendedByUserId);
  return { ok: true, id: cita.id };
}

/** BAM no puede en esas fechas: la cita queda «No se pudo agendar» con el motivo, y el cliente pide otra. */
export async function rechazarCita(actor: ActorContext, id: string, motivo: unknown, ahora: Date = new Date()): Promise<ResultadoCita> {
  const alcance = await resolveUserNetworkScope(actor.actorId);
  const cita = await cargarCita(id, alcance);
  if (!cita) return NO_EXISTE;
  if (!(await decideSobre(alcance, cita))) return fallo(403, "prohibido", "Esta cita la decide administración, PM o quien atiende el pedido.");
  if (cita.status !== "solicitada") return fallo(409, "no_por_confirmar", "Solo se rechaza una cita por confirmar; una confirmada se cancela.");
  const texto = textoLimpio(motivo, LARGO_MOTIVO_CANCELACION);
  if (texto.length < 3) return fallo(400, "motivo_requerido", "Dile al cliente por qué no se puede, para que pida otra fecha.");
  if (texto.length > LARGO_MOTIVO_CANCELACION) return fallo(400, "motivo_largo", `El motivo no puede pasar de ${LARGO_MOTIVO_CANCELACION} caracteres.`);

  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const [cambiada] = await db
    .update(ca)
    .set({ status: "rechazada", cancelReason: texto, decidedByUserId: actor.actorId, updatedAt: ahora })
    .where(and(eq(ca.id, cita.id), eq(ca.status, "solicitada")))
    .returning();
  if (!cambiada) return fallo(409, "cita_cambio", "La cita cambió mientras la veías. Vuelve a cargar la lista.");
  await auditar(db, actor, "citas.reject", cita.id, resumen(cita), { ...resumen(cambiada), motivo: texto });
  avisarPorCorreo("rechazada", cita.id, actor.actorId);
  return { ok: true, id: cita.id };
}

/** El cliente cancela la suya (por confirmar o por venir); BAM cancela una confirmada, con motivo. */
export async function cancelarCita(actor: ActorContext, id: string, motivo: unknown, ahora: Date = new Date()): Promise<ResultadoCita> {
  const alcance = await resolveUserNetworkScope(actor.actorId);
  const cita = await cargarCita(id, alcance);
  if (!cita) return NO_EXISTE;
  const esCliente = esAlcanceCliente(alcance);
  if (!esCliente && !(await decideSobre(alcance, cita))) {
    return fallo(403, "prohibido", "Esta cita la decide administración, PM o quien atiende el pedido.");
  }
  if (cita.status !== "solicitada" && cita.status !== "confirmada") return fallo(409, "cita_cerrada", "Esta cita ya se canceló o se rechazó.");
  if (!esCliente && cita.status === "solicitada") return fallo(409, "por_confirmar", "Una cita por confirmar no se cancela: recházala con el motivo.");
  if (cita.status === "confirmada" && cita.scheduledStart && cita.scheduledStart.getTime() < ahora.getTime()) {
    return fallo(409, "cita_pasada", "Esta cita ya pasó.");
  }
  const texto = textoLimpio(motivo, LARGO_MOTIVO_CANCELACION);
  if (!esCliente && texto.length < 3) return fallo(400, "motivo_requerido", "Dile al cliente por qué se cancela.");
  if (texto.length > LARGO_MOTIVO_CANCELACION) return fallo(400, "motivo_largo", `El motivo no puede pasar de ${LARGO_MOTIVO_CANCELACION} caracteres.`);

  const db = getDatabaseClient();
  const ca = schema.clientAppointments;
  const [cambiada] = await db
    .update(ca)
    .set({ status: "cancelada", cancelReason: texto || null, cancelledByUserId: actor.actorId, updatedAt: ahora })
    .where(and(eq(ca.id, cita.id), eq(ca.status, cita.status)))
    .returning();
  if (!cambiada) return fallo(409, "cita_cambio", "La cita cambió mientras la veías. Vuelve a cargar la lista.");
  await auditar(db, actor, "citas.cancel", cita.id, resumen(cita), { ...resumen(cambiada), motivo: texto || null });
  avisarPorCorreo("cancelada", cita.id, actor.actorId);
  return { ok: true, id: cita.id };
}

/** Los pedidos abiertos del cliente, para elegir de cuál quiere hablar. */
export async function pedidosParaCita(clienteId: string): Promise<Array<{ id: string; folio: string | null; titulo: string }>> {
  const er = schema.eventReports;
  return getDatabaseClient()
    .select({ id: er.id, folio: er.ticketCode, titulo: er.title })
    .from(er)
    .where(
      and(
        sql`${er.activityTypeId} IS NULL`,
        or(eq(er.clientUserId, clienteId), and(sql`${er.clientUserId} IS NULL`, eq(er.createdByUserId, clienteId))),
        sql`${er.status} NOT IN ('resolved', 'archived', 'rechazada', 'cancelada')`
      )
    )
    .orderBy(sql`${er.createdAt} DESC`)
    .limit(50);
}
