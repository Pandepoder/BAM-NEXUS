import { and, eq, inArray, sql } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { veCiudadano } from "@/lib/contact-visibility";
import { condicionPorAutor } from "@/lib/alcance-municipal";
import { getDatabaseClient } from "@/lib/db-client";
import { esAlcanceCliente, incidentScopeCondition } from "@/lib/incident-visibility";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { puedeVerReporte } from "@/lib/problemas";

export const PREFIJO_DE_ARCHIVOS = "/api/uploads/";

/** Nombre de archivo en disco: sin rutas, sin `..`, solo caracteres de nombre. */
export function esNombreDeArchivoValido(nombre: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(nombre) && !nombre.includes("..");
}

export function urlDeArchivo(nombre: string): string {
  return PREFIJO_DE_ARCHIVOS + nombre;
}

/** El nombre del archivo de una URL `/api/uploads/<nombre>`; cualquier otra cosa, `null`. */
export function nombreDesdeUrl(url: unknown): string | null {
  if (typeof url !== "string" || !url.startsWith(PREFIJO_DE_ARCHIVOS)) return null;
  const nombre = url.slice(PREFIJO_DE_ARCHIVOS.length);
  return esNombreDeArchivoValido(nombre) ? nombre : null;
}

/**
 * Las URLs de una lista de adjuntos tal como se guarda: objetos `{ url, type, name }` (lo que
 * produce `MediaUploader`) o textos sueltos.
 */
export function urlsDeAdjuntos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  const urls: string[] = [];
  for (const elemento of valor) {
    if (typeof elemento === "string") urls.push(elemento);
    else if (elemento && typeof elemento === "object" && typeof (elemento as { url?: unknown }).url === "string") {
      urls.push((elemento as { url: string }).url);
    }
  }
  return urls;
}

/** Condición «esta columna jsonb contiene la URL», en cualquiera de las dos formas de guardarla. */
function contieneUrl(columna: typeof schema.eventReports.mediaUrls | typeof schema.socialListening.photoUrls, url: string) {
  return sql`(${columna} @> ${JSON.stringify([{ url }])}::jsonb OR ${columna} @> ${JSON.stringify([url])}::jsonb)`;
}

/** Condición para adjuntos guardados en `activity_history.data -> 'attachments'`. */
function comentarioContieneUrl(url: string) {
  return sql`(${schema.activityHistory.data}->'attachments' @> ${JSON.stringify([{ url }])}::jsonb)`;
}

/**
 * ¿Puede esta persona descargar/ver el archivo?
 *
 * Aislamiento multi-cliente: un usuario `cliente` únicamente accede a:
 *  1. archivos que él mismo subió;
 *  2. adjuntos en sus propios tickets (`incidentScopeCondition`);
 *  3. adjuntos en comentarios `visibility = 'public'` de sus propios tickets (jamás notas internas);
 *  4. capturas de sus propios reportes de problema y avatares de perfil.
 */
export async function puedeVerArchivo(nombre: string, userId: string): Promise<boolean> {
  if (!esNombreDeArchivoValido(nombre)) return false;
  const db = getDatabaseClient();
  const url = urlDeArchivo(nombre);

  const [propio] = await db
    .select({ nombre: schema.uploadedFiles.fileName })
    .from(schema.uploadedFiles)
    .where(and(eq(schema.uploadedFiles.fileName, nombre), eq(schema.uploadedFiles.uploadedByUserId, userId)))
    .limit(1);
  if (propio) return true;

  const [perfil] = await db
    .select({ id: schema.userProfiles.id })
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.photoUrl, url))
    .limit(1);
  if (perfil) return true;

  const alcance = await resolveUserNetworkScope(userId);
  const alcanceIncidencias = incidentScopeCondition(alcance);

  // 1. Adjuntos directos del ticket/incidencia visible
  const [evento] = await db
    .select({ id: schema.eventReports.id })
    .from(schema.eventReports)
    .where(and(contieneUrl(schema.eventReports.mediaUrls, url), alcanceIncidencias))
    .limit(1);
  if (evento) return true;

  // 2. Adjuntos en comentarios del hilo del ticket visible (para clientes, SOLO comentarios públicos)
  const [comentario] = await db
    .select({ id: schema.activityHistory.id })
    .from(schema.activityHistory)
    .innerJoin(schema.eventReports, eq(schema.activityHistory.eventReportId, schema.eventReports.id))
    .where(
      and(
        comentarioContieneUrl(url),
        esAlcanceCliente(alcance) ? eq(schema.activityHistory.visibility, "public") : undefined,
        alcanceIncidencias
      )
    )
    .limit(1);
  if (comentario) return true;

  // 3. Captura de un reporte de problema propio o bajo su administración
  const reportes = await db
    .select({ creadoPor: schema.problemReports.createdByUserId })
    .from(schema.problemReports)
    .where(eq(schema.problemReports.photoUrl, url))
    .limit(5);
  if (reportes.some((r) => puedeVerReporte(alcance, r.creadoPor))) return true;

  // Los clientes externos no ven archivos de módulos internos (escucha social / directorio de contactos).
  if (esAlcanceCliente(alcance)) return false;

  const [escucha] = await db
    .select({ id: schema.socialListening.id })
    .from(schema.socialListening)
    .where(and(
      contieneUrl(schema.socialListening.photoUrls, url),
      condicionPorAutor(alcance, schema.socialListening.municipalityId, schema.socialListening.createdByUserId)
    ))
    .limit(1);
  if (escucha) return true;

  const bardas = await db
    .select({ id: schema.contacts.id })
    .from(schema.contacts)
    .where(eq(schema.contacts.bardaPhotoUrl, url))
    .limit(5);
  for (const { id } of bardas) {
    if (await veCiudadano(alcance, id)) return true;
  }

  return false;
}

/**
 * Antes de guardar adjuntos: cada uno tiene que ser un archivo subido a esta aplicación y, si no
 * estaba ya en el registro que se edita, subido por la misma persona que guarda.
 */
export async function motivoSiAdjuntosAjenos(
  userId: string,
  urls: readonly string[],
  yaAdjuntas: readonly string[] = [],
  opciones: { soloImagenes?: boolean } = {}
): Promise<string | null> {
  const nuevas = urls.filter((u) => !yaAdjuntas.includes(u));
  if (nuevas.length === 0) return null;

  const nombres: string[] = [];
  for (const url of nuevas) {
    const nombre = nombreDesdeUrl(url);
    if (!nombre) return "Solo se pueden adjuntar archivos subidos desde la aplicación.";
    nombres.push(nombre);
  }

  const propios = await getDatabaseClient()
    .select({ nombre: schema.uploadedFiles.fileName, tipo: schema.uploadedFiles.mediaType })
    .from(schema.uploadedFiles)
    .where(and(inArray(schema.uploadedFiles.fileName, nombres), eq(schema.uploadedFiles.uploadedByUserId, userId)));
  const deQuienGuarda = new Map(propios.map((p) => [p.nombre, p.tipo]));
  if (nombres.some((n) => !deQuienGuarda.has(n))) {
    return "Uno de los archivos adjuntos no lo subiste tú. Vuelve a subir el archivo desde este formulario.";
  }
  if (opciones.soloImagenes && nombres.some((n) => deQuienGuarda.get(n) !== "image")) {
    return "Aquí solo se puede adjuntar una foto.";
  }
  return null;
}
