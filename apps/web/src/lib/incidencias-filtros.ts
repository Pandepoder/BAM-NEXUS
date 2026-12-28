/**
 * Filtros de la pantalla de Tickets / Incidencias, sin base de datos: los usan la página,
 * la pantalla y la ruta de consulta. El texto del buscador NO va en la dirección web.
 */

export type VistaDeIncidencias = "atender" | "cerradas" | "todas";

/**
 * Los cortes que cuentan las cifras de Inicio y de Análisis. Cada cifra abre la bandeja con el suyo, y las dos
 * usan la misma condición (`condicionDeCorte`), así que el número y la lista siempre coinciden.
 */
export const CORTES_DE_PEDIDOS = {
  vencidos: "Vencidos",
  hoy: "Vencen hoy",
  en_curso: "En curso",
  con_cliente: "Con el cliente",
  recibidos: "Recibidos",
  cerrados: "Cerrados",
  entregados: "Entregados",
  tarde: "Fuera de tiempo"
} as const;

export type CorteDePedidos = keyof typeof CORTES_DE_PEDIDOS;

const esCorte = (v: string): v is CorteDePedidos => Object.hasOwn(CORTES_DE_PEDIDOS, v);

/** Los cortes que miran un periodo y no lo que hay ahora. Pueden traer pedidos ya cerrados. */
const CORTES_CON_PERIODO: readonly CorteDePedidos[] = ["recibidos", "cerrados", "entregados", "tarde"];
export const corteConPeriodo = (corte: CorteDePedidos | null): boolean => corte !== null && CORTES_CON_PERIODO.includes(corte);

/** El periodo de un corte, en semanas de lunes a domingo; 1 es solo la actual. */
export const PERIODOS_DE_CORTE = { 1: "Esta semana", 4: "Últimas 4 semanas", 12: "Últimas 12 semanas", 26: "Últimas 26 semanas" } as const;

/** La bandeja con un corte puesto. */
export function direccionDeCorte(corte: CorteDePedidos, semanas = 1): string {
  return `/admin-incidencias?${corteConPeriodo(corte) ? "vista=todas&" : ""}corte=${corte}${semanas > 1 ? `&semanas=${semanas}` : ""}`;
}

export type FiltrosDeIncidencias = {
  vista: VistaDeIncidencias;
  categoria: string | null;
  prioridad?: string | null;
  /** Un uuid, o `sin`: los pedidos internos. */
  cliente?: string | null;
  seccion: number | null;
  /** `mias`: asignadas a quien mira; `sin`: sin persona ni equipo; un uuid: esa persona (solo del alcance). */
  responsable: string | null;
  corte: CorteDePedidos | null;
  /** Solo con un corte de periodo; sin él, la semana actual. */
  semanas?: number;
  /** Abiertas hace más de N días. */
  antiguedad: 7 | 30 | null;
  /** Solo las que esperan que alguien las acepte. */
  porAceptar: boolean;
  /** Solo las que no tienen sección electoral. */
  sinSeccion: boolean;
  pagina: number;
  /** Texto del buscador: nunca en la dirección. */
  q: string;
};

export const POR_PAGINA_INCIDENCIAS = 30;
export const LARGO_MAXIMO_BUSQUEDA_INCIDENCIAS = 80;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIORIDADES = new Set(["baja", "media", "alta", "urgente"]);

const uno = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s.trim() : typeof s === "number" ? String(s) : "";
};

export function leerFiltrosDeIncidencias(fuente: Record<string, unknown>): FiltrosDeIncidencias {
  const vista = uno(fuente.vista);
  const seccion = Number(uno(fuente.seccion));
  const responsable = uno(fuente.responsable);
  const antiguedad = Number(uno(fuente.antiguedad));
  const categoria = uno(fuente.categoria);
  const prioridad = uno(fuente.prioridad);
  const cliente = uno(fuente.cliente);
  const corte = uno(fuente.corte);
  const semanas = Number(uno(fuente.semanas));
  return {
    vista: vista === "cerradas" || vista === "todas" ? vista : "atender",
    categoria: /^[a-z_]{2,30}$/.test(categoria) ? categoria : null,
    ...(PRIORIDADES.has(prioridad) ? { prioridad } : {}),
    ...(cliente === "sin" || UUID.test(cliente) ? { cliente } : {}),
    seccion: Number.isInteger(seccion) && seccion > 0 && seccion < 100000 ? seccion : null,
    responsable: responsable === "mias" || responsable === "sin" || UUID.test(responsable) ? responsable : null,
    corte: esCorte(corte) ? corte : null,
    ...(esCorte(corte) && corteConPeriodo(corte) && semanas > 1 && Object.hasOwn(PERIODOS_DE_CORTE, semanas) ? { semanas } : {}),
    antiguedad: antiguedad === 7 || antiguedad === 30 ? antiguedad : null,
    porAceptar: ["1", "true"].includes(uno(fuente.por_aceptar ?? fuente.porAceptar)),
    sinSeccion: ["1", "true"].includes(uno(fuente.sin_seccion ?? fuente.sinSeccion)),
    pagina: Math.max(1, Math.min(1000, Math.floor(Number(uno(fuente.page) || uno(fuente.pagina)) || 1))),
    q: uno(fuente.q).slice(0, LARGO_MAXIMO_BUSQUEDA_INCIDENCIAS)
  };
}

/** La parte de los filtros que va en la dirección web: nunca el texto del buscador. */
export function direccionDeFiltros(f: FiltrosDeIncidencias): string {
  const p = new URLSearchParams();
  if (f.vista !== "atender") p.set("vista", f.vista);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.prioridad) p.set("prioridad", f.prioridad);
  if (f.cliente) p.set("cliente", f.cliente);
  if (f.seccion) p.set("seccion", String(f.seccion));
  if (f.responsable) p.set("responsable", f.responsable);
  if (f.corte) p.set("corte", f.corte);
  if (corteConPeriodo(f.corte) && f.semanas && f.semanas > 1) p.set("semanas", String(f.semanas));
  if (f.antiguedad) p.set("antiguedad", String(f.antiguedad));
  if (f.porAceptar) p.set("por_aceptar", "1");
  if (f.sinSeccion) p.set("sin_seccion", "1");
  if (f.pagina > 1) p.set("page", String(f.pagina));
  const texto = p.toString();
  return texto ? `?${texto}` : "";
}

export function diasEntre(desde: Date, hasta: Date): number {
  const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const a = Date.parse(`${dia(desde)}T00:00:00Z`);
  const b = Date.parse(`${dia(hasta)}T00:00:00Z`);
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function haceCuanto(dias: number): string {
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  return `hace ${dias} días`;
}

export function urgenciaPorDias(dias: number): "reciente" | "atencion" | "urgente" {
  if (dias < 3) return "reciente";
  if (dias <= 7) return "atencion";
  return "urgente";
}
