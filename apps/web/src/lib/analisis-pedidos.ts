import { and, asc, eq, sql, type SQL } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { CLAVES_DEPARTAMENTO_BAM } from "./categorias-incidencia";
import { getDatabaseClient } from "./db-client";
import { entregadoATiempo, fechaDeCierre, fechaDeEntrega } from "./entregas";
import { ZONA, limitesDelCalendario } from "./fechas-nexo";
import { condicionDeCorte, condicionDeIncidencias, inicioDelPeriodo } from "./incidencias-consulta";
import type { UserNetworkScope } from "./network-hierarchy";

/**
 * Los números de «Análisis» sobre pedidos y clientes. Todo sale de los pedidos que el alcance de quien mira ya
 * puede ver (`condicionDeIncidencias`), y las cifras que abren la bandeja usan la condición de su filtro
 * (`condicionDeCorte`). El periodo son semanas completas de lunes a domingo, con la actual al final.
 */

const SEMANA = 7 * 24 * 60 * 60 * 1000;
const contar = (condicion: SQL | undefined) => sql<number>`(count(*) filter (where ${condicion}))::int`;

export type SemanaDePedidos = { lunes: string; recibidos: number; cerrados: number };

export type AnalisisDePedidos = {
  semanas: number;
  /** Pedidos que ve esta persona, de cualquier fecha: con cero no hay nada que analizar. */
  total: number;
  recibidos: number;
  /** En el mismo número de semanas, justo antes. */
  recibidosAntes: number;
  /** Los que salieron de la bandeja: entregados, rechazados o archivados. */
  cerrados: number;
  entregados: number;
  /** De los que tenían fecha en el periodo y ese día ya pasó. `tarde` incluye los que siguen abiertos. */
  puntualidad: { aTiempo: number; tarde: number };
  /** Mediana de días de calendario entre que llega y se entrega; `null` sin entregas. */
  medianaDeDias: number | null;
  /** Cerrados de los que el historial no guarda cuándo: no entran en ninguna cifra del periodo. */
  cerradosSinFecha: number;
  /** Una por semana, desde la primera con pedidos dentro del periodo. */
  porSemana: SemanaDePedidos[];
};

export async function analisisDePedidos(alcance: UserNetworkScope, semanas: number, ahora: Date = new Date()): Promise<AnalisisDePedidos> {
  const db = getDatabaseClient();
  const er = schema.eventReports;
  const todos = condicionDeIncidencias(alcance, "todas");
  const desde = inicioDelPeriodo(ahora, semanas);
  const antes = new Date(desde.getTime() - semanas * SEMANA);
  const { hoy } = limitesDelCalendario(ahora);
  // En qué semana del periodo cae una fecha: 0 es la primera.
  const semanaDe = (fecha: SQL) => sql<number>`floor(extract(epoch from (${fecha} - ${desde}::timestamptz)) / 604800)::int`;
  const dia = (fecha: SQL) => sql`(${fecha} at time zone ${ZONA})::date`;
  const entregado = condicionDeCorte("entregados", ahora, semanas);

  const [filas, llegadas, cierres] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        primero: sql<string | null>`min(${er.createdAt})`,
        recibidos: contar(condicionDeCorte("recibidos", ahora, semanas)),
        recibidosAntes: contar(sql`${er.createdAt} >= ${antes} and ${er.createdAt} < ${desde}`),
        cerrados: contar(condicionDeCorte("cerrados", ahora, semanas)),
        entregados: contar(entregado),
        aTiempo: contar(sql`${er.dueAt} >= ${desde} and ${er.dueAt} < ${hoy} and ${entregadoATiempo}`),
        tarde: contar(condicionDeCorte("tarde", ahora, semanas)),
        mediana: sql<number | null>`(percentile_cont(0.5) within group (order by (${dia(fechaDeEntrega)} - ${dia(sql`${er.createdAt}`)})) filter (where ${entregado}))::float8`,
        cerradosSinFecha: contar(sql`${er.status} in ('resolved', 'rechazada', 'cancelada', 'archived') and ${fechaDeCierre} is null`)
      })
      .from(er)
      .where(todos),
    db.select({ semana: semanaDe(sql`${er.createdAt}`), n: sql<number>`count(*)::int` }).from(er).where(and(todos, condicionDeCorte("recibidos", ahora, semanas))).groupBy(sql`1`),
    db.select({ semana: semanaDe(fechaDeCierre), n: sql<number>`count(*)::int` }).from(er).where(and(todos, condicionDeCorte("cerrados", ahora, semanas))).groupBy(sql`1`)
  ]);

  const c = filas[0]!;
  const recibidosPor = new Map(llegadas.map((f) => [Number(f.semana), f.n]));
  const cerradosPor = new Map(cierres.map((f) => [Number(f.semana), f.n]));
  // Antes del primer pedido no hay historia que enseñar: esas semanas no se dibujan en cero.
  const primera = c.primero ? Math.min(semanas - 1, Math.max(0, Math.floor((new Date(c.primero).getTime() - desde.getTime()) / SEMANA))) : semanas - 1;
  return {
    semanas,
    total: c.total,
    recibidos: c.recibidos,
    recibidosAntes: c.recibidosAntes,
    cerrados: c.cerrados,
    entregados: c.entregados,
    puntualidad: { aTiempo: c.aTiempo, tarde: c.tarde },
    medianaDeDias: c.mediana === null ? null : Number(c.mediana),
    cerradosSinFecha: c.cerradosSinFecha,
    porSemana: Array.from({ length: semanas - primera }, (_, i) => {
      const n = primera + i;
      return { lunes: new Date(desde.getTime() + n * SEMANA).toISOString(), recibidos: recibidosPor.get(n) ?? 0, cerrados: cerradosPor.get(n) ?? 0 };
    })
  };
}

