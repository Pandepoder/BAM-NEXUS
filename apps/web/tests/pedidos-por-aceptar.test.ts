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
 * Pedidos «por aceptar», de punta a punta contra la API con la sesión de cada perfil. Sustituye a la prueba
 * de «Avisar de una incidencia», que salió en la Fase 1 del plan de limpieza (diciembre de 2026).
 *
 * - Administración abre pedidos ya aceptados. El especialista abre pedidos solo si administración le encendió
 *   «Abre pedidos» (Fase 4 del plan de limpieza: liderar un equipo ya no lo da), y entran «por aceptar» salvo que
 *   también tenga «Acepta sus propios pedidos». Los aceptan administración o un PM, no quien lidera.
 *   Aquí: L1 abre; L2 abre y acepta los suyos; D lidera la cascada de L1 sin ningún interruptor.
 * - Solo entran los 5 departamentos de BAM u «Otro».
 * - El pedido de un cliente (CL) entra «por aceptar», sin asignar. El cliente lo corrige mientras espera,
 *   no lo acepta, no lo asigna ni lo borra: solo lo retira, y queda rechazado con el motivo. Lo acepta BAM.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const coleccion = await import("../app/api/incidencias/route");
const registro = await import("../app/api/incidencias/[id]/route");

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
/** Dos clientes externos: CL abre los pedidos, CL2 es otro cliente. */
const clientes = { CL: crypto.randomUUID(), CL2: crypto.randomUUID() };
type Quien = Persona | keyof typeof clientes;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();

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
const EN_TONALA = { latitude: 20.6248, longitude: -103.2422 };

async function pedir(p: Quien, extra: Record<string, unknown> = {}) {
  como(p);
  const r = await coleccion.POST(
    new Request("http://localhost/api/incidencias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "zz Ajuste al sitio", description: "Pedido de prueba", category: "programacion", ...EN_TONALA, ...extra })
    })
  );
  return { estado: r.status, cuerpo: await r.json() };
}

