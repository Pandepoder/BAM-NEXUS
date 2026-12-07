import "dotenv/config";

import crypto from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import { registrarCiudadano } from "@/lib/alta-ciudadano";
import { motivoSiAdjuntosAjenos, puedeVerArchivo, urlDeArchivo } from "@/lib/archivos";
import { getDatabaseClient } from "@/lib/db-client";
import { permissionsForRole } from "@/lib/permissions";

import { crearBaseDesechable } from "./base-desechable";

/**
 * Etapa 3 contra una base real (y desechable):
 *   - las altas de campo se crean una sola vez aunque lleguen dos veces (R16);
 *   - el registro público valida el municipio y la sección (C18, D1) y va en una transacción;
 *   - cada archivo subido lo ve solo quien puede ver el registro que lo usa (A12).
 */

const id = () => crypto.randomUUID();
const u: { L: string; M: string; O: string; P: string; A: string } = { L: id(), M: id(), O: id(), P: id(), A: id() };
const equipo = id();
const seccion = { tonala: id(), zapopan: id() };
const colonia = { catalogo: id(), tonala: id() };
const SLUG = `zz-lider-${Date.now()}`;

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
const db = () => getDatabaseClient();

function actor(userId: string, rol: string): ActorContext {
  return createAuthenticatedActor({
    actorId: userId,
    roles: [rol],
    permissions: permissionsForRole(rol),
    correlationId: id(),
    authenticationMethod: "password",
    requestStartedAt: new Date()
  });
}

// El alta interna es de PM y administración (Fase 1 del plan de limpieza). L (especialista) lidera a M;
// O es un especialista ajeno: los dos sirven para ver quién ve cada archivo.
const pm = () => actor(u.P, "pm");
const admin = () => actor(u.A, "admin");

async function contactosConClave(clave: string) {
  return db().select({ id: schema.contacts.id }).from(schema.contacts).where(eq(schema.contacts.clientRequestId, clave));
}

