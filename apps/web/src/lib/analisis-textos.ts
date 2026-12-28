import type { AnalisisDePedidos, CargaDeDepartamento, ClienteEnAnalisis } from "./analisis-pedidos";
import { ESTADOS_ABIERTOS, ESTADOS_INCIDENCIA } from "./estados-incidencia";
import { ZONA } from "./fechas-nexo";

/** Lo que Análisis elige, ordena y dice con sus cifras. Sin base de datos: vale en el servidor y en el navegador. */

export const VISTAS_DE_ANALISIS = { pedidos: "Pedidos", clientes: "Clientes", contactos: "Contactos" } as const;
export type VistaDeAnalisis = keyof typeof VISTAS_DE_ANALISIS;

export const PERIODOS_EN_SEMANAS = [4, 12, 26] as const;
export type PeriodoEnSemanas = (typeof PERIODOS_EN_SEMANAS)[number];
const PERIODO_DE_ENTRADA: PeriodoEnSemanas = 12;

export function leerAnalisis(fuente: Record<string, unknown>): { vista: VistaDeAnalisis; semanas: PeriodoEnSemanas } {
  const { vista, periodo } = fuente;
  return {
    vista: typeof vista === "string" && Object.hasOwn(VISTAS_DE_ANALISIS, vista) ? (vista as VistaDeAnalisis) : "pedidos",
    semanas: PERIODOS_EN_SEMANAS.find((p) => String(p) === periodo) ?? PERIODO_DE_ENTRADA
  };
}

export function direccionDeAnalisis(vista: VistaDeAnalisis, semanas: PeriodoEnSemanas = PERIODO_DE_ENTRADA): string {
  const p = new URLSearchParams();
  if (vista !== "pedidos") p.set("vista", vista);
  if (semanas !== PERIODO_DE_ENTRADA) p.set("periodo", String(semanas));
  const texto = p.toString();
  return texto ? `/analytics?${texto}` : "/analytics";
}

/** «21 dic», del lunes de la semana. */
export const diaDeSemana = (iso: string): string =>
  new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "numeric", month: "short" }).format(new Date(iso)).replace(".", "");

export function porcentajeATiempo(p: { aTiempo: number; tarde: number }): number | null {
  const total = p.aTiempo + p.tarde;
  return total === 0 ? null : Math.round((p.aTiempo / total) * 100);
}

/** La línea que explica cada cifra. */
export function contextoDelAnalisis(a: AnalisisDePedidos): Record<"recibidos" | "cerrados" | "aTiempo" | "dias", string> {
  const { cerrados, entregados, puntualidad } = a;
  const conFecha = puntualidad.aTiempo + puntualidad.tarde;
  const sinEntregar = cerrados - entregados;
  return {
    // Sin nada antes del periodo no hay con qué comparar: se dice desde cuándo hay pedidos.
    recibidos: a.recibidosAntes === 0 && a.porSemana[0] ? `Desde la semana del ${diaDeSemana(a.porSemana[0].lunes)}` : `En las ${a.semanas} semanas anteriores, ${a.recibidosAntes}`,
    cerrados:
      cerrados === 0 ? "Ninguno en el periodo"
      : sinEntregar === 0 ? (cerrados === 1 ? "Se entregó" : "Todos entregados")
      : `${entregados} ${entregados === 1 ? "entregado" : "entregados"} y ${sinEntregar} sin entregar`,
    aTiempo:
      conFecha === 0 ? "Sin fechas cumplidas en el periodo"
      : puntualidad.tarde === 0 ? (conFecha === 1 ? "El único con fecha" : `Los ${conFecha} con fecha`)
      : `${puntualidad.tarde} de ${conFecha} fuera de tiempo`,
    dias: a.medianaDeDias === null ? "Sin entregas en el periodo" : entregados === 1 ? "De 1 entrega" : `Mediana de ${entregados} entregas`
  };
}

