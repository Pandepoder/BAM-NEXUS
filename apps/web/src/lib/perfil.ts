import { and, asc, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { schema } from "@tonala/shared/database";

import { esDelMunicipio } from "./alcance-municipal";
import { getDatabaseClient } from "./db-client";
import { ESTADOS_ABIERTOS } from "./estados-incidencia";
import { incidentScopeCondition } from "./incident-visibility";
import type { UserNetworkScope } from "./network-hierarchy";

/**
 * El perfil de una persona: quién es, su carga de pedidos y su Agenda (Fase 3 del plan de limpieza). Antes
 * enseñaba los ciudadanos que había registrado y sus colonias y secciones, del sistema anterior.
 *
 * - **Pedidos:** los que tiene asignados; los de un cliente, los que pidió. Abiertos por estado, cuántos cerrados,
 *   y los 20 abiertos más urgentes (y, a igual prioridad, los más antiguos). El resto, en la Bandeja de pedidos.
 * - **Agenda:** sus últimas 30 actividades (asignadas o creadas por ella), con el tipo de la Agenda y los totales
 *   contados en la base. Un cliente no tiene Agenda.
 *
 * Todo, recortado a lo que quien mira puede ver (`incidentScopeCondition`): abrir un perfil no amplía lo que se ve.
 */

export const PEDIDOS_EN_EL_PERFIL = 20;
export const ACTIVIDADES_EN_EL_PERFIL = 30;

/**
 * ¿Puede quien mira abrir el perfil de esta persona? El maestro, a cualquiera; un administrador municipal, a su
 * gente aunque ya no esté activa; el resto, a su estructura. Cada quien, el suyo.
 */
export async function puedeVerPerfil(alcance: UserNetworkScope, personaId: string): Promise<boolean> {
  if (personaId === alcance.userId || alcance.isMaster) return true;
  if (alcance.teammateUserIds.includes(personaId)) return true;
  return alcance.adminMunicipalityId !== null && (await esDelMunicipio(personaId, alcance.adminMunicipalityId));
}

export type PedidoDelPerfil = {
  id: string;
  folio: string | null;
  title: string;
  status: string;
  priority: string;
  /** De quién es el pedido (en el perfil de alguien de BAM) o quién lo atiende (en el de un cliente). */
  otraPersona: string | null;
  createdAt: string;
};

export type CargaDePedidos = {
  abiertos: number;
  /** Abiertos con prioridad alta o urgente. */
  prioritarios: number;
  cerrados: number;
  /** Solo estados abiertos, en el orden del recorrido de un pedido (`ESTADOS_ABIERTOS`); sin los que están en cero. */
  porEstado: Array<{ estado: string; cantidad: number }>;
  lista: PedidoDelPerfil[];
};

export type ActividadDelPerfil = {
  id: string;
  /** El tipo de la Agenda. */
  tipo: string;
  title: string;
  description: string;
  location: string | null;
  status: string;
  hecha: boolean;
  scheduledAt: string;
};

export type ResumenDeActividades = {
  total: number;
  hechas: number;
  canceladas: number;
  porTipo: Array<{ tipo: string; cantidad: number }>;
};

const iso = (d: Date | string | null | undefined) => (d instanceof Date ? d : new Date(d ?? Date.now())).toISOString();

const RESUMEN_VACIO: ResumenDeActividades = { total: 0, hechas: 0, canceladas: 0, porTipo: [] };

export async function datosDelPerfil(
  alcance: UserNetworkScope,
  persona: { id: string; esCliente: boolean }
): Promise<{ pedidos: CargaDePedidos; actividades: ActividadDelPerfil[]; resumenActividades: ResumenDeActividades }> {
  const db = getDatabaseClient();
  const t = schema.eventReports;
  const visibles = incidentScopeCondition(alcance);

  // Pedidos: sin tipo de Agenda. De alguien de BAM, los asignados; de un cliente, los que pidió (la misma regla
  // con la que el cliente ve los suyos).
  const deLaPersona = persona.esCliente
    ? or(eq(t.clientUserId, persona.id), and(isNull(t.clientUserId), eq(t.createdByUserId, persona.id)))
    : eq(t.assignedToUserId, persona.id);
  const pedidos = and(isNull(t.activityTypeId), deLaPersona, visibles);
  const otra = alias(schema.userProfiles, "perfil_otra_persona");
  const prioridad = sql`CASE ${t.priority} WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END`;

  const [porEstadoFilas, lista] = await Promise.all([
    db
      .select({
        estado: t.status,
        cantidad: sql<number>`count(*)::int`,
        prioritarios: sql<number>`count(*) FILTER (WHERE ${t.priority} IN ('urgente', 'alta'))::int`
      })
      .from(t)
      .where(pedidos)
      .groupBy(t.status),
    db
      .select({
        id: t.id,
        folio: t.ticketCode,
        title: t.title,
        status: t.status,
        priority: t.priority,
        otraPersona: otra.displayName,
        createdAt: t.createdAt
      })
      .from(t)
      .leftJoin(otra, eq(otra.id, persona.esCliente ? t.assignedToUserId : t.clientUserId))
      .where(and(pedidos, inArray(t.status, ESTADOS_ABIERTOS)))
      .orderBy(prioridad, asc(t.createdAt), asc(t.id))
      .limit(PEDIDOS_EN_EL_PERFIL)
  ]);

  const abiertas = porEstadoFilas.filter((f) => ESTADOS_ABIERTOS.includes(f.estado));
  const carga: CargaDePedidos = {
    abiertos: abiertas.reduce((s, f) => s + Number(f.cantidad), 0),
    prioritarios: abiertas.reduce((s, f) => s + Number(f.prioritarios), 0),
    cerrados: porEstadoFilas.filter((f) => !ESTADOS_ABIERTOS.includes(f.estado)).reduce((s, f) => s + Number(f.cantidad), 0),
    porEstado: ESTADOS_ABIERTOS.flatMap((estado) => {
      const cantidad = Number(abiertas.find((f) => f.estado === estado)?.cantidad ?? 0);
      return cantidad > 0 ? [{ estado, cantidad }] : [];
    }),
    lista: lista.map((p) => ({ ...p, createdAt: iso(p.createdAt) }))
  };

  if (persona.esCliente) return { pedidos: carga, actividades: [], resumenActividades: RESUMEN_VACIO };

  // Agenda: las actividades que tiene asignadas o que creó. 30 de las más recientes; los totales, contados en la base.
  const deAgenda = and(isNotNull(t.activityTypeId), or(eq(t.assignedToUserId, persona.id), eq(t.createdByUserId, persona.id)), visibles);
  const tipo = sql<string>`coalesce(${schema.activityCatalogOptions.name}, 'Actividad')`;
  const cuando = sql<Date>`coalesce(${t.eventDate}, ${t.createdAt})`;

  const [filas, porTipoFilas] = await Promise.all([
    db
      .select({
        id: t.id,
        tipo,
        title: t.title,
        description: t.description,
        status: t.status,
        cuando,
        locationText: t.locationText,
        municipality: t.municipality
      })
      .from(t)
      .leftJoin(schema.activityCatalogOptions, eq(schema.activityCatalogOptions.id, t.activityTypeId))
      .where(deAgenda)
      .orderBy(desc(cuando), desc(t.id))
      .limit(ACTIVIDADES_EN_EL_PERFIL),
    db
      .select({
        tipo,
        cantidad: sql<number>`count(*)::int`,
        hechas: sql<number>`count(*) FILTER (WHERE ${t.status} = 'resolved')::int`,
        canceladas: sql<number>`count(*) FILTER (WHERE ${t.status} = 'cancelada')::int`
      })
      .from(t)
      .leftJoin(schema.activityCatalogOptions, eq(schema.activityCatalogOptions.id, t.activityTypeId))
      .where(deAgenda)
      .groupBy(tipo)
  ]);

  const actividades: ActividadDelPerfil[] = filas.map((a) => ({
    id: a.id,
    tipo: a.tipo,
    title: a.title,
    description: a.description || "",
    location: a.locationText?.trim() || a.municipality || null,
    status: a.status,
    hecha: a.status === "resolved",
    scheduledAt: iso(a.cuando)
  }));

  const porTipo = porTipoFilas
    .map((f) => ({ tipo: f.tipo, cantidad: Number(f.cantidad) }))
    .sort((a, b) => b.cantidad - a.cantidad || a.tipo.localeCompare(b.tipo, "es"));
  const resumenActividades: ResumenDeActividades = {
    total: porTipo.reduce((s, f) => s + f.cantidad, 0),
    hechas: porTipoFilas.reduce((s, f) => s + Number(f.hechas), 0),
    canceladas: porTipoFilas.reduce((s, f) => s + Number(f.canceladas), 0),
    porTipo
  };

  return { pedidos: carga, actividades, resumenActividades };
}
