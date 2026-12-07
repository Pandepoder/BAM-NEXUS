import { and, asc, count, eq, isNotNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { schema } from "@tonala/shared/database";

import { getDatabaseClient } from "./db-client";
import { pedidosQuePuedeAceptar } from "./incident-visibility";
import { condicionDeIncidencias } from "./incidencias-consulta";
import { inicioDelDia } from "./fechas-nexo";
import type { UserNetworkScope } from "./network-hierarchy";

/**
 * Los datos del «Inicio» de BAM NEXUS: lo que pide el siguiente movimiento del equipo.
 * Todo sale de los tickets que el alcance de quien mira ya puede ver (`condicionDeIncidencias`),
 * así que un administrador de sede, un PM o la dirección ven solo lo suyo.
 */

export type IndicadoresDelInicio = {
  nuevosHoy: number;
  porRevisar: number;
  enCurso: number;
  enRevisionCliente: number;
  vencenEstaSemana: number;
  vencidos: number;
  sinAsignar: number;
};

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

export type CargaDePersona = { id: string; nombre: string; abiertos: number; urgentes: number };

export type DatosDelInicio = {
  indicadores: IndicadoresDelInicio;
  siguientes: MovimientoPendiente[];
  pulso: CargaDePersona[];
};

export async function datosDelInicio(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<DatosDelInicio> {
  const db = getDatabaseClient();
  const er = schema.eventReports;
  const abiertos = condicionDeIncidencias(alcance, "atender");
  const todos = condicionDeIncidencias(alcance, "todas");
  const enUnaSemana = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000);
  const n = (expr: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${expr})::int`;

  const cliente = alias(schema.userProfiles, "cliente_del_ticket");
  const responsable = alias(schema.userProfiles, "responsable_del_ticket");

  const [conteos, siguientes, pulso] = await Promise.all([
    db
      .select({
        nuevosHoy: n(sql`${er.createdAt} >= ${inicioDelDia(ahora)}`),
        // Lo que esta persona puede aceptar: el mismo número que el filtro «Por revisar» al que lleva.
        porRevisar: n(sql`${er.status} = 'pendiente' and coalesce((${pedidosQuePuedeAceptar(alcance) ?? sql`true`}), false)`),
        enCurso: n(sql`${er.status} in ('active', 'in_progress', 'cambios_solicitados')`),
        enRevisionCliente: n(sql`${er.status} = 'en_revision'`),
        vencenEstaSemana: n(sql`${er.status} not in ('resolved', 'archived', 'rechazada', 'cancelada') and ${er.dueAt} >= ${ahora} and ${er.dueAt} < ${enUnaSemana}`),
        vencidos: n(sql`${er.status} not in ('resolved', 'archived', 'rechazada', 'cancelada') and ${er.dueAt} < ${ahora}`),
        sinAsignar: n(sql`${er.status} not in ('resolved', 'archived', 'rechazada', 'cancelada') and ${er.assignedToUserId} is null and ${er.assignedTeamId} is null`)
      })
      .from(er)
      .where(todos),
    db
      .select({
        id: er.id,
        folio: er.ticketCode,
        titulo: er.title,
        estado: er.status,
        prioridad: er.priority,
        categoria: er.category,
        fechaCompromiso: er.dueAt,
        cliente: cliente.displayName,
        responsable: responsable.displayName
      })
      .from(er)
      .leftJoin(cliente, eq(er.clientUserId, cliente.id))
      .leftJoin(responsable, eq(er.assignedToUserId, responsable.id))
      // Lo que espera al cliente (en revisión) ya no es movimiento de BAM.
      .where(and(abiertos, sql`${er.status} <> 'en_revision'`))
      .orderBy(
        sql`case ${er.priority} when 'urgente' then 0 when 'alta' then 1 when 'media' then 2 else 3 end`,
        sql`case when ${er.dueAt} < ${ahora} then 0 else 1 end`,
        sql`${er.dueAt} asc nulls last`,
        asc(er.createdAt)
      )
      .limit(6),
    db
      .select({
        id: schema.userProfiles.id,
        nombre: schema.userProfiles.displayName,
        abiertos: count(),
        urgentes: sql<number>`count(*) filter (where ${er.priority} = 'urgente')::int`
      })
      .from(er)
      .innerJoin(schema.userProfiles, eq(er.assignedToUserId, schema.userProfiles.id))
      .where(and(abiertos, isNotNull(er.assignedToUserId)))
      .groupBy(schema.userProfiles.id, schema.userProfiles.displayName)
      .orderBy(sql`count(*) desc`, asc(schema.userProfiles.displayName))
      .limit(6)
  ]);

  const c = conteos[0];
  return {
    indicadores: {
      nuevosHoy: c?.nuevosHoy ?? 0,
      porRevisar: c?.porRevisar ?? 0,
      enCurso: c?.enCurso ?? 0,
      enRevisionCliente: c?.enRevisionCliente ?? 0,
      vencenEstaSemana: c?.vencenEstaSemana ?? 0,
      vencidos: c?.vencidos ?? 0,
      sinAsignar: c?.sinAsignar ?? 0
    },
    siguientes: siguientes.map((s) => ({ ...s, fechaCompromiso: s.fechaCompromiso ? s.fechaCompromiso.toISOString() : null })),
    pulso: pulso.map((p) => ({ id: p.id, nombre: p.nombre, abiertos: Number(p.abiertos), urgentes: Number(p.urgentes) }))
  };
}