beforeAll(async () => {
  base = await crearBaseDesechable("altas_campo");
  const roles = Object.fromEntries((await db().select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  const persona = (userId: string, rol: string, nombre: string, slug: string | null = null) => ({
    id: userId, email: `${nombre}@prueba.local`, displayName: nombre, roleId: roles[rol]!, status: "active", personalSlug: slug
  });
  await db().insert(schema.userProfiles).values([
    persona(u.L, "especialista", "zz-lider", SLUG),
    persona(u.M, "especialista", "zz-integrante"),
    persona(u.O, "especialista", "zz-ajeno"),
    persona(u.P, "pm", "zz-pm")
  ]);
  // Administración que lo ve todo: el maestro que deja la semilla en una base nueva (etapa 6). Un
  // administrador activo sin municipio ya no se puede crear.
  const [maestro] = await db().select({ id: schema.userProfiles.id }).from(schema.userProfiles).where(eq(schema.userProfiles.isMasterAdmin, true));
  if (!maestro) throw new Error("La semilla debía dejar un administrador maestro en la base desechable");
  u.A = maestro.id;
  await db().insert(schema.teams).values({ id: equipo, name: "zz-equipo", leaderId: u.L });
  await db().insert(schema.teamMembers).values({ teamId: equipo, userId: u.M });
  await db().insert(schema.electoralSections).values([
    { id: seccion.tonala, sectionNum: 990001, municipality: "Tonalá" },
    { id: seccion.zapopan, sectionNum: 990002, municipality: "Zapopan" }
  ]);
  // Una colonia del catálogo de Tonalá, con acento y mayúsculas: el alta la escribe como sea.
  await db().insert(schema.catalogVersions).values({ id: colonia.catalogo, catalogType: "colonies", sourceName: "zz-prueba", sourceVersion: "v1" });
  await db().insert(schema.colonies).values({ id: colonia.tonala, catalogVersionId: colonia.catalogo, name: "ZZ-Colonia Práctica", municipality: "Tonalá", status: "active" });
}, 180_000);

afterAll(async () => {
  await base?.borrar();
});

describe("alta interna de ciudadano (POST /api/crm/contacts)", () => {
  it("la misma clave dos veces es un solo ciudadano, con su nota y su encuesta una vez", async () => {
    const clave = id();
    const entrada = {
      firstName: "zz-Ana", lastName: "Idempotente", phone: "3312345001", clientRequestId: clave,
      initialNote: "Primera plática", survey: { colonyPriorityNeed: "Seguridad" }, municipality: "Tonalá", sectionNum: 990001
    };
    const primero = await registrarCiudadano(pm(), entrada);
    const segundo = await registrarCiudadano(pm(), entrada);
    expect(primero).toMatchObject({ ok: true, repetido: false });
    expect(segundo).toMatchObject({ ok: true, repetido: true });
    if (!primero.ok || !segundo.ok) return;
    expect(segundo.contactId).toBe(primero.contactId);
    expect(await contactosConClave(clave)).toHaveLength(1);

    const [ficha] = await db().select().from(schema.contacts).where(eq(schema.contacts.id, primero.contactId));
    expect(ficha).toMatchObject({ sectionId: seccion.tonala, municipality: "Tonalá", origin: "toca_toca", panMilitancy: "no_registrada", actualContactUserId: u.P });
    const notas = await db().select().from(schema.contactNotes).where(eq(schema.contactNotes.contactId, primero.contactId));
    expect(notas.map((n) => n.noteText)).toEqual(["Primera plática"]);
    expect(await db().select().from(schema.socialSurveys).where(eq(schema.socialSurveys.contactId, primero.contactId))).toHaveLength(1);
  });

  it("cinco envíos simultáneos con la misma clave crean uno", async () => {
    const clave = id();
    const r = await Promise.all(Array.from({ length: 5 }, () => registrarCiudadano(pm(), { firstName: "zz-Simultaneo", municipality: "Tonalá", clientRequestId: clave })));
    const ids = new Set(r.map((x) => (x.ok ? x.contactId : "fallo")));
    expect(ids.size).toBe(1);
    expect(ids.has("fallo")).toBe(false);
    expect(await contactosConClave(clave)).toHaveLength(1);
  });

  it("la clave de otra persona no entrega su ciudadano", async () => {
    const clave = id();
    await registrarCiudadano(pm(), { firstName: "zz-Clave", municipality: "Tonalá", clientRequestId: clave });
    expect(await registrarCiudadano(admin(), { firstName: "zz-Clave", municipality: "Tonalá", clientRequestId: clave })).toMatchObject({ ok: false, status: 409 });
  });

  it("rechaza, diciendo el campo, una sección de otro municipio, una que no existe y un 31 de febrero; y no crea nada", async () => {
    const antes = await db().select({ n: sql<number>`count(*)::int` }).from(schema.contacts);
    expect(await registrarCiudadano(pm(), { firstName: "zz-X", municipality: "Tonalá", sectionNum: 990002 })).toMatchObject({ ok: false, status: 400, campo: "sectionNum" });
    expect(await registrarCiudadano(pm(), { firstName: "zz-X", sectionNum: 999999 })).toMatchObject({ ok: false, status: 400, campo: "sectionNum" });
    expect(await registrarCiudadano(pm(), { firstName: "zz-X", birthDay: 31, birthMonth: 2 })).toMatchObject({ ok: false, status: 400, campo: "birthDay" });
    const despues = await db().select({ n: sql<number>`count(*)::int` }).from(schema.contacts);
    expect(despues[0]!.n).toBe(antes[0]!.n);
  });

  it("sin nombre sigue siendo el error de dominio de siempre (422), ahora con el campo", async () => {
    expect(await registrarCiudadano(pm(), { phone: "3300000000" })).toMatchObject({ ok: false, status: 422, code: "contact_display_name_required", campo: "firstName" });
  });

  it("la sección sola decide el municipio", async () => {
    const r = await registrarCiudadano(pm(), { firstName: "zz-Seccion", sectionNum: 990002 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [ficha] = await db().select({ m: schema.contacts.municipality }).from(schema.contacts).where(eq(schema.contacts.id, r.contactId));
    expect(ficha?.m).toBe("Zapopan");
  });
});

describe("quién ve cada archivo subido (/api/uploads)", () => {
  const nombre = (etiqueta: string) => `${Date.now()}-${id()}-${etiqueta}.jpg`;
  const f = { incidencia: nombre("inc"), deOtro: nombre("otro"), escucha: nombre("esc"), barda: nombre("barda"), perfil: nombre("perfil"), video: nombre("video") };

  beforeAll(async () => {
    const subido = (fileName: string, por: string, mediaType = "image") => ({ fileName, uploadedByUserId: por, mediaType, sizeBytes: 10 });
    await db().insert(schema.uploadedFiles).values([
      subido(f.incidencia, u.M), subido(f.deOtro, u.O), subido(f.escucha, u.M), subido(f.barda, u.M), subido(f.perfil, u.O), subido(f.video, u.M, "video")
    ]);
  });

  it("antes de que exista el registro, solo lo ve quien lo subió", async () => {
    expect(await puedeVerArchivo(f.incidencia, u.M)).toBe(true);
    expect(await puedeVerArchivo(f.incidencia, u.L)).toBe(false);
    expect(await puedeVerArchivo(f.incidencia, u.O)).toBe(false);
  });

  it("en una incidencia o actividad, lo ve su cadena de mando y administración; nadie más", async () => {
    await db().insert(schema.eventReports).values({
      title: "zz-inc", description: "zz", latitude: 20.6, longitude: -103.2, category: "servicios", createdByUserId: u.M,
      mediaUrls: [{ url: urlDeArchivo(f.incidencia), type: "image", name: "x.jpg" }]
    });
    expect(await puedeVerArchivo(f.incidencia, u.L)).toBe(true);
    expect(await puedeVerArchivo(f.incidencia, u.A)).toBe(true);
    expect(await puedeVerArchivo(f.incidencia, u.O)).toBe(false);
  });

  it("en escucha social y en la barda de un ciudadano, la misma regla que esas pantallas", async () => {
    await db().insert(schema.socialListening).values({ categories: ["propuesta"], title: "zz-esc", description: "zz", photoUrls: [urlDeArchivo(f.escucha)], createdByUserId: u.M });
    await db().insert(schema.contacts).values({ id: id(), displayName: "zz-barda", status: "active", createdByUserId: u.M, createdAt: new Date(), version: 1, bardaPhotoUrl: urlDeArchivo(f.barda) });
    expect(await puedeVerArchivo(f.escucha, u.L)).toBe(true);
    expect(await puedeVerArchivo(f.escucha, u.O)).toBe(false);
    expect(await puedeVerArchivo(f.barda, u.L)).toBe(true);
    expect(await puedeVerArchivo(f.barda, u.O)).toBe(false);
  });

  it("una foto de perfil la ve cualquier sesión; un nombre que no existe, nadie", async () => {
    await db().update(schema.userProfiles).set({ photoUrl: urlDeArchivo(f.perfil) }).where(eq(schema.userProfiles.id, u.O));
    expect(await puedeVerArchivo(f.perfil, u.M)).toBe(true);
    expect(await puedeVerArchivo(`${Date.now()}-no-existe.jpg`, u.A)).toBe(false);
    expect(await puedeVerArchivo("../.env", u.A)).toBe(false);
  });

  it("al guardar, no se puede adjuntar como propia la foto de otra persona", async () => {
    expect(await motivoSiAdjuntosAjenos(u.M, [urlDeArchivo(f.deOtro)])).toMatch(/no lo subiste tú/);
    expect(await motivoSiAdjuntosAjenos(u.M, ["https://ejemplo.com/x.jpg"])).toMatch(/subidos desde la aplicación/);
    expect(await motivoSiAdjuntosAjenos(u.M, [urlDeArchivo(f.video)], [], { soloImagenes: true })).toMatch(/solo se puede adjuntar una foto/);
    expect(await motivoSiAdjuntosAjenos(u.M, [urlDeArchivo(f.incidencia)])).toBeNull();
    // Al editar, lo que el registro ya tenía se conserva aunque lo haya subido otra persona.
    expect(await motivoSiAdjuntosAjenos(u.L, [urlDeArchivo(f.incidencia)], [urlDeArchivo(f.incidencia)])).toBeNull();
    // Y la barda de un alta interna pasa por la misma regla.
    expect(await registrarCiudadano(pm(), { firstName: "zz-Barda", municipality: "Tonalá", bardaPhotoUrl: urlDeArchivo(f.deOtro) })).toMatchObject({ ok: false, campo: "bardaPhotoUrl" });
  });
});
