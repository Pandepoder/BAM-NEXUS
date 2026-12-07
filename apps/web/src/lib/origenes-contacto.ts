/**
 * De dónde llegó un contacto, con las palabras de BAM. Una sola lista para el alta (`/crm/nuevo`), la ficha y el
 * análisis: las claves son las que ya guarda la base (`contacts.origin`), algunas con nombre del sistema anterior
 * (`toca_toca` es «Prospección directa»); se quedan así para no tocar los datos.
 */
export const ETIQUETAS_ORIGEN: Record<string, string> = {
  toca_toca: "Prospección directa",
  enlace_personal: "Contacto personal",
  recomendacion: "Recomendación",
  evento: "Evento o presentación",
  visita: "Reunión o visita",
  otro: "Otro",
  importacion: "Lista de Excel"
};

/** Los que se eligen al registrar a mano (la importación los marca sola). */
export const ORIGENES_DEL_ALTA = ["toca_toca", "enlace_personal", "recomendacion", "evento", "visita", "otro"] as const;

export function etiquetaDeOrigen(origen: string | null | undefined): string {
  return ETIQUETAS_ORIGEN[origen ?? "toca_toca"] ?? "Otro";
}
