import { and, eq, inArray } from "drizzle-orm";

import { displayNameMaxLength } from "@tonala/modules/contacts/domain";
import { ROLES_DEL_EQUIPO_BAM } from "@tonala/ui";
import type { ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import { registrarCiudadano } from "@/lib/alta-ciudadano";
import { veCiudadano } from "@/lib/contact-visibility";
import { getDatabaseClient } from "@/lib/db-client";
import { esUuid } from "@/lib/ids";
import {
  RENGLONES_POR_TANDA,
  esCorreo,
  fechaDelRenglon,
  nombreDelRenglon,
  repetidosEnElArchivo,
  telefonoDeDiezDigitos,
  type CampoImportable,
  type RenglonDelArchivo
} from "@/lib/importar-ciudadanos";
import type { UserNetworkScope } from "@/lib/network-hierarchy";
import { registrarError } from "@/lib/registro";
import { ciudadanosConLosTelefonos } from "@/lib/telefono-repetido";

/**
 * Importar contactos desde un Excel (`/crm/importar`). La pantalla lee el archivo y manda los renglones; aquí
 * se revisan (sin guardar nada) y se guardan en tandas.
 *
 * - **Quién:** solo administración (decisión del dueño, 2026-11-21). Con una sola sede (Fase 4 del plan de
 *   limpieza, diciembre de 2026) nadie elige municipio ni sede: lo importado lo ve toda administración.
 * - **Cada renglón** trae nombre y teléfono (diez dígitos) o correo; con uno basta. La calle, el número, la
 *   ciudad, la fecha de nacimiento y la nota son opcionales. Se guarda con el alta de siempre
 *   (`registrarCiudadano`): mismo cifrado, misma huella de teléfono, misma auditoría por persona.
 * - **Repetidos:** el teléfono que ya está en el padrón, o el teléfono o el correo que salen dos veces en el
 *   archivo, no se guardan. Solo se dice de quién es la ficha si quien importa puede abrirla, como en el alta.
 *   El correo no tiene huella en la base: contra el padrón solo se compara el teléfono.
 * - **Auditoría:** cada revisión y cada tanda guardada, solo con números (nunca nombres ni teléfonos).
 */

export type ContextoDeImportacion = { alcance: UserNetworkScope };

export type Rechazo = { ok: false; status: number; message: string };

/** ¿Quién importa? Un `Rechazo` para quien no es administración. */
export async function contextoDeImportacion(alcance: UserNetworkScope): Promise<{ ok: true; contexto: ContextoDeImportacion } | Rechazo> {
  if (!alcance.isAdmin) return { ok: false, status: 403, message: "Solo administración puede importar contactos." };
  return { ok: true, contexto: { alcance } };
}

export type OpcionesDeImportacion = {
  /** «¿Quién los atiende?»: una persona activa de BAM. Sin dato, quien importa. */
  responsableId?: string | null | undefined;
};

type OpcionesResueltas = { responsableId: string | null };

async function resolverOpciones(o: OpcionesDeImportacion): Promise<{ ok: true; opciones: OpcionesResueltas } | Rechazo> {
  const responsableId = o.responsableId?.trim() || null;
  if (responsableId) {
    // Quien atiende es alguien activo de BAM con un rol vigente, nunca un cliente: así lo ofrece la pantalla.
    const [persona] = esUuid(responsableId)
      ? await getDatabaseClient()
          .select({ id: schema.userProfiles.id })
          .from(schema.userProfiles)
          .innerJoin(schema.roles, eq(schema.roles.id, schema.userProfiles.roleId))
          .where(and(eq(schema.userProfiles.id, responsableId), eq(schema.userProfiles.status, "active"), inArray(schema.roles.key, [...ROLES_DEL_EQUIPO_BAM])))
          .limit(1)
      : [];
    if (!persona) return { ok: false, status: 400, message: "La persona que los atiende debe ser alguien activo del equipo de BAM." };
  }
  return { ok: true, opciones: { responsableId } };
}

type Preparado = {
  renglon: number;
  firstName: string;
  lastName: string;
  maternalLastName: string;
  displayName: string;
  telefono: string | null;
  correo: string | null;
  calle: string | undefined;
  numero: string | undefined;
  ciudad: string | null;
  nacimiento: { dia: number; mes: number; anio: number } | null;
  nota: string | undefined;
};

type Falla = { ok: false; motivo: string; campo: CampoImportable };
const falla = (campo: CampoImportable, motivo: string): Falla => ({ ok: false, motivo, campo });

type Base = { ok: true; nombre: ReturnType<typeof nombreDelRenglon>; telefono: string | null; correo: string | null };

/** Nombre y cómo localizarle (teléfono o correo): lo primero que se revisa, porque con eso se buscan los repetidos. */
function nombreYContacto(r: RenglonDelArchivo): Base | Falla {
  const nombre = nombreDelRenglon(r.datos);
  if (!nombre.displayName) return falla("nombre", "Falta el nombre.");
  // El mismo tope que el alta (`displayNameMaxLength`): si no, la vista previa diría «listo» y el guardado fallaría.
  if (nombre.displayName.replace(/\s+/g, " ").length > displayNameMaxLength) {
    return falla("nombre", `El nombre completo es muy largo: hasta ${displayNameMaxLength} letras.`);
  }
  if (!r.datos.telefono && !r.datos.correo) return falla("telefono", "Falta el teléfono o el correo: con uno basta.");
  const telefono = r.datos.telefono ? telefonoDeDiezDigitos(r.datos.telefono) : null;
  if (r.datos.telefono && !telefono) return falla("telefono", "El teléfono debe tener 10 dígitos.");
  const correo = r.datos.correo?.trim() || null;
  if (correo && !esCorreo(correo)) return falla("correo", "El correo no es válido.");
  return { ok: true, nombre, telefono, correo };
}

/** Todo lo demás de un renglón: todo opcional, con los topes del alta (`POST /api/crm/contacts`). */
function prepararRenglon(r: RenglonDelArchivo, base: Base): { ok: true; p: Preparado } | Falla {
  const d = r.datos;
  if (d.numero && d.numero.length > 40) return falla("numero", "El número de la casa es muy largo: hasta 40 letras.");
  if (d.municipio && d.municipio.length > 100) return falla("municipio", "La ciudad es muy larga: hasta 100 letras.");
  const nacimiento = fechaDelRenglon(d.nacimiento);
  if (nacimiento === "invalida") return falla("nacimiento", "La fecha de nacimiento no es válida. Escríbela como día/mes/año.");
  return {
    ok: true,
    p: {
      renglon: r.renglon,
      ...base.nombre,
      telefono: base.telefono,
      correo: base.correo,
      calle: d.calle,
      numero: d.numero,
      ciudad: d.municipio?.trim() || null,
      nacimiento,
      nota: d.nota
    }
  };
}

export type RenglonRevisado =
  | { renglon: number; estado: "listo"; ciudad: string | null }
  | { renglon: number; estado: "repetido"; motivo: string; contactoExistenteId?: string | undefined }
  | { renglon: number; estado: "error"; motivo: string; campo: CampoImportable };

export type Resumen = { renglones: number; listos: number; repetidos: number; errores: number };

const YA_REGISTRADO = "Ya está registrado en el CRM con ese teléfono.";
const EN_EL_ARCHIVO = (primero: number) => `El mismo teléfono o correo está en el renglón ${primero}.`;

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
  const resueltas = await resolverOpciones(o);
  if (!resueltas.ok) return resueltas;

  const enElArchivo = repetidosEnElArchivo(renglones);
  const bases = renglones.map((r) => nombreYContacto(r));
  const enElPadron = await ciudadanosConLosTelefonos(bases.flatMap((b) => (b.ok && b.telefono ? [b.telefono] : [])));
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
      revisados.push({ renglon: r.renglon, estado: "repetido", motivo: EN_EL_ARCHIVO(primero) });
      continue;
    }
    const existente = base.telefono ? enElPadron.get(base.telefono) : undefined;
    if (existente) {
      if (!visibles.has(existente)) visibles.set(existente, await veCiudadano(ctx.alcance, existente));
      revisados.push({ renglon: r.renglon, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: visibles.get(existente) ? existente : undefined });
      continue;
    }
    const preparado = prepararRenglon(r, base);
    revisados.push(
      preparado.ok
        ? { renglon: r.renglon, estado: "listo", ciudad: preparado.p.ciudad }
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
    afterData: { ...resumen }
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
  const resueltas = await resolverOpciones(o);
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

  const bases = renglones.map((r) => nombreYContacto(r));
  const nuevos = bases.flatMap((b, i) => (b.ok && b.telefono && !previas.has(renglones[i]!.clientRequestId) ? [b.telefono] : []));
  const enElPadron = await ciudadanosConLosTelefonos(nuevos);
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
      resultado.push({ renglon: r.renglon, estado: "repetido", motivo: EN_EL_ARCHIVO(primero) });
      continue;
    }
    const existente = base.telefono ? enElPadron.get(base.telefono) : undefined;
    if (existente) {
      const loVe = await veCiudadano(ctx.alcance, existente);
      resultado.push({ renglon: r.renglon, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: loVe ? existente : undefined });
      continue;
    }
    const preparado = prepararRenglon(r, base);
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
        phone: p.telefono ?? undefined,
        email: p.correo ?? undefined,
        birthDay: p.nacimiento?.dia,
        birthMonth: p.nacimiento?.mes,
        birthYear: p.nacimiento?.anio,
        address: p.calle,
        addressNumber: p.numero,
        municipality: p.ciudad ?? undefined,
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
      responsable: resueltas.opciones.responsableId
    }
  });
  return { ok: true, renglones: resultado, resumen };
}

