import { and, asc, count, desc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { patronDeBusqueda, schema, sinAcentosSql } from "@tonala/shared/database";

import { getDatabaseClient } from "./db-client";
import { entregadoTarde, fechaDeCierre, fechaDeEntrega } from "./entregas";
import { ESTADOS_ABIERTOS, ESTADOS_CERRADOS } from "./estados-incidencia";
import { limitesDelCalendario } from "./fechas-nexo";
import { esAlcancePm, incidenciasQuePuedeTrabajar, incidentScopeCondition, pedidosQuePuedeAceptar } from "./incident-visibility";
import { diasEntre, POR_PAGINA_INCIDENCIAS, type CorteDePedidos, type FiltrosDeIncidencias, type VistaDeIncidencias } from "./incidencias-filtros";
import type { UserNetworkScope } from "./network-hierarchy";

export type { VistaDeIncidencias } from "./incidencias-filtros";

export const ESTADOS_CERRADOS_DE_INCIDENCIA = ESTADOS_CERRADOS.filter((e) => e !== "cancelada");

const ESTADOS_DE_LA_VISTA: Record<VistaDeIncidencias, readonly string[] | null> = {
  atender: ESTADOS_ABIERTOS,
  cerradas: ESTADOS_CERRADOS_DE_INCIDENCIA,
  todas: null
};

/** Tickets/incidencias (nunca actividades de agenda) que ve este alcance, en esta vista. */
export function condicionDeIncidencias(alcance: UserNetworkScope, vista: VistaDeIncidencias): SQL | undefined {
  const estados = ESTADOS_DE_LA_VISTA[vista];
  return and(
    isNull(schema.eventReports.activityTypeId),
    estados ? inArray(schema.eventReports.status, [...estados]) : undefined,
    incidentScopeCondition(alcance)
  );
}

/** Abiertos en los que el siguiente paso es de BAM: lo que está en revisión espera al cliente. */
export const ESTADOS_QUE_ESPERAN_A_BAM = ESTADOS_ABIERTOS.filter((e) => e !== "en_revision");
/** Aceptados y sin entregar todavía al cliente. */
const ESTADOS_EN_CURSO = ["active", "in_progress", "cambios_solicitados"];

/** El lunes en que empieza un periodo de tantas semanas; la última es la actual. */
export function inicioDelPeriodo(ahora: Date, semanas: number): Date {
  return new Date(limitesDelCalendario(ahora).lunes.getTime() - (semanas - 1) * 7 * 86_400_000);
}

/** Qué pedidos entran en cada corte. Va siempre junto a `condicionDeIncidencias`, que pone el alcance. */
export function condicionDeCorte(corte: CorteDePedidos, ahora: Date, semanas = 1): SQL {
  const er = schema.eventReports;
  const { hoy, manana } = limitesDelCalendario(ahora);
  const desde = inicioDelPeriodo(ahora, semanas);
  const esperaABam = inArray(er.status, ESTADOS_QUE_ESPERAN_A_BAM);
  switch (corte) {
    case "vencidos":
      return and(esperaABam, lt(er.dueAt, hoy))!;
    case "hoy":
      return and(esperaABam, gte(er.dueAt, hoy), lt(er.dueAt, manana))!;
    case "en_curso":
      return inArray(er.status, ESTADOS_EN_CURSO);
    case "con_cliente":
      return eq(er.status, "en_revision");
    case "recibidos":
      return gte(er.createdAt, desde);
    case "cerrados":
      return sql`${fechaDeCierre} >= ${desde}`;
    case "entregados":
      return sql`${fechaDeEntrega} >= ${desde}`;
    case "tarde":
      // Tenía fecha en el periodo, ese día ya pasó y BAM no había enviado el trabajo (o sigue sin enviarlo).
      return and(gte(er.dueAt, desde), lt(er.dueAt, hoy), or(esperaABam, entregadoTarde))!;
  }
}

export type FilaDeIncidencia = {
  id: string;
  folio: string | null;
  prioridad: string;
  fechaCompromiso: string | null;
  clienteId: string | null;
  clienteNombre: string | null;
  clienteEmpresa: string | null;
  titulo: string;
  descripcion: string;
  categoria: string;
  estado: string;
  creada: string;
  cerrada: string | null;
  dias: number;
  seccion: number | null;
  municipio: string | null;
  municipioEsGeneral: boolean;
  lugar: string | null;
  latitud: number | null;
  longitud: number | null;
  fotos: string[];
  reporto: string | null;
  atiendeEquipo: string | null;
  atiendeEquipoAjeno: boolean;
  atiendePersona: string | null;
  atiendePersonaAjena: boolean;
  asignadaAId: string | null;
  asignadaAEquipoId: string | null;
  sinAsignar: boolean;
  puedeTrabajar: boolean;
  /** Si está «por aceptar»: ¿la puede aceptar quien mira? (`pedidosQuePuedeAceptar`). */
  puedeAceptar: boolean;
  /** ¿La abrió quien mira? Quien abrió un pedido puede retirarlo mientras espera. */
  esSuya: boolean;
};

export type IndicadoresDeIncidencias = {
  abiertas: number;
  porAceptar: number;
  sinAsignar: number;
  masDeSieteDias: number;
  vencidos: number;
  vencenHoy: number;
  sinSeccion: number;
  mias: number;
};

export type ResultadoDeIncidencias = {
  filas: FilaDeIncidencia[];
  total: number;
  pagina: number;
  totalPaginas: number;
  indicadores: IndicadoresDeIncidencias;
};

export async function consultarIncidencias(alcance: UserNetworkScope, f: FiltrosDeIncidencias, ahora: Date = new Date()): Promise<ResultadoDeIncidencias> {
  const db = getDatabaseClient();
  const er = schema.eventReports;
  const visibles = new Set(alcance.allowedUserIds ?? []);
  const esPm = esAlcancePm(alcance);
  const personaVisible = (id: string | null) => Boolean(id) && (alcance.isMaster || esPm || visibles.has(id!));
  const equipoVisible = (id: string | null) => Boolean(id) && (alcance.isMaster || esPm || alcance.teamIds.includes(id!));

  let porResponsable: SQL | undefined;
  if (f.responsable === "mias") porResponsable = eq(er.assignedToUserId, alcance.userId);
  else if (f.responsable === "sin") porResponsable = and(isNull(er.assignedToUserId), isNull(er.assignedTeamId));
  else if (f.responsable && personaVisible(f.responsable)) porResponsable = eq(er.assignedToUserId, f.responsable);

  const texto = f.q.trim();
  const busqueda = texto
    ? or(
        sql`${sinAcentosSql(sql`coalesce(${er.ticketCode}, '')`)} LIKE ${patronDeBusqueda(texto)}`,
        sql`${sinAcentosSql(er.title)} LIKE ${patronDeBusqueda(texto)}`,
        sql`${sinAcentosSql(er.description)} LIKE ${patronDeBusqueda(texto)}`,
        sql`${sinAcentosSql(sql`coalesce(${er.locationText}, '')`)} LIKE ${patronDeBusqueda(texto)}`
      )
    : undefined;

  const condicion = and(
    condicionDeIncidencias(alcance, f.vista),
    f.categoria ? eq(er.category, f.categoria) : undefined,
    f.prioridad ? eq(er.priority, f.prioridad) : undefined,
    f.cliente && (alcance.isMaster || alcance.isAdmin || esPm) ? (f.cliente === "sin" ? isNull(er.clientUserId) : eq(er.clientUserId, f.cliente)) : undefined,
    f.seccion ? sql`${er.sectionId} IN (SELECT es.id FROM electoral_sections es WHERE es.section_num = ${f.seccion})` : undefined,
    porResponsable,
    f.corte ? condicionDeCorte(f.corte, ahora, f.semanas) : undefined,
    f.antiguedad ? lt(er.createdAt, new Date(ahora.getTime() - f.antiguedad * 86_400_000)) : undefined,
    // «Por revisar» es lo que esta persona puede aceptar, igual que su número (`porAceptar`, `contarPorAceptar`).
    f.porAceptar ? and(eq(er.status, "pendiente"), pedidosQuePuedeAceptar(alcance)) : undefined,
    f.sinSeccion ? isNull(er.sectionId) : undefined,
    busqueda
  );

  const trabajable = incidenciasQuePuedeTrabajar(alcance);
  const puedeTrabajar = sql<boolean>`coalesce((${trabajable ?? sql`true`}), false)`;
  const puedeAceptar = sql<boolean>`coalesce((${pedidosQuePuedeAceptar(alcance) ?? sql`true`}), false)`;
  const abiertas = condicionDeIncidencias(alcance, "atender");
  const hace7 = new Date(ahora.getTime() - 7 * 86_400_000);

  const [conteo, indicadores] = await Promise.all([
    db.select({ total: count() }).from(er).where(condicion),
    db
      .select({
        abiertas: count(),
        porAceptar: sql<number>`count(*) FILTER (WHERE ${er.status} = 'pendiente' AND ${puedeAceptar})`,
        sinAsignar: sql<number>`count(*) FILTER (WHERE ${er.assignedToUserId} IS NULL AND ${er.assignedTeamId} IS NULL)`,
        masDeSieteDias: sql<number>`count(*) FILTER (WHERE ${er.createdAt} < ${hace7})`,
        vencidos: sql<number>`count(*) FILTER (WHERE ${condicionDeCorte("vencidos", ahora)})`,
        vencenHoy: sql<number>`count(*) FILTER (WHERE ${condicionDeCorte("hoy", ahora)})`,
        sinSeccion: sql<number>`count(*) FILTER (WHERE ${er.sectionId} IS NULL)`,
        mias: sql<number>`count(*) FILTER (WHERE ${er.assignedToUserId} = ${alcance.userId})`
      })
      .from(er)
      .where(abiertas)
  ]);
  const total = conteo[0]?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA_INCIDENCIAS));
  const pagina = Math.min(f.pagina, totalPaginas);

  const creador = alias(schema.userProfiles, "creador");
  const cliente = alias(schema.userProfiles, "cliente_fila");
  const asignada = alias(schema.userProfiles, "asignada");

  const orden =
    // Lo más atrasado primero.
    f.corte === "vencidos" || f.corte === "hoy"
      ? [asc(er.dueAt), asc(er.id)]
      : f.vista === "atender"
      ? [desc(sql`(${er.status} = 'pendiente')`), desc(sql`(${er.status} = 'cambios_solicitados')`), asc(er.createdAt), asc(er.id)]
      : f.vista === "cerradas"
        ? [desc(sql`coalesce(${er.closedAt}, ${er.updatedAt})`), desc(er.id)]
        : [desc(er.createdAt), desc(er.id)];

  const filas = await db
    .select({
      id: er.id,
      folio: er.ticketCode,
      prioridad: er.priority,
      fechaCompromiso: er.dueAt,
      clienteId: er.clientUserId,
      clienteNombre: cliente.displayName,
      clienteEmpresa: cliente.companyName,
      titulo: er.title,
      descripcion: er.description,
      categoria: er.category,
      estado: er.status,
      creada: er.createdAt,
      cerrada: er.closedAt,
      seccion: schema.electoralSections.sectionNum,
      municipio: schema.municipalities.name,
      municipioTipo: schema.municipalities.kind,
      lugar: er.locationText,
      latitud: er.latitude,
      longitud: er.longitude,
      fotos: er.mediaUrls,
      creadorId: er.createdByUserId,
      creadorNombre: creador.displayName,
      asignadaAId: er.assignedToUserId,
      asignadaNombre: asignada.displayName,
      equipoId: er.assignedTeamId,
      equipoNombre: schema.teams.name,
      puedeTrabajar,
      puedeAceptar
    })
    .from(er)
    .leftJoin(schema.electoralSections, eq(er.sectionId, schema.electoralSections.id))
    .leftJoin(schema.municipalities, eq(er.municipalityId, schema.municipalities.id))
    .leftJoin(creador, eq(er.createdByUserId, creador.id))
    .leftJoin(cliente, eq(er.clientUserId, cliente.id))
    .leftJoin(asignada, eq(er.assignedToUserId, asignada.id))
    .leftJoin(schema.teams, eq(er.assignedTeamId, schema.teams.id))
    .where(condicion)
    .orderBy(...orden)
    .limit(POR_PAGINA_INCIDENCIAS)
    .offset((pagina - 1) * POR_PAGINA_INCIDENCIAS);

  return {
    filas: filas.map((r) => {
      const cerrada = r.cerrada ?? null;
      const reportoVisible = personaVisible(r.creadorId) || Boolean(r.clienteId);
      const personaVisibleAsignada = personaVisible(r.asignadaAId);
      const equipoVisibleAsignado = equipoVisible(r.equipoId);
      return {
        id: r.id,
        folio: r.folio ?? null,
        prioridad: r.prioridad ?? "media",
        fechaCompromiso: r.fechaCompromiso ? r.fechaCompromiso.toISOString() : null,
        clienteId: r.clienteId ?? null,
        clienteNombre: r.clienteNombre ?? null,
        clienteEmpresa: r.clienteEmpresa ?? null,
        titulo: r.titulo,
        descripcion: r.descripcion,
        categoria: r.categoria,
        estado: r.estado,
        creada: r.creada.toISOString(),
        cerrada: cerrada ? cerrada.toISOString() : null,
        dias: diasEntre(r.creada, cerrada ?? ahora),
        seccion: r.seccion ?? null,
        municipio: r.municipio ?? null,
        municipioEsGeneral: r.municipioTipo === "general",
        lugar: r.lugar ?? null,
        latitud: r.latitud === null || r.latitud === undefined ? null : Number(r.latitud),
        longitud: r.longitud === null || r.longitud === undefined ? null : Number(r.longitud),
        fotos: Array.isArray(r.fotos) ? (r.fotos as string[]) : [],
        reporto: reportoVisible ? r.creadorNombre ?? null : null,
        atiendeEquipo: equipoVisibleAsignado ? r.equipoNombre ?? null : null,
        atiendeEquipoAjeno: Boolean(r.equipoId) && !equipoVisibleAsignado,
        atiendePersona: personaVisibleAsignada ? r.asignadaNombre ?? null : null,
        atiendePersonaAjena: Boolean(r.asignadaAId) && !personaVisibleAsignada,
        asignadaAId: personaVisibleAsignada ? r.asignadaAId : null,
        asignadaAEquipoId: equipoVisibleAsignado ? r.equipoId : null,
        sinAsignar: !r.asignadaAId && !r.equipoId,
        puedeTrabajar: Boolean(r.puedeTrabajar),
        puedeAceptar: Boolean(r.puedeAceptar),
        esSuya: r.creadorId === alcance.userId
      };
    }),
    total,
    pagina,
    totalPaginas,
    indicadores: {
      abiertas: Number(indicadores[0]?.abiertas ?? 0),
      porAceptar: Number(indicadores[0]?.porAceptar ?? 0),
      sinAsignar: Number(indicadores[0]?.sinAsignar ?? 0),
      masDeSieteDias: Number(indicadores[0]?.masDeSieteDias ?? 0),
      vencidos: Number(indicadores[0]?.vencidos ?? 0),
      vencenHoy: Number(indicadores[0]?.vencenHoy ?? 0),
      sinSeccion: Number(indicadores[0]?.sinSeccion ?? 0),
      mias: Number(indicadores[0]?.mias ?? 0)
    }
  };
}

export async function contarPorAceptar(alcance: UserNetworkScope): Promise<number> {
  const er = schema.eventReports;
  const [fila] = await getDatabaseClient()
    .select({ total: count() })
    .from(er)
    .where(and(eq(er.status, "pendiente"), condicionDeIncidencias(alcance, "atender"), pedidosQuePuedeAceptar(alcance)));
  return fila?.total ?? 0;
}