async function cambiar(p: Quien, id: string, cuerpo: Record<string, unknown>) {
  como(p);
  const r = await registro.PATCH(
    new Request(`http://localhost/api/incidencias/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
    { params: Promise.resolve({ id }) }
  );
  return { estado: r.status, cuerpo: await r.json().catch(() => ({})) };
}

async function borrar(p: Quien, id: string) {
  como(p);
  const r = await registro.DELETE(new Request(`http://localhost/api/incidencias/${id}`, { method: "DELETE" }), { params: Promise.resolve({ id }) });
  return r.status;
}

async function idsVisibles(p: Quien): Promise<string[]> {
  como(p);
  const r = await coleccion.GET(new Request("http://localhost/api/incidencias"));
  return ((await r.json()).features ?? []).map((f: { properties: { id: string } }) => f.properties.id);
}

beforeAll(async () => {
  base = await crearBaseDesechable("por_aceptar");
  x = await crearEstructuraDePrueba(await db());
  await x.encender(["L1"], { canOpenOrders: true });
  await x.encender(["L2"], { canOpenOrders: true, canAcceptOwnOrders: true });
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
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("abrir un pedido", () => {
  it("el especialista con «Abre pedidos» lo abre «por aceptar»", async () => {
    const { estado, cuerpo } = await pedir("L1");
    expect(estado).toBe(201);
    expect(cuerpo.status).toBe("pendiente");
    expect(cuerpo.createdByUserId).toBe(x.u.L1);
  });

  it("con «Acepta sus propios pedidos», entra ya aceptado", async () => {
    const { estado, cuerpo } = await pedir("L2");
    expect(estado).toBe(201);
    expect(cuerpo.status).toBe("active");
  });

  it("administración lo abre ya aceptado", async () => {
    for (const p of ["AT", "MA"] as const) {
      const { estado, cuerpo } = await pedir(p);
      expect(estado, p).toBe(201);
      expect(cuerpo.status, p).toBe("active");
    }
  });

  it("el especialista sin el permiso no abre pedidos, lidere o no (se retiró «Avisar de una incidencia»)", async () => {
    for (const p of ["M1", "K1", "D", "L4"] as const) expect((await pedir(p)).estado, p).toBe(403);
  });

  it("solo entran los 5 departamentos de BAM u «Otro»; una categoría del sistema anterior no", async () => {
    expect((await pedir("AT", { category: "otro" })).estado).toBe(201);
    const viejo = await pedir("AT", { category: "alumbrado" });
    expect(viejo.estado).toBe(400);
    expect(viejo.cuerpo.campo).toBe("category");
  });

  it("el cliente lo abre «por aceptar», a su nombre y sin asignar aunque lo pida", async () => {
    const { estado, cuerpo } = await pedir("CL", { assignedTeamId: x.t.B1, assignedToUserId: x.u.L1 });
    expect(estado).toBe(201);
    expect(cuerpo.status).toBe("pendiente");
    expect(cuerpo.clientUserId).toBe(clientes.CL);
    expect(cuerpo.assignedTeamId).toBeNull();
    expect(cuerpo.assignedToUserId).toBeNull();
  });
});

describe("quién lo ve", () => {
  it("el de un especialista: quien lo abrió, quien lo lidera y administración (de cualquier municipio: es de un departamento)", async () => {
    const { cuerpo } = await pedir("L1");
    const lo = (p: Quien) => idsVisibles(p).then((ids) => ids.includes(cuerpo.id));
    for (const p of ["L1", "D", "AT", "AZ", "MA"] as const) expect(await lo(p), p).toBe(true);
    for (const p of ["K1", "M1", "L2", "M3", "DB", "L4", "DZ", "CL"] as const) expect(await lo(p), p).toBe(false);
  });

  it("el de un cliente: el cliente y administración; ni otro cliente ni especialistas a quienes no se asignó", async () => {
    const { cuerpo } = await pedir("CL");
    const lo = (p: Quien) => idsVisibles(p).then((ids) => ids.includes(cuerpo.id));
    for (const p of ["CL", "AT", "AZ", "MA"] as const) expect(await lo(p), p).toBe(true);
    for (const p of ["CL2", "D", "L1", "M1"] as const) expect(await lo(p), p).toBe(false);
  });
});

describe("quién lo acepta", () => {
  it("el cliente no lo acepta, no lo asigna ni lo borra", async () => {
    const { cuerpo } = await pedir("CL");
    const r = await cambiar("CL", cuerpo.id, { status: "active" });
    expect(r.estado).toBe(403);
    expect(r.cuerpo.code).toBe("por_aceptar");
    expect((await cambiar("CL", cuerpo.id, { assignedToUserId: x.u.L1 })).estado).toBe(403);
    expect(await borrar("CL", cuerpo.id)).toBe(403);
  });

  it("corrige lo que pidió mientras espera; ya aceptado, no", async () => {
    const { cuerpo } = await pedir("CL");
    expect((await cambiar("CL", cuerpo.id, { description: "El formulario de contacto no envía" })).estado).toBe(200);
    expect((await cambiar("AT", cuerpo.id, { status: "active" })).estado).toBe(200);
    expect((await cambiar("CL", cuerpo.id, { description: "Otra cosa" })).estado).toBe(403);
  });

  it("otro cliente y un especialista a quien no se asignó: no existe", async () => {
    const { cuerpo } = await pedir("CL");
    for (const p of ["CL2", "L1", "D"] as const) expect((await cambiar(p, cuerpo.id, { status: "active" })).estado, p).toBe(404);
  });

  it("administración lo acepta y lo asigna; ya asignado, el especialista lo trabaja", async () => {
    const { cuerpo } = await pedir("CL");
    expect((await cambiar("AT", cuerpo.id, { status: "active" })).estado).toBe(200);
    expect((await cambiar("AT", cuerpo.id, { assignedToUserId: x.u.M1 })).estado).toBe(200);
    expect((await cambiar("M1", cuerpo.id, { status: "in_progress" })).estado).toBe(200);
  });

  it("el pedido de un especialista lo aceptan administración o un PM; ni quien lo abrió ni quien lo lidera", async () => {
    const { cuerpo } = await pedir("L1");
    for (const p of ["L1", "D"] as const) {
      const r = await cambiar(p, cuerpo.id, { status: "active" });
      expect(r.estado, p).toBe(403);
      expect(r.cuerpo.code, p).toBe("por_aceptar");
    }
    expect((await cambiar("AT", cuerpo.id, { status: "active" })).estado).toBe(200);
  });

  it("quien lo abrió lo retira mientras espera; quien lo lidera, no", async () => {
    const { cuerpo } = await pedir("L1");
    expect((await cambiar("D", cuerpo.id, { status: "rechazada" })).estado).toBe(403);
    expect((await cambiar("L1", cuerpo.id, { status: "rechazada" })).estado).toBe(200);
  });
});

describe("retirar un pedido", () => {
  it("el cliente lo retira: queda rechazado con el motivo, no se borra, y ya no lo reabre", async () => {
    const { cuerpo } = await pedir("CL");
    expect((await cambiar("CL", cuerpo.id, { status: "rechazada" })).estado).toBe(200);
    const [fila] = await (await db())
      .select({ estado: schema.eventReports.status, motivo: schema.eventReports.cancelReason })
      .from(schema.eventReports)
      .where(eq(schema.eventReports.id, cuerpo.id));
    expect(fila).toEqual({ estado: "rechazada", motivo: "Lo retiró quien avisó." });
    const reabrir = await cambiar("CL", cuerpo.id, { status: "pendiente" });
    expect(reabrir.estado).toBe(403);
    expect(reabrir.cuerpo.code).toBe("por_aceptar");
  });

  it("lo que rechaza administración tampoco lo reabre el cliente", async () => {
    const { cuerpo } = await pedir("CL");
    expect((await cambiar("AT", cuerpo.id, { status: "rechazada" })).estado).toBe(200);
    expect((await cambiar("CL", cuerpo.id, { status: "pendiente" })).estado).toBe(403);
  });
});

describe("el número junto a «Pedidos»", () => {
  it("cuenta lo que cada quien puede aceptar, igual que el filtro «Por aceptar» de la pantalla", async () => {
    const { consultarIncidencias, contarPorAceptar } = await import("@/lib/incidencias-consulta");
    const { leerFiltrosDeIncidencias } = await import("@/lib/incidencias-filtros");
    const { resolveUserNetworkScope } = await import("@/lib/network-hierarchy");
    const antes = await contarPorAceptar(await resolveUserNetworkScope(x.u.AT));
    await pedir("CL");
    const alcanceAT = await resolveUserNetworkScope(x.u.AT);
    expect(await contarPorAceptar(alcanceAT)).toBe(antes + 1);
    expect(await contarPorAceptar(alcanceAT)).toBe((await consultarIncidencias(alcanceAT, leerFiltrosDeIncidencias({}))).indicadores.porAceptar);
    expect(await contarPorAceptar(await resolveUserNetworkScope(x.u.L2))).toBe(0);
    // Hay pedidos de L1 esperando, pero ni L1 ni quien lo lidera pueden aceptarlos: no se les cuentan.
    await pedir("L1");
    for (const p of ["L1", "D"] as const) expect(await contarPorAceptar(await resolveUserNetworkScope(x.u[p])), p).toBe(0);
  });
});
