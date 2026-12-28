import { sql, type SQL } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { ZONA } from "./fechas-nexo";

/**
 * Cuándo se cerró y cuándo se entregó un pedido, en SQL. Se lee del historial y no de `closed_at`, porque
 * archivar reescribe esa fecha. Un pedido cerrado sin historial no tiene fecha: da `null`.
 */

const er = schema.eventReports;
/** Con la tabla escrita: dentro de una subconsulta, `id` a secas sería el del historial. */
const idDelPedido = sql`${er}.${sql.identifier("id")}`;
const CERRADOS = sql.raw("('resolved', 'rechazada', 'cancelada', 'archived')");

/** El momento en que salió de la bandeja: el primero de los cierres desde la última vez que estuvo abierto. */
export const fechaDeCierre: SQL = sql`(case when ${er.status} in ${CERRADOS} then (
  select min(h.created_at) from activity_history h
  where h.event_report_id = ${idDelPedido} and h.data->>'toStatus' in ${CERRADOS}
    and h.created_at > coalesce((
      select max(a.created_at) from activity_history a
      where a.event_report_id = ${idDelPedido} and a.data->>'toStatus' is not null and a.data->>'toStatus' not in ${CERRADOS}
    ), '-infinity'::timestamptz)
) end)`;

/** ¿Terminó entregado? Un archivado cuenta solo si su último estado antes de archivarse fue «Entregado». */
export const seEntrego: SQL = sql`(${er.status} in ('resolved', 'archived') and coalesce((
  select h.kind from activity_history h
  where h.event_report_id = ${idDelPedido} and h.data->>'toStatus' is not null and h.data->>'toStatus' <> 'archived'
  order by h.created_at desc limit 1
) = 'completed', false))`;

export const fechaDeEntrega: SQL = sql`(case when ${seEntrego} then ${fechaDeCierre} end)`;

/** El último envío a revisión antes de entregarse; si no pasó por revisión, la entrega misma. */
const envioDeBam: SQL = sql`coalesce((
  select max(h.created_at) from activity_history h
  where h.event_report_id = ${idDelPedido} and h.data->>'toStatus' = 'en_revision' and h.created_at <= ${fechaDeEntrega}
), ${fechaDeEntrega})`;

/** El final del día de la fecha compromiso, en hora de Ciudad de México. */
const finDelDiaComprometido: SQL = sql`((date_trunc('day', ${er.dueAt} at time zone ${ZONA}) + interval '1 day') at time zone ${ZONA})`;

/** BAM envió el trabajo a más tardar el día comprometido, y se aprobó: la espera del cliente no cuenta. */
export const entregadoATiempo: SQL = sql`(${seEntrego} and ${envioDeBam} < ${finDelDiaComprometido})`;
export const entregadoTarde: SQL = sql`(${seEntrego} and ${envioDeBam} >= ${finDelDiaComprometido})`;
