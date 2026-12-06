import { eq, inArray } from "drizzle-orm";

import { displayNameMaxLength } from "@tonala/modules/contacts/domain";
import type { ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import { registrarCiudadano } from "@/lib/alta-ciudadano";
import { veCiudadano } from "@/lib/contact-visibility";
import { getDatabaseClient } from "@/lib/db-client";
import { esUuid } from "@/lib/ids";
import {
  RENGLONES_POR_TANDA,
  coordenadasDelRenglon,
  esCorreo,
  fechaDelRenglon,
  nombreDelRenglon,
  repetidosEnElArchivo,
  seccionDelRenglon,
  telefonoDeDiezDigitos,
  type CampoImportable,
  type RenglonDelArchivo
} from "@/lib/importar-ciudadanos";
import { municipioNoEncontrado, municipiosDelCatalogo } from "@/lib/municipios-catalogo";
import type { UserNetworkScope } from "@/lib/network-hierarchy";
import { registrarError } from "@/lib/registro";
import { ciudadanosConLosTelefonos } from "@/lib/telefono-repetido";

/**
 * Importar ciudadanos desde un Excel (`/crm/importar`). La pantalla lee el archivo y manda los renglones; aquí
 * se revisan (sin guardar nada), se guardan en tandas y, a quien solo trae domicilio, se le busca en el mapa.
 *
 * - **Quién:** solo administración. El maestro importa a cualquier municipio; un administrador municipal, solo
 *   al suyo (un renglón de otro municipio es un error del renglón). Decisión del dueño, 2026-11-21.
 * - **Cada renglón** trae nombre, teléfono (diez dígitos) y calle. Se guarda con el alta de siempre
 *   (`registrarCiudadano`): mismo cifrado, misma huella de teléfono, misma auditoría por persona.
 * - **Repetidos:** el teléfono que ya está en el padrón o dos veces en el archivo no se guarda. Solo se dice de
 *   quién es la ficha si quien importa puede abrirla, como en el alta.
 * - **Municipio:** el escrito se lee contra el catálogo como en la calle («zapopan», «Tlaquepaque»); uno que no
 *   está o que puede ser dos es un error del renglón (`municipiosDelCatalogo`).
 * - **Ubicación:** con latitud y longitud, en su punto, tal cual; con sección, la sección por su número; los demás,
 *   con su domicilio y sin punto. CRM-BAM quitó la cartografía electoral: la sección ya no se deduce del punto, no
 *   se revisa que el punto caiga en ella y ya no se busca el domicilio en OpenStreetMap.
 * - **Auditoría:** cada revisión y cada tanda guardada, solo con números (nunca nombres ni teléfonos).
 */

export type ContextoDeImportacion = {
  alcance: UserNetworkScope;
  /** El municipio que administra; `null` para el maestro, que importa a cualquiera. */
  municipioPropio: string | null;
};

export type Rechazo = { ok: false; status: number; message: string };

/** ¿Quién importa y a dónde? Un `Rechazo` para quien no es administración. */
export async function contextoDeImportacion(alcance: UserNetworkScope): Promise<{ ok: true; contexto: ContextoDeImportacion } | Rechazo> {
  if (!alcance.isAdmin) return { ok: false, status: 403, message: "Solo administración puede importar ciudadanos." };
  if (alcance.isMaster) return { ok: true, contexto: { alcance, municipioPropio: null } };
  const [municipio] = alcance.adminMunicipalityId
    ? await getDatabaseClient()
        .select({ name: schema.municipalities.name, kind: schema.municipalities.kind })
        .from(schema.municipalities)
        .where(eq(schema.municipalities.id, alcance.adminMunicipalityId))
        .limit(1)
    : [];
  if (!municipio || municipio.kind !== "municipio") {
    return { ok: false, status: 403, message: "Tu cuenta de administración no tiene municipio. Pide al administrador maestro que te asigne uno." };
  }
  return { ok: true, contexto: { alcance, municipioPropio: municipio.name } };
}

export type OpcionesDeImportacion = {
  /** Para los renglones que no dicen su municipio ni su sección. El administrador municipal, siempre el suyo. */
  municipio?: string | null | undefined;
  /** «¿Quién los atiende?»: una persona de su gente. Sin dato, quien importa. */
  responsableId?: string | null | undefined;
};

type OpcionesResueltas = { municipioPorOmision: string | null; responsableId: string | null };

async function resolverOpciones(ctx: ContextoDeImportacion, o: OpcionesDeImportacion): Promise<{ ok: true; opciones: OpcionesResueltas } | Rechazo> {
  let municipioPorOmision = ctx.municipioPropio;
  if (!municipioPorOmision && o.municipio?.trim()) {
    const nombre = (await municipiosDelCatalogo([o.municipio])).get(o.municipio.trim()) ?? null;
    if (!nombre) return { ok: false, status: 400, message: municipioNoEncontrado(o.municipio) };
    municipioPorOmision = nombre;
  }

  const responsableId = o.responsableId?.trim() || null;
  if (responsableId) {
    // La misma regla que el alta: el maestro, a cualquiera activo; un administrador municipal, a su gente.
    const deSuGente = ctx.alcance.isMaster || ctx.alcance.teammateUserIds.includes(responsableId);
    const [persona] =
      esUuid(responsableId) && deSuGente
        ? await getDatabaseClient()
            .select({ status: schema.userProfiles.status })
            .from(schema.userProfiles)
            .where(eq(schema.userProfiles.id, responsableId))
            .limit(1)
        : [];
    if (persona?.status !== "active") return { ok: false, status: 400, message: "La persona que los atiende debe ser alguien activo de tu gente." };
  }
  return { ok: true, opciones: { municipioPorOmision, responsableId } };
}

type SeccionConocida = { id: string; num: number; municipio: string | null };

/** Las secciones que nombra un lote de renglones, en una sola consulta. */
async function seccionesDe(renglones: readonly RenglonDelArchivo[]): Promise<Map<number, SeccionConocida>> {
  const numeros = [...new Set(renglones.map((r) => seccionDelRenglon(r.datos.seccion)).filter((n): n is number => typeof n === "number"))];
  if (numeros.length === 0) return new Map();
  const s = schema.electoralSections;
  const filas = await getDatabaseClient()
    .select({ id: s.id, num: s.sectionNum, municipio: s.municipality })
    .from(s)
    .where(inArray(s.sectionNum, numeros));
  return new Map(filas.map((f) => [f.num, f]));
}

export type Ubicacion = "punto" | "seccion" | "domicilio";

type Preparado = {
  renglon: number;
  firstName: string;
  lastName: string;
  maternalLastName: string;
  displayName: string;
  telefono: string;
  correo: string | undefined;
  calle: string;
  numero: string | undefined;
  colonia: string | undefined;
  municipio: string;
  seccionId: string | null;
  seccionNum: number | null;
  lat: number | null;
  lng: number | null;
  nacimiento: { dia: number; mes: number; anio: number } | null;
  nota: string | undefined;
  ubicacion: Ubicacion;
};

type Falla = { ok: false; motivo: string; campo: CampoImportable };
const falla = (campo: CampoImportable, motivo: string): Falla => ({ ok: false, motivo, campo });

/** Nombre y teléfono: lo primero que se revisa, porque con el teléfono se buscan los repetidos. */
function nombreYTelefono(r: RenglonDelArchivo): { ok: true; nombre: ReturnType<typeof nombreDelRenglon>; telefono: string } | Falla {
  const nombre = nombreDelRenglon(r.datos);
  if (!nombre.displayName) return falla("nombre", "Falta el nombre.");
  // El mismo tope que el alta (`displayNameMaxLength`): si no, la vista previa diría «listo» y el guardado fallaría.
  if (nombre.displayName.replace(/\s+/g, " ").length > displayNameMaxLength) {
    return falla("nombre", `El nombre completo es muy largo: hasta ${displayNameMaxLength} letras.`);
  }
  if (!r.datos.telefono) return falla("telefono", "Falta el teléfono.");
  const telefono = telefonoDeDiezDigitos(r.datos.telefono);
  if (!telefono) return falla("telefono", "El teléfono debe tener 10 dígitos.");
  return { ok: true, nombre, telefono };
}

/** Todo lo demás de un renglón, con el territorio ya resuelto. */
async function prepararRenglon(
  r: RenglonDelArchivo,
  base: { nombre: ReturnType<typeof nombreDelRenglon>; telefono: string },
  ctx: ContextoDeImportacion,
  opciones: OpcionesResueltas,
  secciones: Map<number, SeccionConocida>,
  municipios: Map<string, string | null>
): Promise<{ ok: true; p: Preparado } | Falla> {
  const d = r.datos;
  if (!d.calle) return falla("calle", "Falta la calle del domicilio.");
  // Los topes del alta (`POST /api/crm/contacts`).
  if (d.numero && d.numero.length > 40) return falla("numero", "El número de la casa es muy largo: hasta 40 letras.");
  if (d.colonia && d.colonia.length > 150) return falla("colonia", "La colonia es muy larga: hasta 150 letras.");
  if (d.correo && !esCorreo(d.correo)) return falla("correo", "El correo no es válido.");
  const nacimiento = fechaDelRenglon(d.nacimiento);
  if (nacimiento === "invalida") return falla("nacimiento", "La fecha de nacimiento no es válida. Escríbela como día/mes/año.");

  const escrito = d.municipio?.trim() || null;
  const municipioEscrito = escrito ? municipios.get(escrito) ?? null : null;
  if (escrito && !municipioEscrito) return falla("municipio", municipioNoEncontrado(escrito));

  const num = seccionDelRenglon(d.seccion);
  if (num === "invalida") return falla("seccion", "La sección debe ser un número.");
  const porNumero = num !== null ? secciones.get(num) : undefined;
  if (num !== null && !porNumero) return falla("seccion", `La sección ${num} no existe.`);

  const punto = coordenadasDelRenglon(d);
  if (punto === "invalida") return falla("latitud", "La latitud y la longitud no son válidas.");
  const seccion: SeccionConocida | null = porNumero ?? null;

  // La sección decide el municipio, como en el alta.
  if (seccion?.municipio && municipioEscrito && seccion.municipio !== municipioEscrito) {
    return punto
      ? falla("municipio", `La ubicación está en ${seccion.municipio}, no en ${municipioEscrito}.`)
      : falla("seccion", `La sección ${seccion.num} es de ${seccion.municipio}, no de ${municipioEscrito}. Corrige el municipio o la sección.`);
  }
  const municipio = seccion?.municipio ?? municipioEscrito ?? opciones.municipioPorOmision;
  if (!municipio) return falla("municipio", "Falta el municipio: escríbelo en el renglón o elige uno arriba.");
  if (ctx.municipioPropio && municipio !== ctx.municipioPropio) {
    return falla("municipio", `Esta persona es de ${municipio} y tú administras ${ctx.municipioPropio}.`);
  }

  return {
    ok: true,
    p: {
      renglon: r.renglon,
      ...base.nombre,
      telefono: base.telefono,
      correo: d.correo,
      calle: d.calle,
      numero: d.numero,
      colonia: d.colonia,
      municipio,
      seccionId: seccion?.id ?? null,
      seccionNum: seccion?.num ?? null,
      lat: punto ? punto.lat : null,
      lng: punto ? punto.lng : null,
      nacimiento,
      nota: d.nota,
      ubicacion: punto ? "punto" : seccion ? "seccion" : "domicilio"
    }
  };
}

export type RenglonRevisado =
  | { renglon: number; estado: "listo"; ubicacion: Ubicacion; municipio: string; seccion: number | null }
  | { renglon: number; estado: "repetido"; motivo: string; contactoExistenteId?: string | undefined }
  | { renglon: number; estado: "error"; motivo: string; campo: CampoImportable };

export type Resumen = { renglones: number; listos: number; repetidos: number; errores: number };

const YA_REGISTRADO = "Ya está registrado en el CRM con ese teléfono.";

/**
 * La vista previa: qué pasaría con cada renglón, sin guardar nada. Lo que responde no trae nada de las fichas
 * que ya existen —ni su nombre ni su teléfono—, y su id solo si quien importa puede abrirla.
 */
export async function revisarImportacion(
  actor: ActorContext,
  ctx: ContextoDeImportacion,
  o: OpcionesDeImportacion,
  renglones: readonly RenglonDelArchivo[]
): Promise<{ ok: true; renglones: RenglonRevisado[]; resumen: Resumen } | Rechazo> {
  const resueltas = await resolverOpciones(ctx, o);
  if (!resueltas.ok) return resueltas;

  const enElArchivo = repetidosEnElArchivo(renglones);
  const bases = renglones.map((r) => nombreYTelefono(r));
  const enElPadron = await ciudadanosConLosTelefonos(bases.flatMap((b) => (b.ok ? [b.telefono] : [])));
  const secciones = await seccionesDe(renglones);
  const municipios = await municipiosDelCatalogo(renglones.flatMap((r) => (r.datos.municipio ? [r.datos.municipio] : [])));
  const visibles = new Map<string, boolean>();

  const revisados: RenglonRevisado[] = [];
  for (const [i, r] of renglones.entries()) {
    const base = bases[i]!;
    if (!base.ok) {
      revisados.push({ renglon: r.renglon, estado: "error", motivo: base.motivo, campo: base.campo });
      continue;
    }
    // Un repetido no se guarda: se dice antes que cualquier otro error, para no pedir que se corrija.
    const primero = enElArchivo.get(r.renglon);
    if (primero !== undefined) {
      revisados.push({ renglon: r.renglon, estado: "repetido", motivo: `El mismo teléfono está en el renglón ${primero}.` });
      continue;
    }
    const existente = enElPadron.get(base.telefono);
    if (existente) {
      if (!visibles.has(existente)) visibles.set(existente, await veCiudadano(ctx.alcance, existente));
      revisados.push({ renglon: r.renglon, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: visibles.get(existente) ? existente : undefined });
      continue;
    }
    const preparado = await prepararRenglon(r, base, ctx, resueltas.opciones, secciones, municipios);
    revisados.push(
      preparado.ok
        ? { renglon: r.renglon, estado: "listo", ubicacion: preparado.p.ubicacion, municipio: preparado.p.municipio, seccion: preparado.p.seccionNum }
        : { renglon: r.renglon, estado: "error", motivo: preparado.motivo, campo: preparado.campo }
    );
  }

  const resumen = resumir(revisados);
  await getDatabaseClient().insert(schema.auditLogs).values({
    actorUserId: actor.actorId,
    action: "contacts.import_review",
    entityType: "user_profile",
    entityId: actor.actorId,
    correlationId: actor.correlationId,
    beforeData: null,
    afterData: { ...resumen, municipio: resueltas.opciones.municipioPorOmision }
  });
  return { ok: true, renglones: revisados, resumen };
}

function resumir(renglones: readonly { estado: string }[]): Resumen {
  const cuenta = (e: string) => renglones.filter((r) => r.estado === e).length;
  return {
    renglones: renglones.length,
    listos: cuenta("listo") + cuenta("guardado"),
    repetidos: cuenta("repetido"),
    errores: cuenta("error")
  };
}

export type RenglonGuardado =
  | { renglon: number; estado: "guardado"; contactId: string }
  | { renglon: number; estado: "repetido"; motivo: string; contactoExistenteId?: string | undefined }
  | { renglon: number; estado: "error"; motivo: string; campo?: CampoImportable | undefined };

/**
 * Guarda una tanda (hasta `RENGLONES_POR_TANDA`). Todo se vuelve a revisar: la vista previa la hizo el
 * navegador y no se le cree. Cada renglón trae su clave (`clientRequestId`): reenviar la tanda tras un corte
 * devuelve los mismos ciudadanos en vez de crear otros.
 */
export async function guardarTanda(
  actor: ActorContext,
  ctx: ContextoDeImportacion,
  o: OpcionesDeImportacion & { importacionId: string },
  renglones: readonly (RenglonDelArchivo & { clientRequestId: string })[]
): Promise<{ ok: true; renglones: RenglonGuardado[]; resumen: Resumen } | Rechazo> {
  if (renglones.length > RENGLONES_POR_TANDA) return { ok: false, status: 400, message: `Se guardan hasta ${RENGLONES_POR_TANDA} renglones por envío.` };
  const resueltas = await resolverOpciones(ctx, o);
  if (!resueltas.ok) return resueltas;

  const db = getDatabaseClient();
  // Lo que ya se guardó con estas claves (un reenvío): se contesta igual, sin volver a revisar.
  const claves = renglones.map((r) => r.clientRequestId);
  const previas = new Map(
    (
      await db
        .select({ id: schema.contacts.id, clave: schema.contacts.clientRequestId, autor: schema.contacts.createdByUserId })
        .from(schema.contacts)
        .where(inArray(schema.contacts.clientRequestId, claves))
    ).map((f) => [f.clave, f])
  );

  const bases = renglones.map((r) => nombreYTelefono(r));
  const nuevos = bases.flatMap((b, i) => (b.ok && !previas.has(renglones[i]!.clientRequestId) ? [b.telefono] : []));
  const enElPadron = await ciudadanosConLosTelefonos(nuevos);
  const secciones = await seccionesDe(renglones);
  const municipios = await municipiosDelCatalogo(renglones.flatMap((r) => (r.datos.municipio ? [r.datos.municipio] : [])));
  const enElArchivo = repetidosEnElArchivo(renglones);

  const resultado: RenglonGuardado[] = [];
  for (const [i, r] of renglones.entries()) {
    const previa = previas.get(r.clientRequestId);
    if (previa) {
      resultado.push(
        previa.autor === actor.actorId
          ? { renglon: r.renglon, estado: "guardado", contactId: previa.id }
          : { renglon: r.renglon, estado: "error", motivo: "Esta solicitud ya se usó." }
      );
      continue;
    }
    const base = bases[i]!;
    if (!base.ok) {
      resultado.push({ renglon: r.renglon, estado: "error", motivo: base.motivo, campo: base.campo });
      continue;
    }
    const primero = enElArchivo.get(r.renglon);
    if (primero !== undefined) {
      resultado.push({ renglon: r.renglon, estado: "repetido", motivo: `El mismo teléfono está en el renglón ${primero}.` });
      continue;
    }
    const existente = enElPadron.get(base.telefono);
    if (existente) {
      const loVe = await veCiudadano(ctx.alcance, existente);
      resultado.push({ renglon: r.renglon, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: loVe ? existente : undefined });
      continue;
    }
    const preparado = await prepararRenglon(r, base, ctx, resueltas.opciones, secciones, municipios);
    if (!preparado.ok) {
      resultado.push({ renglon: r.renglon, estado: "error", motivo: preparado.motivo, campo: preparado.campo });
      continue;
    }
    const p = preparado.p;
    try {
      const alta = await registrarCiudadano(actor, {
        firstName: p.firstName || undefined,
        lastName: p.lastName || undefined,
        maternalLastName: p.maternalLastName || undefined,
        displayName: p.displayName,
        phone: p.telefono,
        email: p.correo,
        birthDay: p.nacimiento?.dia,
        birthMonth: p.nacimiento?.mes,
        birthYear: p.nacimiento?.anio,
        address: p.calle,
        addressNumber: p.numero,
        colony: p.colonia,
        municipality: p.municipio,
        sectionId: p.seccionId ?? undefined,
        exactLatitude: p.lat ?? undefined,
        exactLongitude: p.lng ?? undefined,
        initialNote: p.nota,
        origin: "importacion",
        actualContactUserId: resueltas.opciones.responsableId ?? undefined,
        clientRequestId: r.clientRequestId
      });
      if (alta.ok) {
        resultado.push({ renglon: r.renglon, estado: "guardado", contactId: alta.contactId });
      } else if (alta.code === "telefono_repetido") {
        // Otro renglón de esta misma tanda acaba de guardar ese teléfono, o alguien lo registró entre la
        // revisión y el guardado.
        resultado.push({ renglon: r.renglon, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: alta.contactoExistenteId });
      } else {
        resultado.push({ renglon: r.renglon, estado: "error", motivo: alta.message });
      }
    } catch (error) {
      registrarError("Importar ciudadanos: un renglón no se guardó", error);
      resultado.push({ renglon: r.renglon, estado: "error", motivo: "No se pudo guardar este renglón. Intenta de nuevo." });
    }
  }

  const resumen = resumir(resultado);
  await db.insert(schema.auditLogs).values({
    actorUserId: actor.actorId,
    action: "contacts.import",
    entityType: "contact_import",
    entityId: o.importacionId,
    correlationId: actor.correlationId,
    beforeData: null,
    afterData: {
      renglones: resumen.renglones,
      guardados: resumen.listos,
      repetidos: resumen.repetidos,
      errores: resumen.errores,
      municipio: resueltas.opciones.municipioPorOmision,
      responsable: resueltas.opciones.responsableId
    }
  });
  return { ok: true, renglones: resultado, resumen };
}

