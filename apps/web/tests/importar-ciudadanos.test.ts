import "dotenv/config";

import crypto from "node:crypto";

import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ActorContext } from "@tonala/shared/auth";
import { huellaDeTelefono, schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * Importar contactos desde Excel (`/crm/importar`, decisión del dueño del 2026-11-21; reglas de la Fase 4 del plan de
 * limpieza, diciembre de 2026) contra una base desechable:
 * - solo administración importa (la matriz); con una sola sede nadie elige municipio y toda administración lo ve;
 * - cada renglón trae nombre y teléfono o correo; la calle, el número, la ciudad, el nacimiento y la nota son
 *   opcionales (un Excel sin columna de calle ya no es un error);
 * - la vista previa dice qué pasaría con cada renglón y no guarda nada;
 * - los repetidos (en el padrón o en el archivo) y los errores no se guardan; reenviar no duplica;
 * - la respuesta no trae nada de las fichas que ya existen (privacidad).
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const id = (): string => crypto.randomUUID();

const existente = id();
const cliente = id();

type Fila = { renglon: number; datos: Record<string, string> };
const fila = (renglon: number, datos: Record<string, string>): Fila => ({ renglon, datos });
const persona = (renglon: number, nombre: string, telefono: string | null, extra: Record<string, string> = {}) =>
  fila(renglon, { nombre: `zz ${nombre}`, apellidoPaterno: "Importado", ...(telefono ? { telefono } : {}), calle: `Calle de ${nombre}`, ...extra });

async function llamar(p: Persona | null, ruta: "revision" | "guardar", cuerpo: unknown) {
  sesion.actor = p ? x.actor(p) : null;
  const modulo =
    ruta === "revision"
      ? await import("../app/api/crm/contacts/importar/revision/route")
      : await import("../app/api/crm/contacts/importar/route");
  const url = `http://localhost/api/crm/contacts/importar${ruta === "guardar" ? "" : `/${ruta}`}`;
  const r = await modulo.POST(new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }));
  const texto = await r.text();
  // `JSON.parse` ya devuelve `any`: cada prueba mira la forma que espera.
  const respuesta: any = JSON.parse(texto);
  return { estado: r.status, texto, cuerpo: respuesta };
}

const revisar = (p: Persona | null, renglones: Fila[], responsableId: string | null = null) => llamar(p, "revision", { responsableId, renglones });

const guardar = (p: Persona | null, renglones: Array<Fila & { clientRequestId?: string }>, opciones: { responsableId?: string | null; importacionId?: string } = {}) =>
  llamar(p, "guardar", {
    importacionId: opciones.importacionId ?? id(),
    responsableId: opciones.responsableId ?? null,
    renglones: renglones.map((r) => ({ clientRequestId: id(), ...r }))
  });

const porRenglon = (cuerpo: { renglones: Array<{ renglon: number }> }) => new Map(cuerpo.renglones.map((r) => [r.renglon, r as any]));
const cuantosCiudadanos = async () => Number((await (await db()).execute(sql`SELECT count(*)::int AS n FROM contacts`)).rows[0]?.n);
const alcanceDe = async (p: Persona) => (await import("@/lib/network-hierarchy")).resolveUserNetworkScope(x.u[p]);
const ve = async (p: Persona, contactId: string) => (await import("@/lib/contact-visibility")).veCiudadano(await alcanceDe(p), contactId);

const YA_REGISTRADO = "Ya está registrado en el CRM con ese teléfono.";

beforeAll(async () => {
  base = await crearBaseDesechable("importar");
  const d = await db();
  x = await crearEstructuraDePrueba(d);
  const [rolCliente] = await d.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, "cliente"));
  await d.insert(schema.userProfiles).values({ id: cliente, email: `zz-cliente-${cliente.slice(0, 6)}@prueba.local`, displayName: "zz Cliente", roleId: rolCliente!.id, status: "active" });
  // Un contacto que ya está en el padrón, de la brigada de L1.
  await d.insert(schema.contacts).values({
    id: existente,
    displayName: "zz Existente Privado",
    status: "active",
    createdByUserId: x.u.M1,
    phone: "3311112222",
    phoneHash: huellaDeTelefono("3311112222"),
    municipality: "Tonalá",
    createdAt: new Date()
  });
}, 180_000);

afterAll(async () => {
  await base?.borrar();
});