/** Las tres etapas de la barra de carga: cinco colores de estado juntos no se distinguen con daltonismo. */
export const ETAPAS_DE_CARGA = [
  { clave: "sin_empezar", texto: "Sin empezar", estados: ["pendiente", "active"] },
  { clave: "en_proceso", texto: "En proceso", estados: ["in_progress", "cambios_solicitados"] },
  { clave: "con_cliente", texto: "Con el cliente", estados: ["en_revision"] }
] as const;

export function etapasDe(d: CargaDeDepartamento): Array<{ clave: string; texto: string; total: number }> {
  return ETAPAS_DE_CARGA.map((e) => ({ clave: e.clave, texto: e.texto, total: e.estados.reduce((n, s) => n + (d.estados[s] ?? 0), 0) }));
}

/** «Aceptado: 2 · En proceso: 1»: el estado exacto, con el mismo nombre que en la bandeja. */
export function detalleDeEstados(d: CargaDeDepartamento): string {
  return ESTADOS_ABIERTOS.filter((s) => d.estados[s])
    .map((s) => `${ESTADOS_INCIDENCIA[s]!.label}: ${d.estados[s]}`)
    .join(" · ");
}

export const FILTROS_DE_CLIENTES = {
  pedidos: { texto: "Todos", unidad: "pedidos" },
  abiertos: { texto: "Con trabajo abierto", unidad: "abiertos" },
  vencidos: { texto: "Con vencidos", unidad: "vencidos" }
} as const;
/** El filtro es también lo que se cuenta: con «Con vencidos», la lista y la dona van por vencidos. */
export type FiltroDeClientes = keyof typeof FILTROS_DE_CLIENTES;

export function ordenarClientes(clientes: readonly ClienteEnAnalisis[], filtro: FiltroDeClientes): ClienteEnAnalisis[] {
  return clientes.filter((c) => c[filtro] > 0).sort((a, b) => b[filtro] - a[filtro] || a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
}

/** La bandeja con los pedidos de ese cliente que cuenta el filtro. */
export function direccionDeCliente(id: string, filtro: FiltroDeClientes): string {
  const p = new URLSearchParams(filtro === "pedidos" ? { vista: "todas", cliente: id } : { cliente: id, ...(filtro === "vencidos" ? { corte: "vencidos" } : {}) });
  return `/admin-incidencias?${p.toString()}`;
}

const CLIENTES_EN_LA_DONA = 4;
export type PorcionDeClientes = { id: string; nombre: string; total: number; porcentaje: number; /** 1 a 4; 0 es «Otros». */ color: number };

/**
 * Los cuatro clientes con más y «Otros». El color es del cliente: quien ya estaba entre los cuatro de «Todos» lo
 * conserva al filtrar, y los demás toman los que quedan libres.
 */
export function porcionesDeClientes(clientes: readonly ClienteEnAnalisis[], filtro: FiltroDeClientes): PorcionDeClientes[] {
  const fijos = new Map(ordenarClientes(clientes, "pedidos").slice(0, CLIENTES_EN_LA_DONA).map((c, i) => [c.id, i + 1]));
  const orden = ordenarClientes(clientes, filtro);
  const total = orden.reduce((n, c) => n + c[filtro], 0);
  const primeros = orden.slice(0, CLIENTES_EN_LA_DONA);
  const usados = new Set(primeros.map((c) => fijos.get(c.id)));
  const libres = [1, 2, 3, 4].filter((n) => !usados.has(n));
  const porcion = (id: string, nombre: string, n: number, color: number): PorcionDeClientes => ({ id, nombre, total: n, porcentaje: Math.round((n / total) * 100), color });
  const porciones = primeros.map((c) => porcion(c.id, c.nombre, c[filtro], fijos.get(c.id) ?? libres.shift()!));
  const resto = orden.slice(CLIENTES_EN_LA_DONA).reduce((n, c) => n + c[filtro], 0);
  return resto ? [...porciones, porcion("otros", "Otros", resto, 0)] : porciones;
}
