/**
 * El buscador del panel (Ctrl+K): lo que comparten el servidor y la pantalla. Sin base de datos ni React,
 * para poder probarlo. Las pantallas se filtran en el navegador, de las que el menú ya le permite a la
 * persona; los pedidos y contactos los busca `POST /api/buscar` con su alcance.
 */

/** Con menos letras, casi todo coincide: hasta aquí solo se filtran las pantallas. */
export const LETRAS_MINIMAS = 2;
export const LARGO_MAXIMO_BUSQUEDA = 80;

export type PedidoEncontrado = {
  id: string;
  folio: string | null;
  titulo: string;
  estado: string;
  /** Empresa o nombre del cliente. Quien es cliente no lo recibe: todos son suyos. */
  cliente: string | null;
};

/** Solo el nombre: el teléfono y el correo se ven en la ficha. */
export type ContactoEncontrado = { id: string; nombre: string };

export type ResultadoDelBuscador = { pedidos: PedidoEncontrado[]; contactos: ContactoEncontrado[] };

export const SIN_RESULTADOS: ResultadoDelBuscador = { pedidos: [], contactos: [] };

/** El texto que llega en el cuerpo, recortado; cualquier otra cosa es «no buscó nada». */
export function leerBusqueda(cuerpo: unknown): string {
  const q = cuerpo && typeof cuerpo === "object" && !Array.isArray(cuerpo) ? (cuerpo as { q?: unknown }).q : null;
  return typeof q === "string" ? q.trim().slice(0, LARGO_MAXIMO_BUSQUEDA) : "";
}

/** Minúsculas y sin acentos: se escribe «analisis» y se encuentra «Análisis». */
export function llano(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

const palabras = (texto: string) => llano(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export type PantallaBuscable = { label: string; corto?: string | undefined; ayuda?: string | undefined; modulo: string };

/**
 * Las pantallas en las que cada palabra escrita empieza alguna de las suyas. Primero las que coinciden por
 * su nombre; después, las que coinciden por su módulo («clientes» encuentra el Directorio). Sin texto, todas
 * en el orden del menú.
 */
export function filtrarPantallas<T extends PantallaBuscable>(pantallas: readonly T[], texto: string): T[] {
  const buscadas = palabras(texto);
  if (buscadas.length === 0) return llano(texto) ? [] : [...pantallas];
  const contiene = (en: string[]) => buscadas.every((b) => en.some((p) => p.startsWith(b)));
  const porNombre: T[] = [];
  const porModulo: T[] = [];
  for (const p of pantallas) {
    if (contiene(palabras(`${p.label} ${p.corto ?? ""}`))) porNombre.push(p);
    else if (contiene(palabras(`${p.label} ${p.ayuda ?? ""} ${p.modulo}`))) porModulo.push(p);
  }
  return [...porNombre, ...porModulo];
}

/**
 * Lo que ya estaba en pantalla y también coincide con lo que se acaba de escribir. Mientras llega la
 * respuesta nueva se enseña solo esto: así Enter nunca abre un resultado de la búsqueda anterior.
 */
export function siguenCoincidiendo(resultado: ResultadoDelBuscador, texto: string): ResultadoDelBuscador {
  const buscado = llano(texto);
  const contiene = (...partes: Array<string | null>) => partes.some((p) => p !== null && llano(p).includes(buscado));
  return {
    pedidos: resultado.pedidos.filter((p) => contiene(p.folio, p.titulo, p.cliente)),
    contactos: resultado.contactos.filter((c) => contiene(c.nombre))
  };
}

/** La opción siguiente o anterior, dando la vuelta en los extremos. */
export function moverOpcion(actual: number, paso: 1 | -1, total: number): number {
  return total === 0 ? 0 : (actual + paso + total) % total;
}