describe("quién puede importar (la matriz)", () => {
  const una = [persona(2, "Matriz", "3300009999")];

  it("sin sesión, 401; especialistas (lideren o no), 403 en las dos rutas; y no se guarda nada", async () => {
    const antes = await cuantosCiudadanos();
    for (const p of [null, "D", "DZ", "L1", "L3", "K1", "M1", "M5"] as const) {
      const esperado = p === null ? 401 : 403;
      const revision = await revisar(p, una);
      expect(revision.estado, `revisar · ${p}`).toBe(esperado);
      if (p) expect(revision.cuerpo.message, p).toBe("Solo administración puede importar contactos.");
      expect((await guardar(p, una)).estado, `guardar · ${p}`).toBe(esperado);
    }
    expect(await cuantosCiudadanos()).toBe(antes);
  });

  it("administración sí: el maestro y cualquier otra cuenta de administración, sin elegir sede", async () => {
    for (const p of ["MA", "AT", "AZ"] as const) {
      const r = await revisar(p, una);
      expect(r.estado, p).toBe(200);
      expect(r.cuerpo.renglones[0], p).toEqual({ renglon: 2, estado: "listo", ciudad: null });
    }
  });

  it("un cuerpo que no es JSON o que no tiene la forma, 400", async () => {
    sesion.actor = x.actor("MA");
    const { POST } = await import("../app/api/crm/contacts/importar/revision/route");
    const r = await POST(new Request("http://localhost/api/crm/contacts/importar/revision", { method: "POST", body: "{no es json" }));
    expect(r.status).toBe(400);
    expect((await revisar("MA", [])).estado).toBe(400);
    expect((await guardar("MA", [{ renglon: 2, datos: {}, clientRequestId: "no-es-uuid" }])).estado).toBe(400);
  });
});

describe("la vista previa", () => {
  it("dice qué pasaría con cada renglón, sin guardar nada", async () => {
    const antes = await cuantosCiudadanos();
    const r = await revisar("MA", [
      persona(2, "Ana", "3300000002"),
      persona(3, "Beto", "3300000003", { municipio: "Guadalajara" }),
      // Sin teléfono ni calle: con el correo basta.
      fila(4, { nombre: "zz Carla", correo: "carla@ejemplo.mx" }),
      persona(5, "Dora", "33 0000 0002"),
      persona(6, "Eva", null),
      fila(7, { nombre: "zz Fede", correo: "CARLA@ejemplo.mx" }),
      persona(8, "Gil", "+52 33 1111 2222"),
      // Sin calle: ya no es un error.
      fila(10, { nombre: "zz Ivan", telefono: "3300000010" }),
      persona(11, "Juan", "330000011"),
      persona(15, "Nora", "3300000015", { correo: "no-es-correo" }),
      persona(16, "Oto", "3300000016", { nacimiento: "31/02/1990" })
    ]);
    expect(r.estado).toBe(200);
    const f = porRenglon(r.cuerpo);
    expect(f.get(2)).toEqual({ renglon: 2, estado: "listo", ciudad: null });
    expect(f.get(3)).toEqual({ renglon: 3, estado: "listo", ciudad: "Guadalajara" });
    expect(f.get(4)).toEqual({ renglon: 4, estado: "listo", ciudad: null });
    expect(f.get(5)).toMatchObject({ estado: "repetido", motivo: "El mismo teléfono o correo está en el renglón 2." });
    expect(f.get(6)).toMatchObject({ estado: "error", campo: "telefono", motivo: "Falta el teléfono o el correo: con uno basta." });
    // El correo se compara sin mayúsculas, solo dentro del archivo.
    expect(f.get(7)).toMatchObject({ estado: "repetido", motivo: "El mismo teléfono o correo está en el renglón 4." });
    // «+52 33 1111 2222» es el mismo teléfono que la ficha guardó como 3311112222.
    expect(f.get(8)).toMatchObject({ estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: existente });
    expect(f.get(10)).toEqual({ renglon: 10, estado: "listo", ciudad: null });
    expect(f.get(11)).toMatchObject({ estado: "error", campo: "telefono", motivo: "El teléfono debe tener 10 dígitos." });
    expect(f.get(15)).toMatchObject({ estado: "error", campo: "correo" });
    expect(f.get(16)).toMatchObject({ estado: "error", campo: "nacimiento" });
    expect(r.cuerpo.resumen).toEqual({ renglones: 11, listos: 4, repetidos: 3, errores: 4 });
    expect(await cuantosCiudadanos()).toBe(antes);
  });

  it("los topes del alta", async () => {
    const r = await revisar("MA", [
      persona(2, "X".repeat(130), "3300000070"),
      persona(3, "Numero Largo", "3300000071", { numero: "1".repeat(41) }),
      persona(4, "Ciudad Larga", "3300000072", { municipio: "C".repeat(101) })
    ]);
    const f = porRenglon(r.cuerpo);
    expect(f.get(2)).toMatchObject({ estado: "error", campo: "nombre", motivo: expect.stringContaining("hasta 120") });
    expect(f.get(3)).toMatchObject({ estado: "error", campo: "numero" });
    expect(f.get(4)).toMatchObject({ estado: "error", campo: "municipio", motivo: expect.stringContaining("hasta 100") });
  });

  it("encuentra también los teléfonos de fichas antiguas que aún no tienen huella", async () => {
    const vieja = id();
    // Como quedaron antes de la 0019: el teléfono en claro y sin huella.
    await (await db()).execute(
      sql`INSERT INTO contacts (id, display_name, status, created_by_user_id, created_at, phone)
          VALUES (${vieja}, 'zz Ficha Vieja', 'active', ${x.u.M1}, now(), '+52 (33) 2222-3333')`
    );
    const r = await revisar("MA", [persona(2, "Nueva", "33 2222 3333")]);
    expect(r.cuerpo.renglones[0]).toMatchObject({ estado: "repetido", contactoExistenteId: vieja });
    await (await db()).execute(sql`UPDATE contacts SET status = 'inactive' WHERE id = ${vieja}`);
  });

  it("una sede o un municipio en el cuerpo se ignoran: ya no se elige", async () => {
    const r = await llamar("AT", "revision", { municipio: "Zapopan", responsableId: null, renglones: [persona(2, "Sede", "3300000030")] });
    expect(r.estado).toBe(200);
    expect(r.cuerpo.renglones[0]).toEqual({ renglon: 2, estado: "listo", ciudad: null });
  });

  it("queda en la auditoría solo con números", async () => {
    const filas = await (await db())
      .select({ despues: schema.auditLogs.afterData })
      .from(schema.auditLogs)
      .where(and(eq(schema.auditLogs.action, "contacts.import_review"), eq(schema.auditLogs.actorUserId, x.u.MA)));
    expect(filas.length).toBeGreaterThan(0);
    expect(filas.map((f) => f.despues)).toContainEqual({ renglones: 11, listos: 4, repetidos: 3, errores: 4 });
    const todo = JSON.stringify(filas);
    for (const prohibido of ["zz Ana", "3300000002", "Calle de", "3311112222", "carla@"]) expect(todo).not.toContain(prohibido);
  });
});

