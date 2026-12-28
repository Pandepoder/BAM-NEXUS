import { ZONA } from "./fechas-nexo";
import { direccionDeCorte } from "./incidencias-filtros";
import type { CifrasDelInicio } from "./inicio-nexo";

/** Lo que «Inicio» dice con sus cifras. Sin base de datos: se prueba con números sueltos. */

const SEMANAS_DE_LA_SERIE = 8;

/**
 * Los recibidos por semana en orden, con ceros en las semanas sin pedidos. Empieza en la primera semana
 * que tuvo alguno: antes de eso no hay historia que enseñar.
 */
export function serieSemanal(porSemana: ReadonlyMap<number, number>): number[] {
  const primera = Math.min(0, ...porSemana.keys());
  const desde = Math.max(primera, 1 - SEMANAS_DE_LA_SERIE);
  return Array.from({ length: 1 - desde }, (_, i) => porSemana.get(desde + i) ?? 0);
}

const lista = (partes: string[]) => (partes.length < 2 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`);

type LoQueUrge = Pick<CifrasDelInicio, "vencidos" | "vencenHoy" | "porRevisar" | "proximaFecha">;

/** La frase del día y la única acción de la portada: lo más urgente que haya, en este orden. */
export function portadaDelDia(c: LoQueUrge): { resumen: string; accion: { texto: string; href: string } } {
  const partes: string[] = [];
  if (c.vencidos) partes.push(c.vencidos === 1 ? "1 pedido vencido" : `${c.vencidos} pedidos vencidos`);
  if (c.vencenHoy) partes.push(c.vencenHoy === 1 ? "1 vence hoy" : `${c.vencenHoy} vencen hoy`);
  if (c.porRevisar) partes.push(c.porRevisar === 1 ? "1 espera tu revisión" : `${c.porRevisar} esperan tu revisión`);

  let resumen = `${lista(partes)}.`;
  if (partes.length === 0) {
    resumen = "Nada vencido ni para hoy.";
    if (c.proximaFecha) {
      const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "numeric", month: "long" }).format(new Date(c.proximaFecha));
      resumen += ` Lo siguiente vence el ${fecha}.`;
    }
  }

  if (c.vencidos) return { resumen, accion: { texto: c.vencidos === 1 ? "Atender el vencido" : `Atender los ${c.vencidos} vencidos`, href: direccionDeCorte("vencidos") } };
  if (c.vencenHoy) return { resumen, accion: { texto: "Ver lo que vence hoy", href: direccionDeCorte("hoy") } };
  if (c.porRevisar) return { resumen, accion: { texto: c.porRevisar === 1 ? "Revisar 1 pedido" : `Revisar ${c.porRevisar} pedidos`, href: "/admin-incidencias?por_aceptar=1" } };
  return { resumen, accion: { texto: "Abrir la bandeja", href: "/admin-incidencias" } };
}

export type TextosDeCifras = Record<"vencidos" | "enCurso" | "conElCliente" | "recibidos", string>;

/** La línea que explica cada cifra. */
export function contextoDeCifras(c: CifrasDelInicio): TextosDeCifras {
  const dias = c.diasDelMasAtrasado ?? 0;
  const atraso = dias <= 1 ? "desde ayer" : `hace ${dias} días`;
  return {
    vencidos: c.vencidos === 0 ? "Todo al día" : c.vencidos === 1 ? atraso.replace(/^./, (l) => l.toUpperCase()) : `El más atrasado, ${atraso}`,
    enCurso: c.enCurso === 0 ? "Nada en marcha" : c.enCursoSinResponsable ? `${c.enCursoSinResponsable} sin responsable` : "Todos con responsable",
    conElCliente: c.conElCliente === 0 ? "Nada por aprobar" : c.conElCliente === 1 ? "Espera su aprobación" : "Esperan su aprobación",
    recibidos: `Esta semana; la pasada, ${c.recibidos.semanaPasada}`
  };
}

/** Hasta tres nombres y cuántos más: «Ana, Luis, Eva y 2 más». */
export function nombrarLibres(nombres: readonly string[]): string {
  const visibles = nombres.slice(0, 3);
  const resto = nombres.length - visibles.length;
  return lista(resto ? [...visibles, `${resto} más`] : [...visibles]);
}
