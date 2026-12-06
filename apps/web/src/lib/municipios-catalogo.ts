import { sql } from "drizzle-orm";

import { getDatabaseClient } from "@/lib/db-client";

/**
 * El nombre del catálogo (`municipalities`) que corresponde a cada texto escrito a mano, en una sola consulta.
 *
 * Usa `municipio_por_texto` (migración 0022), la misma regla con la que la base resuelve la llave de municipio:
 * sin importar acentos ni mayúsculas («zapopan» → «Zapopan»), un nombre que aparece dentro del texto o un
 * pedazo de un único nombre («Tlaquepaque» → «San Pedro Tlaquepaque»). Ante la duda («Ixtlahuacán» puede ser
 * dos) o un nombre que no está, `null`: no se adivina. Sin esto, el alta guardaba el texto tal cual y la llave
 * solo se resolvía con el nombre exacto; lo demás acababa en la sede de quien capturaba o en General.
 *
 * La llave del mapa es el texto recortado (`trim`), como llega en el renglón.
 */
export async function municipiosDelCatalogo(textos: readonly string[]): Promise<Map<string, string | null>> {
  const distintos = [...new Set(textos.map((t) => t.trim()).filter(Boolean))];
  if (distintos.length === 0) return new Map();
  const valores = sql.join(
    distintos.map((t) => sql`(${t.slice(0, 100)})`),
    sql`, `
  );
  const { rows } = await getDatabaseClient().execute<{ texto: string; nombre: string | null }>(sql`
    SELECT t.texto, m.name AS nombre
    FROM (VALUES ${valores}) AS t(texto)
    LEFT JOIN municipalities m ON m.id = municipio_por_texto(t.texto)
  `);
  const porTexto = new Map(rows.map((r) => [r.texto, r.nombre]));
  return new Map(distintos.map((t) => [t, porTexto.get(t.slice(0, 100)) ?? null]));
}

/** El aviso de un municipio que no se encontró en el catálogo, o que puede ser más de uno. */
export const municipioNoEncontrado = (texto: string): string =>
  `«${texto.trim()}» no coincide con un solo municipio del catálogo. Escríbelo completo, como en la lista.`;