export type CargaDeDepartamento = { categoria: string; total: number; estados: Record<string, number> };

/** Los pedidos abiertos ahora, por departamento y estado. Los cinco departamentos salen aunque no tengan ninguno. */
export async function cargaPorDepartamento(alcance: UserNetworkScope): Promise<CargaDeDepartamento[]> {
  const er = schema.eventReports;
  const filas = await getDatabaseClient()
    .select({ categoria: er.category, estado: er.status, n: sql<number>`count(*)::int` })
    .from(er)
    .where(condicionDeIncidencias(alcance, "atender"))
    .groupBy(er.category, er.status);
  const carga = new Map<string, CargaDeDepartamento>(CLAVES_DEPARTAMENTO_BAM.map((c) => [c, { categoria: c, total: 0, estados: {} }]));
  for (const f of filas) {
    const d = carga.get(f.categoria) ?? { categoria: f.categoria, total: 0, estados: {} };
    d.total += f.n;
    d.estados[f.estado] = f.n;
    carga.set(f.categoria, d);
  }
  return [...carga.values()].sort((a, b) => b.total - a.total);
}

export type ClienteEnAnalisis = {
  id: string;
  nombre: string;
  /** Todos los que ha pedido, abiertos o cerrados. */
  pedidos: number;
  abiertos: number;
  vencidos: number;
  /** La fecha comprometida más próxima entre lo abierto, de hoy en adelante. */
  proximaEntrega: string | null;
};

export type AnalisisDeClientes = {
  clientes: ClienteEnAnalisis[];
  /** Pedidos que abrió BAM sin cliente. */
  internos: { pedidos: number; abiertos: number; vencidos: number };
};

export async function analisisDeClientes(alcance: UserNetworkScope, ahora: Date = new Date()): Promise<AnalisisDeClientes> {
  const er = schema.eventReports;
  const up = schema.userProfiles;
  const abierto = condicionDeIncidencias(alcance, "atender");
  const filas = await getDatabaseClient()
    .select({
      id: er.clientUserId,
      nombre: sql<string | null>`coalesce(nullif(trim(${up.companyName}), ''), ${up.displayName})`,
      pedidos: sql<number>`count(*)::int`,
      abiertos: contar(abierto),
      vencidos: contar(condicionDeCorte("vencidos", ahora)),
      proxima: sql<string | null>`min(${er.dueAt}) filter (where ${and(abierto, sql`${er.dueAt} >= ${limitesDelCalendario(ahora).hoy}`)})`
    })
    .from(er)
    .leftJoin(up, eq(er.clientUserId, up.id))
    .where(condicionDeIncidencias(alcance, "todas"))
    .groupBy(er.clientUserId, up.companyName, up.displayName)
    .orderBy(sql`3 desc`, asc(up.displayName));
  const sueltos = filas.find((f) => f.id === null);
  return {
    clientes: filas.flatMap(({ id, nombre, proxima, ...cifras }) =>
      id === null ? [] : [{ id, nombre: nombre ?? "Cliente sin nombre", ...cifras, proximaEntrega: proxima ? new Date(proxima).toISOString() : null }]
    ),
    internos: { pedidos: sueltos?.pedidos ?? 0, abiertos: sueltos?.abiertos ?? 0, vencidos: sueltos?.vencidos ?? 0 }
  };
}
