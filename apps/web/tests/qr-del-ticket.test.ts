import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * El QR de un ticket lleva a su ficha (`/tickets/<id>`), y desde un pedido cerrado el cliente pide soporte
 * otra vez (`/mis-tickets/nuevo?relacionado=<id>`). Lo que se promete en la etiqueta:
 *
 * - la ficha solo se abre a quien le toca el ticket: otro cliente recibe «no existe»;
 * - el pedido relacionado se lee con el mismo alcance; con un id ajeno, mal escrito o de una actividad, el
 *   pedido nuevo sale sin referencia (no se filtra el título de otro).
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const coleccion = await import("../app/api/incidencias/route");
const { obtenerDetalleTicket, pedidoRelacionado } = await import("@/lib/tickets-detalle");

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
/** CL abre el pedido; CL2 es otro cliente. */
const clientes = { CL: crypto.randomUUID(), CL2: crypto.randomUUID() };
type Quien = Persona | keyof typeof clientes;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const idDe = (p: Quien) => (p === "CL" || p === "CL2" ? clientes[p] : x.u[p]);

const como = (p: Quien) => {
  sesion.actor =
    p === "CL" || p === "CL2"
      ? createAuthenticatedActor({
          actorId: clientes[p],
          roles: ["cliente"],
          permissions: [],
          correlationId: crypto.randomUUID(),
          authenticationMethod: "password",
          requestStartedAt: new Date()
        })
      : x.actor(p);
};

async function pedir(p: Quien, extra: Record<string, unknown> = {}) {
  como(p);
  const r = await coleccion.POST(
    new Request("http://localhost/api/incidencias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "zz Laptop de recepción no enciende", description: "Pedido de prueba", category: "soporte_it", ...extra })
    })
  );
  const cuerpo = await r.json();
  expect(r.status, JSON.stringify(cuerpo)).toBe(201);
  return cuerpo.id as string;
}

let pedido: string;

beforeAll(async () => {
  base = await crearBaseDesechable("qr_ticket");
  x = await crearEstructuraDePrueba(await db());
  const [rolCliente] = await (await db()).select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, "cliente"));
  await (await db()).insert(schema.userProfiles).values(
    Object.entries(clientes).map(([clave, idCliente]) => ({
      id: idCliente,
      email: `zz-${clave.toLowerCase()}-${idCliente.slice(0, 6)}@prueba.local`,
      displayName: `zz ${clave}`,
      roleId: rolCliente!.id,
      status: "active"
    }))
  );
  pedido = await pedir("CL");
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("la ficha a la que lleva el QR", () => {
  it("la abre el cliente del pedido y la administración; otro cliente no la encuentra", async () => {
    expect((await obtenerDetalleTicket(pedido, idDe("CL")))?.ticket.id).toBe(pedido);
    expect((await obtenerDetalleTicket(pedido, idDe("MA")))?.ticket.id).toBe(pedido);
    expect(await obtenerDetalleTicket(pedido, idDe("CL2"))).toBeNull();
  });
});

describe("pedir soporte otra vez sobre el mismo pedido", () => {
  it("el cliente del pedido recibe su folio, título y departamento", async () => {
    const r = await pedidoRelacionado(pedido, idDe("CL"));
    expect(r).toMatchObject({ id: pedido, titulo: "zz Laptop de recepción no enciende", categoria: "soporte_it" });
    expect(r?.folio).toMatch(/\S/);
  });

  it("otro cliente no recibe nada, ni el título", async () => {
    expect(await pedidoRelacionado(pedido, idDe("CL2"))).toBeNull();
  });

  it("un id mal escrito, uno que no existe o el de una actividad de la Agenda tampoco", async () => {
    expect(await pedidoRelacionado("BAM-0001", idDe("CL"))).toBeNull();
    expect(await pedidoRelacionado(`${pedido}'--`, idDe("CL"))).toBeNull();
    expect(await pedidoRelacionado(crypto.randomUUID(), idDe("MA"))).toBeNull();
    const [tipo] = await (await db())
      .select({ id: schema.activityCatalogOptions.id })
      .from(schema.activityCatalogOptions)
      .where(eq(schema.activityCatalogOptions.key, "llamada"));
    const actividad = crypto.randomUUID();
    await (await db()).insert(schema.eventReports).values({
      id: actividad,
      title: "zz llamada",
      description: "Actividad de la Agenda",
      latitude: 20.62,
      longitude: -103.24,
      category: "otro",
      activityTypeId: tipo!.id,
      createdByUserId: x.u.L1,
      assignedToUserId: x.u.L1,
      status: "active",
      eventDate: new Date()
    });
    expect(await pedidoRelacionado(actividad, idDe("MA"))).toBeNull();
  });

  it("el pedido nuevo entra como cualquier otro, con la referencia al final de la descripción", async () => {
    const referencia = "Sale del pedido BAM-X: «zz Laptop de recepción no enciende».";
    const nuevo = await pedir("CL", { title: "zz Volvió a fallar", description: `No prende otra vez.\n\n${referencia}` });
    const detalle = await obtenerDetalleTicket(nuevo, idDe("CL"));
    expect(detalle?.ticket.descripcion.endsWith(referencia)).toBe(true);
    expect(detalle?.ticket.estado).toBe("pendiente");
  });
});
