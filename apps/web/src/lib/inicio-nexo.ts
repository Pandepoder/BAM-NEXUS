import { and, asc, count, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { schema } from "@tonala/shared/database";

import { citasConfirmadasEntre, type CitaDelDia } from "./citas-servicio";
import { getDatabaseClient } from "./db-client";
import { seEntrego } from "./entregas";
import { limitesDelCalendario } from "./fechas-nexo";
import { esAlcancePm, pedidosQuePuedeAceptar } from "./incident-visibility";
import { condicionDeCorte, condicionDeIncidencias, ESTADOS_QUE_ESPERAN_A_BAM } from "./incidencias-consulta";
import { diasEntre } from "./incidencias-filtros";
import { serieSemanal } from "./inicio-textos";
import type { UserNetworkScope } from "./network-hierarchy";

/**
 * Los datos de «Inicio», un bloque por función: si uno falla, los demás se ven. Todo sale de los pedidos
 * que el alcance de quien mira ya puede ver (`condicionDeIncidencias`), y las cifras que abren la bandeja
 * usan la misma condición que su filtro (`condicionDeCorte`).
 */

export type CifrasDelInicio = {
  vencidos: number;
  /** Días de atraso del más atrasado; `null` si no hay vencidos. */
  diasDelMasAtrasado: number | null;
  vencenHoy: number;
  /** El siguiente vencimiento después de hoy, si hay. */
  proximaFecha: string | null;
  porRevisar: number;
  enCurso: number;
  /** De los que están en curso, cuántos no tienen persona ni equipo. */
  enCursoSinResponsable: number;
  conElCliente: number;
  /** `serie`: por semana, hasta 8, desde la primera con pedidos; la última es la actual. */
  recibidos: { estaSemana: number; semanaPasada: number; serie: number[] };
  /** De lo comprometido para esta semana (lunes a domingo), cuánto se entregó. */
  entregas: { cumplidas: number; total: number };
};

const contar = (condicion: SQL | undefined) => sql<number>`(count(*) filter (where ${condicion}))::int`;

/** Un archivado cuenta como entregado solo si su historial lo dice. */
const archivadoYaEntregado = sql`(${schema.eventReports.status} = 'archived' and ${seEntrego})`;

export async function cifrasDelInicio(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<CifrasDelInicio> {
  const db = getDatabaseClient();
  const er = schema.eventReports;
  const todos = condicionDeIncidencias(alcance, "todas");
  const { manana, lunes, proximoLunes } = limitesDelCalendario(ahora);
  const esperaABam = inArray(er.status, ESTADOS_QUE_ESPERAN_A_BAM);
  const enCurso = condicionDeCorte("en_curso", ahora);
  const deEstaSemana = sql`${er.dueAt} >= ${lunes} and ${er.dueAt} < ${proximoLunes}`;
  // Cuántas semanas atrás se recibió: 0 es la actual, -1 la pasada.
  const semana = sql<number>`floor(extract(epoch from (${er.createdAt} - ${lunes}::timestamptz)) / 604800)::int`;

  const [filas, semanas] = await Promise.all([
    db
      .select({
        vencidos: contar(condicionDeCorte("vencidos", ahora)),
        masAtrasado: sql<string | null>`min(${er.dueAt}) filter (where ${condicionDeCorte("vencidos", ahora)})`,
        vencenHoy: contar(condicionDeCorte("hoy", ahora)),
        proxima: sql<string | null>`min(${er.dueAt}) filter (where ${and(esperaABam, sql`${er.dueAt} >= ${manana}`)})`,
        // Lo que esta persona puede aceptar: el mismo número que el filtro «Por revisar» al que lleva.
        porRevisar: contar(sql`${er.status} = 'pendiente' and coalesce((${pedidosQuePuedeAceptar(alcance) ?? sql`true`}), false)`),
        enCurso: contar(enCurso),
        enCursoSinResponsable: contar(and(enCurso, sql`${er.assignedToUserId} is null and ${er.assignedTeamId} is null`)),
        conElCliente: contar(condicionDeCorte("con_cliente", ahora)),
        entregadas: contar(sql`${deEstaSemana} and (${er.status} = 'resolved' or ${archivadoYaEntregado})`),
        comprometidas: contar(sql`${deEstaSemana} and (${er.status} not in ('rechazada', 'cancelada', 'archived') or ${archivadoYaEntregado})`)
      })
      .from(er)
      .where(todos),
    db.select({ semana, pedidos: sql<number>`count(*)::int` }).from(er).where(todos).groupBy(sql`1`)
  ]);

  const c = filas[0]!;
  const porSemana = new Map(semanas.map((s) => [Number(s.semana), Number(s.pedidos)]));
  return {
    vencidos: c.vencidos,
    diasDelMasAtrasado: c.masAtrasado ? diasEntre(new Date(c.masAtrasado), ahora) : null,
    vencenHoy: c.vencenHoy,
    proximaFecha: c.proxima ? new Date(c.proxima).toISOString() : null,
    porRevisar: c.porRevisar,
    enCurso: c.enCurso,
    enCursoSinResponsable: c.enCursoSinResponsable,
    conElCliente: c.conElCliente,
    recibidos: { estaSemana: porSemana.get(0) ?? 0, semanaPasada: porSemana.get(-1) ?? 0, serie: serieSemanal(porSemana) },
    entregas: { cumplidas: c.entregadas, total: c.comprometidas }
  };
}

export type MovimientoPendiente = {
  id: string;
  folio: string | null;
  titulo: string;
  estado: string;
  prioridad: string;
  categoria: string;
  fechaCompromiso: string | null;
  cliente: string | null;
  responsable: string | null;
};

/** Cuántos pedidos caben en «Tu siguiente movimiento». */
const TOPE_DE_MOVIMIENTOS = 6;

/** Lo que toca hacer, en orden: vencidos, lo de hoy, urgentes y el resto por fecha. */
export async function siguientesDelInicio(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<{ pedidos: MovimientoPendiente[]; total: number }> {
  const er = schema.eventReports;
  const cliente = alias(schema.userProfiles, "cliente_del_ticket");
  const responsable = alias(schema.userProfiles, "responsable_del_ticket");
  const filas = await getDatabaseClient()
    .select({
      id: er.id,
      folio: er.ticketCode,
      titulo: er.title,
      estado: er.status,
      prioridad: er.priority,
      categoria: er.category,
      fechaCompromiso: er.dueAt,
      cliente: cliente.displayName,
      responsable: responsable.displayName,
      total: sql<number>`(count(*) over ())::int`
    })
    .from(er)
    .leftJoin(cliente, eq(er.clientUserId, cliente.id))
    .leftJoin(responsable, eq(er.assignedToUserId, responsable.id))
    .where(and(condicionDeIncidencias(alcance, "atender"), inArray(er.status, ESTADOS_QUE_ESPERAN_A_BAM)))
    .orderBy(
      sql`case when ${condicionDeCorte("vencidos", ahora)} then 0 when ${condicionDeCorte("hoy", ahora)} then 1 when ${er.priority} = 'urgente' then 2 else 3 end`,
      sql`${er.dueAt} asc nulls last`,
      sql`case ${er.priority} when 'urgente' then 0 when 'alta' then 1 when 'media' then 2 else 3 end`,
      asc(er.createdAt),
      asc(er.id)
    )
    .limit(TOPE_DE_MOVIMIENTOS);
  return {
    total: filas[0]?.total ?? 0,
    pedidos: filas.map(({ total: _total, ...f }) => ({ ...f, fechaCompromiso: f.fechaCompromiso?.toISOString() ?? null }))
  };
}

export type CargaDePersona = { id: string; nombre: string; abiertos: number; vencidos: number };

export type PulsoDelEquipo = {
  /** Quienes tienen pedidos abiertos, de más a menos. */
  personas: CargaDePersona[];
  /** Cuántas personas más tienen pedidos y no caben en la lista. */
  otras: number;
  /** Especialistas y PM activos sin ningún pedido abierto: a quién se le puede dar trabajo. */
  libres: string[];
  sinResponsable: number;
};

const TOPE_DE_PERSONAS = 6;

export async function pulsoDelInicio(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<PulsoDelEquipo> {
  const db = getDatabaseClient();
  const er = schema.eventReports;
  const up = schema.userProfiles;
  const abiertos = condicionDeIncidencias(alcance, "atender");
  const [carga, equipo, sueltos] = await Promise.all([
    db
      .select({ id: up.id, nombre: up.displayName, abiertos: count(), vencidos: contar(condicionDeCorte("vencidos", ahora)) })
      .from(er)
      .innerJoin(up, eq(er.assignedToUserId, up.id))
      .where(and(abiertos, isNotNull(er.assignedToUserId)))
      .groupBy(up.id, up.displayName)
      .orderBy(sql`count(*) desc`, asc(up.displayName)),
    db
      .select({ id: up.id, nombre: up.displayName })
      .from(up)
      .innerJoin(schema.roles, eq(up.roleId, schema.roles.id))
      .where(
        and(
          eq(up.status, "active"),
          inArray(schema.roles.key, ["especialista", "pm"]),
          alcance.isMaster || esAlcancePm(alcance) ? undefined : inArray(up.id, alcance.allowedUserIds?.length ? alcance.allowedUserIds : [alcance.userId])
        )
      )
      .orderBy(asc(up.displayName)),
    db.select({ n: count() }).from(er).where(and(abiertos, sql`${er.assignedToUserId} is null and ${er.assignedTeamId} is null`))
  ]);
  const ocupadas = new Set(carga.map((p) => p.id));
  return {
    personas: carga.slice(0, TOPE_DE_PERSONAS),
    otras: Math.max(0, carga.length - TOPE_DE_PERSONAS),
    libres: equipo.filter((p) => !ocupadas.has(p.id)).map((p) => p.nombre),
    sinResponsable: sueltos[0]?.n ?? 0
  };
}

export type AgendaDeHoy = {
  citas: CitaDelDia[];
  vencimientos: Array<{ id: string; titulo: string }>;
  totalVencimientos: number;
};

/** Cuántos vencimientos se listan en la agenda; el resto se abre en la bandeja. */
const TOPE_DE_VENCIMIENTOS = 3;

/** Lo de hoy: citas confirmadas y pedidos que vencen. */
export async function agendaDelInicio(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<AgendaDeHoy> {
  const er = schema.eventReports;
  const { hoy, manana } = limitesDelCalendario(ahora);
  const [citas, vencimientos] = await Promise.all([
    citasConfirmadasEntre(alcance, hoy, manana),
    getDatabaseClient()
      .select({ id: er.id, titulo: er.title, total: sql<number>`(count(*) over ())::int` })
      .from(er)
      .where(and(condicionDeIncidencias(alcance, "atender"), condicionDeCorte("hoy", ahora)))
      .orderBy(asc(er.dueAt), asc(er.id))
      .limit(TOPE_DE_VENCIMIENTOS)
  ]);
  return { citas, vencimientos: vencimientos.map(({ id, titulo }) => ({ id, titulo })), totalVencimientos: vencimientos[0]?.total ?? 0 };
}