describe("privacidad: la respuesta no trae lo que no debe", () => {
  it("nada de la ficha que ya existe ni de lo que mandó el navegador; solo su id, que toda administración puede abrir", async () => {
    const renglon = [persona(2, "Copia", "3311112222")];
    for (const p of ["AT", "AZ"] as const) {
      const r = await revisar(p, renglon);
      expect(r.cuerpo.renglones[0], p).toEqual({ renglon: 2, estado: "repetido", motivo: YA_REGISTRADO, contactoExistenteId: existente });
      expect(r.texto).not.toContain("zz Existente Privado");
      // La respuesta no repite ni lo que mandó el navegador: nombres, teléfonos y calles se quedan allá.
      expect(r.texto).not.toContain("3311112222");
      expect(r.texto).not.toContain("zz Copia");
    }
  });
});

describe("guardar", () => {
  const importacionId = id();
  const listos = [
    { ...persona(2, "Ana", "3300000002", { nacimiento: "1990-03-15", nota: "Le interesa el deporte" }), clientRequestId: id() },
    { ...persona(3, "Beto", "33 0000 0003", { numero: "12", municipio: "Guadalajara" }), clientRequestId: id() },
    { ...persona(4, "Carla", "+52 33 0000 0004"), clientRequestId: id() },
    { ...fila(14, { nombre: "zz Mar", correo: "mar@ejemplo.mx" }), clientRequestId: id() }
  ];
  const ids: Record<number, string> = {};

  it("guarda con el alta de siempre: el teléfono en diez dígitos, cifrado y con su huella; sin teléfono, con el correo", async () => {
    const antes = await cuantosCiudadanos();
    const r = await guardar("MA", listos, { importacionId });
    expect(r.estado).toBe(200);
    expect(r.cuerpo.resumen).toEqual({ renglones: 4, listos: 4, repetidos: 0, errores: 0 });
    for (const g of r.cuerpo.renglones) {
      expect(g.estado, String(g.renglon)).toBe("guardado");
      ids[g.renglon] = g.contactId;
    }
    expect(await cuantosCiudadanos()).toBe(antes + 4);

    const c = schema.contacts;
    const filas = await (await db())
      .select({ id: c.id, nombre: c.displayName, telefono: c.phone, huella: c.phoneHash, correo: c.email, origen: c.origin, calle: c.address, numero: c.addressNumber, ciudad: c.municipality, nacimiento: c.birthDate })
      .from(c)
      .where(inArray(c.id, Object.values(ids)));
    const de = new Map(filas.map((f) => [f.id, f]));
    expect(de.get(ids[2]!)).toMatchObject({ nombre: "zz Ana Importado", telefono: "3300000002", huella: huellaDeTelefono("3300000002"), origen: "importacion", calle: "Calle de Ana" });
    expect(de.get(ids[2]!)?.nacimiento?.toISOString().slice(0, 10)).toBe("1990-03-15");
    expect(de.get(ids[3]!)).toMatchObject({ telefono: "3300000003", numero: "12", ciudad: "Guadalajara" });
    expect(de.get(ids[4]!)).toMatchObject({ telefono: "3300000004" });
    expect(de.get(ids[14]!)).toMatchObject({ nombre: "zz Mar", telefono: null, huella: null, correo: "mar@ejemplo.mx", calle: null });

    // En la base, el teléfono y la calle van cifrados.
    const crudo = await (await db()).execute(sql`SELECT phone, address FROM contacts WHERE id = ${ids[2]!}`);
    expect(crudo.rows[0]?.phone).not.toBe("3300000002");
    expect(crudo.rows[0]?.address).not.toContain("Calle de Ana");

    // Cada alta con su anotación de siempre, y la tanda, con los números.
    const a = schema.auditLogs;
    const altas = await (await db()).select({ id: a.id }).from(a).where(and(eq(a.action, "contacts.register"), inArray(a.entityId, Object.values(ids))));
    expect(altas).toHaveLength(4);
    const [tanda] = await (await db()).select({ despues: a.afterData }).from(a).where(and(eq(a.action, "contacts.import"), eq(a.entityId, importacionId)));
    expect(tanda?.despues).toEqual({ renglones: 4, guardados: 4, repetidos: 0, errores: 0, responsable: null });
  });

  it("reenviar la misma tanda devuelve los mismos contactos; con la clave de otra persona, no", async () => {
    const antes = await cuantosCiudadanos();
    const r = await guardar("MA", listos, { importacionId });
    expect(r.cuerpo.renglones.map((g: { contactId: string }) => g.contactId)).toEqual([ids[2], ids[3], ids[4], ids[14]]);
    expect(await cuantosCiudadanos()).toBe(antes);

    const ajena = await guardar("AT", [listos[0]!]);
    expect(ajena.cuerpo.renglones[0]).toMatchObject({ estado: "error", motivo: "Esta solicitud ya se usó." });
    expect(ajena.texto).not.toContain(ids[2]!);
  });

  it("lo que ya está en el CRM no se guarda otra vez, aunque la vista previa se haya saltado", async () => {
    const antes = await cuantosCiudadanos();
    const r = await guardar("MA", [persona(2, "Otra Ana", "33-0000-0002"), persona(3, "Otro Beto", "3300000040"), persona(4, "Mismo Beto", "3300000040")]);
    const f = porRenglon(r.cuerpo);
    expect(f.get(2)).toMatchObject({ estado: "repetido", contactoExistenteId: ids[2] });
    expect(f.get(3)).toMatchObject({ estado: "guardado" });
    expect(f.get(4)).toMatchObject({ estado: "repetido", motivo: "El mismo teléfono o correo está en el renglón 3." });
    expect(await cuantosCiudadanos()).toBe(antes + 1);
  });

  it("los renglones con error tampoco se guardan", async () => {
    const antes = await cuantosCiudadanos();
    const r = await guardar("MA", [persona(2, "Sin Teléfono", null), persona(3, "Fecha Mala", "3300000041", { nacimiento: "31/02/1990" })]);
    expect(r.cuerpo.renglones.map((g: { estado: string }) => g.estado)).toEqual(["error", "error"]);
    expect(await cuantosCiudadanos()).toBe(antes);
  });

  it("los ve toda administración; un especialista sin relación con ellos, no", async () => {
    for (const p of ["AT", "AZ"] as const) expect(await ve(p, ids[2]!), p).toBe(true);
    expect(await ve("L1", ids[2]!)).toBe(false);
  });

  it("«¿Quién los atiende?»: alguien activo de BAM, que los ve con su cadena; un cliente o alguien que no existe, no", async () => {
    const r = await guardar("AT", [persona(2, "Atendida", "3300000050")], { responsableId: x.u.L1 });
    const contactId = r.cuerpo.renglones[0].contactId as string;
    const [f] = await (await db()).select({ atiende: schema.contacts.actualContactUserId }).from(schema.contacts).where(eq(schema.contacts.id, contactId));
    expect(f?.atiende).toBe(x.u.L1);
    expect(await ve("L1", contactId)).toBe(true);
    expect(await ve("D", contactId)).toBe(true);
    expect(await ve("L2", contactId)).toBe(false);

    // Una sola sede: alguien de otra cascada también puede atenderlos.
    expect((await guardar("AT", [persona(2, "De Otra Cascada", "3300000052")], { responsableId: x.u.L3 })).estado).toBe(200);

    for (const responsableId of [cliente, id()]) {
      expect((await guardar("AT", [persona(2, "Mal Atendida", "3300000051")], { responsableId })).estado).toBe(400);
      expect((await revisar("AT", [persona(2, "Mal Atendida", "3300000051")], responsableId)).estado).toBe(400);
    }
  });
});
