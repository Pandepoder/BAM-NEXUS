import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { huellaDeTelefono, schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";
import type { ResultadoDelBuscador } from "@/lib/buscador";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * El buscador del panel (`POST /api/buscar`, Ctrl+K): cada rol encuentra solo lo que ya puede ver en la Bandeja,
 * en «Mis pedidos» y en el Directorio; ningún teléfono ni correo sale en la respuesta.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const id = (): string => crypto.randomUUID();
const externos = { CL: id(), CL2: id(), PM: id() };
type Quien = Persona | keyof typeof externos;

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();

function como(p: Quien) {
  sesion.actor =
    p in externos
      ? createAuthenticatedActor({
          actorId: externos[p as keyof typeof externos],
          roles: [p === "PM" ? "pm" : "cliente"],
          permissions: [],
          correlationId: id(),
          authenticationMethod: "password",
          requestStartedAt: new Date()
        })
      : x.actor(p as Persona);
}

async function pedir(p: Quien | null, cuerpo: string) {
  if (p) como(p);
  else sesion.actor = null;
  const { POST } = await import("../app/api/buscar/route");
  return POST(new Request("http://localhost/api/buscar", { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo }));
}
async function buscar(p: Quien, q: string) {
  const r = await pedir(p, JSON.stringify({ q }));
  expect(r.status).toBe(200);
  return (await r.json()) as ResultadoDelBuscador;
}
const titulos = (r: ResultadoDelBuscador) => r.pedidos.map((f) => f.titulo).sort();
const nombres = (r: ResultadoDelBuscador) => r.contactos.map((c) => c.nombre).sort();

beforeAll(async () => {
  base = await crearBaseDesechable("buscador");
  const d = await db();
  x = await crearEstructuraDePrueba(d);
  const rolDe = async (clave: string) => (await d.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, clave)))[0]!.id;
  const [cliente, pm] = [await rolDe("cliente"), await rolDe("pm")];
  await d.insert(schema.userProfiles).values([
    { id: externos.CL, email: `zz-cl-${id().slice(0, 6)}@prueba.local`, displayName: "zz Clara", companyName: "zz Panadería Colibrí", roleId: cliente, status: "active" },
    { id: externos.CL2, email: `zz-cl2-${id().slice(0, 6)}@prueba.local`, displayName: "zz Otro cliente", roleId: cliente, status: "active" },
    { id: externos.PM, email: `zz-pm-${id().slice(0, 6)}@prueba.local`, displayName: "zz PM", roleId: pm, status: "active" }
  ]);
  const [tipo] = await d
    .insert(schema.activityCatalogOptions)
    .values({ kind: "type", key: `zz-${id().slice(0, 6)}`, name: "zz Junta", normalizedName: `zz junta ${id().slice(0, 6)}`, createdByUserId: x.u.MA })
    .returning({ id: schema.activityCatalogOptions.id });
  const pedido = (title: string, extra: Partial<typeof schema.eventReports.$inferInsert>) => ({
    title, description: "Texto que no se busca: jacaranda", latitude: 20.62, longitude: -103.24, category: "diseno", status: "active", createdByUserId: x.u.MA, ...extra
  });
  await d.insert(schema.eventReports).values([
    pedido("zz Menú colibrí", { ticketCode: "ZZ-1042", clientUserId: externos.CL, assignedToUserId: x.u.M1 }),
    pedido("zz Volante colibrí", { ticketCode: "ZZ-7", clientUserId: externos.CL2 }),
    pedido("zz Aviso colibrí ZZ-7 bis", { createdByUserId: x.u.M3 }),
    pedido("zz Junta colibrí", { activityTypeId: tipo!.id, createdByUserId: x.u.M1 })
  ]);
  await d.insert(schema.contacts).values([
    { id: id(), displayName: "zz Ana Colibrí", status: "active", createdByUserId: x.u.M1, phone: "3312345678", phoneHash: huellaDeTelefono("3312345678"), createdAt: new Date() },
    { id: id(), displayName: "zz Beto Colibrí", status: "active", createdByUserId: x.u.M3, createdAt: new Date() }
  ]);
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("POST /api/buscar", () => {
  it("sin sesión, 401; con un cuerpo que no es JSON, 400; con una letra, nada", async () => {
    expect((await pedir(null, "{}")).status).toBe(401);
    expect((await pedir("AT", "{no es json")).status).toBe(400);
    expect(await buscar("AT", "z")).toEqual({ pedidos: [], contactos: [] });
  });

  it("administración encuentra todo, sin acentos, y nunca una actividad de la Agenda", async () => {
    const r = await buscar("AT", "COLIBRI");
    expect(titulos(r)).toEqual(["zz Aviso colibrí ZZ-7 bis", "zz Menú colibrí", "zz Volante colibrí"]);
    expect(nombres(r)).toEqual(["zz Ana Colibrí", "zz Beto Colibrí"]);
  });

  it("el cliente encuentra solo sus pedidos y ningún contacto; de otro cliente, ni el folio", async () => {
    const r = await buscar("CL", "colibri");
    expect(titulos(r)).toEqual(["zz Menú colibrí"]);
    expect(r.contactos).toEqual([]);
    expect(r.pedidos[0]!.cliente).toBeNull();
    expect(await buscar("CL", "ZZ-7")).toEqual({ pedidos: [], contactos: [] });
    expect(titulos(await buscar("CL2", "zz-7"))).toEqual(["zz Volante colibrí"]);
  });

  it("el especialista encuentra lo asignado a él o a su mando, y los contactos de su alcance", async () => {
    for (const p of ["M1", "L1"] as const) {
      const r = await buscar(p, "colibri");
      expect(titulos(r), p).toEqual(["zz Menú colibrí"]);
      expect(nombres(r), p).toEqual(["zz Ana Colibrí"]);
    }
    expect(await buscar("DZ", "colibri")).toEqual({ pedidos: [], contactos: [] });
  });

  it("el PM encuentra los pedidos de los clientes, también por el nombre de su empresa", async () => {
    expect(titulos(await buscar("PM", "panaderia"))).toEqual(["zz Menú colibrí"]);
    expect((await buscar("PM", "panaderia")).pedidos[0]!.cliente).toBe("zz Panadería Colibrí");
  });

  it("el folio exacto va primero, y la descripción no cuenta: no se vería por qué salió", async () => {
    expect((await buscar("AT", "zz-7")).pedidos[0]!.folio).toBe("ZZ-7");
    expect((await buscar("AT", "jacaranda")).pedidos).toEqual([]);
  });

  it("un teléfono completo encuentra a la persona, pero la respuesta trae solo su nombre", async () => {
    const r = await buscar("AT", "33 1234 5678");
    expect(nombres(r)).toEqual(["zz Ana Colibrí"]);
    expect(Object.keys(r.contactos[0]!).sort()).toEqual(["id", "nombre"]);
  });

  it("los comodines se buscan tal cual: «%%» no trae todo", async () => {
    expect(await buscar("AT", "%%")).toEqual({ pedidos: [], contactos: [] });
  });
});
