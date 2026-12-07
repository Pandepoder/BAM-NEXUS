import "dotenv/config";

import crypto from "node:crypto";

import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * Citas con clientes (migración 0035, `lib/citas-servicio.ts`), contra la API con la sesión de cada perfil:
 *
 * - pide solo el cliente, sobre un pedido suyo; con uno ajeno, «no existe»; doble toque, una sola cita;
 *   no más de 5 abiertas;
 * - ve el cliente las suyas; administración y PM, todas; el especialista, las de los pedidos que ve;
 * - decide administración, PM o el especialista que trabaja el pedido (y solo se pone a sí mismo);
 * - una videollamada se confirma con un enlace https; una confirmada se cancela, una por confirmar se rechaza;
 * - la tabla no acepta una modalidad, duración o cita confirmada a medias (sus CHECK).
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const coleccion = await import("../app/api/citas/route");
const registro = await import("../app/api/citas/[id]/route");
const { contarCitasPorConfirmar } = await import("@/lib/citas-servicio");
const { resolveUserNetworkScope } = await import("@/lib/network-hierarchy");

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
/** CL y CL2: dos clientes. PM: un project manager. */
const extra = { CL: crypto.randomUUID(), CL2: crypto.randomUUID(), PM: crypto.randomUUID() };
type Quien = Persona | keyof typeof extra;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const idDe = (p: Quien) => (p in extra ? extra[p as keyof typeof extra] : x.u[p as Persona]);

const como = (p: Quien) => {
  sesion.actor =
    p in extra
      ? createAuthenticatedActor({
          actorId: extra[p as keyof typeof extra],
          roles: [p === "PM" ? "pm" : "cliente"],
          permissions: [],
          correlationId: crypto.randomUUID(),
          authenticationMethod: "password",
          requestStartedAt: new Date()
        })
      : x.actor(p as Persona);
};

/** Mañana (o dentro de `dias`) a la hora dada en UTC. */
const dentroDe = (dias: number, horaUtc = 17) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(horaUtc, 0, 0, 0);
  return d.toISOString();
};

async function pedir(p: Quien, cuerpo: Record<string, unknown> = {}) {
  como(p);
  const r = await coleccion.POST(
    new Request("http://localhost/api/citas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modality: "videollamada", reason: "zz Revisar el avance del sitio", requestedStart: dentroDe(2), durationMinutes: 30, ...cuerpo })
    })
  );
  return { estado: r.status, cuerpo: await r.json() };
}

async function decidir(p: Quien, id: string, cuerpo: Record<string, unknown>) {
  como(p);
  const r = await registro.PATCH(
    new Request(`http://localhost/api/citas/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
    { params: Promise.resolve({ id }) }
  );
  return { estado: r.status, cuerpo: await r.json() };
}

type Vista = { id: string; estado: string; lugar: string | null; atiende: { id: string } | null; cliente: { correo: string | null }; pedido: { id: string } | null; puedeDecidir: boolean; puedeCancelar: boolean; canceladaPorCliente: boolean };
async function lista(p: Quien): Promise<Vista[]> {
  como(p);
  return (await (await coleccion.GET()).json()).citas;
}

let pedidoCL: string;
let pedidoCL2: string;

beforeAll(async () => {
  base = await crearBaseDesechable("citas");
  x = await crearEstructuraDePrueba(await db());
  const roles = Object.fromEntries((await (await db()).select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  await (await db()).insert(schema.userProfiles).values(
    Object.entries(extra).map(([clave, id]) => ({
      id,
      email: `zz-${clave.toLowerCase()}-${id.slice(0, 6)}@prueba.local`,
      displayName: `zz ${clave}`,
      roleId: roles[clave === "PM" ? "pm" : "cliente"]!,
      status: "active"
    }))
  );
  // Un pedido de CL que atiende M1 (brigada B1, la de L1) y uno de CL2.
  [pedidoCL, pedidoCL2] = [crypto.randomUUID(), crypto.randomUUID()];
  await (await db()).insert(schema.eventReports).values([
    { id: pedidoCL, title: "zz Sitio de CL", description: "Pedido", category: "programacion", clientUserId: extra.CL, createdByUserId: extra.CL, assignedToUserId: x.u.M1, status: "in_progress" },
    { id: pedidoCL2, title: "zz Sitio de CL2", description: "Pedido", category: "diseno", clientUserId: extra.CL2, createdByUserId: extra.CL2, status: "active" }
  ]);
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("la tabla", () => {
  it("no acepta una modalidad, una duración ni una cita confirmada sin hora o sin responsable", async () => {
    const fila = { clientUserId: extra.CL, modality: "videollamada", reason: "zz directo", requestedStart: new Date(dentroDe(3)) };
    const ca = schema.clientAppointments;
    await expect((await db()).insert(ca).values({ ...fila, modality: "whatsapp" })).rejects.toThrow();
    await expect((await db()).insert(ca).values({ ...fila, durationMinutes: 45 })).rejects.toThrow();
    await expect((await db()).insert(ca).values({ ...fila, status: "olvidada" })).rejects.toThrow();
    await expect((await db()).insert(ca).values({ ...fila, status: "confirmada", attendedByUserId: x.u.AT })).rejects.toThrow();
    await expect((await db()).insert(ca).values({ ...fila, status: "confirmada", scheduledStart: new Date(dentroDe(3)) })).rejects.toThrow();
    const [buena] = await (await db()).insert(ca).values({ ...fila, status: "cancelada" }).returning({ id: ca.id });
    expect(buena?.id).toBeTruthy();
  });
});

describe("pedir una cita", () => {
  it("el cliente la pide sobre su pedido; con la misma clave, una sola", async () => {
    const clave = crypto.randomUUID();
    const una = await pedir("CL", { ticketId: pedidoCL, clientRequestId: clave });
    expect(una.estado).toBe(201);
    const otra = await pedir("CL", { ticketId: pedidoCL, clientRequestId: clave });
    expect(otra.estado).toBe(200);
    expect(otra.cuerpo).toEqual({ id: una.cuerpo.id, duplicada: true });
    // La clave de otro cliente no le devuelve la cita.
    expect((await pedir("CL2", { clientRequestId: clave })).estado).toBe(409);
  });

  it("sobre el pedido de otro cliente, «no existe»", async () => {
    const r = await pedir("CL", { ticketId: pedidoCL2 });
    expect(r.estado).toBe(404);
    expect(r.cuerpo.error).toMatch(/pedido no existe/);
  });

  it("el equipo de BAM no pide citas por el cliente", async () => {
    for (const p of ["AT", "PM", "M1"] as const) expect((await pedir(p)).estado, p).toBe(403);
  });

  it("revisa la modalidad, el motivo, la duración y el horario", async () => {
    expect((await pedir("CL2", { modality: "whatsapp" })).estado).toBe(400);
    expect((await pedir("CL2", { reason: "hola" })).cuerpo.error).toMatch(/de qué quieres hablar/);
    expect((await pedir("CL2", { durationMinutes: 45 })).estado).toBe(400);
    expect((await pedir("CL2", { requestedStart: dentroDe(-1) })).cuerpo.error).toMatch(/futuro/);
    expect((await pedir("CL2", { requestedStart: dentroDe(200) })).cuerpo.error).toMatch(/6 meses/);
    expect((await pedir("CL2", { alternativeStart: "ayer" })).cuerpo.error).toMatch(/^Otra opción/);
  });

  it("no más de 5 abiertas por cliente", async () => {
    // CL2 no tiene ninguna abierta todavía.
    for (let i = 0; i < 5; i++) expect((await pedir("CL2", { requestedStart: dentroDe(3 + i) })).estado).toBe(201);
    const sexta = await pedir("CL2", { requestedStart: dentroDe(9) });
    expect(sexta.estado).toBe(429);
    expect(sexta.cuerpo.error).toMatch(/5 citas/);
  });
});

describe("quién ve y quién decide", () => {
  let cita: string;
  beforeAll(async () => {
    cita = (await pedir("CL", { ticketId: pedidoCL, modality: "videollamada", requestedStart: dentroDe(4) })).cuerpo.id;
  });

  it("el cliente ve las suyas y no las de otro; BAM ve el correo del cliente, el cliente no", async () => {
    const deCL = await lista("CL");
    expect(deCL.some((c) => c.id === cita)).toBe(true);
    expect(deCL.every((c) => c.cliente.correo === null)).toBe(true);
    expect((await lista("CL2")).some((c) => c.id === cita)).toBe(false);
    expect((await decidir("CL2", cita, { accion: "cancelar" })).estado).toBe(404);
    const deAT = await lista("AT");
    expect(deAT.find((c) => c.id === cita)?.cliente.correo).toMatch(/@prueba\.local$/);
  });

  it("administración y PM ven todas; el especialista, las de los pedidos que ve", async () => {
    for (const p of ["AT", "PM", "MA"] as const) expect((await lista(p)).some((c) => c.id === cita), p).toBe(true);
    // M1 atiende el pedido y L1 lidera su brigada; M3 es de otra brigada.
    expect((await lista("M1")).find((c) => c.id === cita)?.puedeDecidir).toBe(true);
    expect((await lista("L1")).some((c) => c.id === cita)).toBe(true);
    expect((await lista("M3")).some((c) => c.id === cita)).toBe(false);
    expect((await decidir("M3", cita, { accion: "rechazar", motivo: "No puedo" })).estado).toBe(404);
  });

  it("el número del menú: las por confirmar que le tocan a cada quien", async () => {
    const cuenta = async (p: Quien) => contarCitasPorConfirmar(await resolveUserNetworkScope(idDe(p)));
    expect(await cuenta("AT")).toBeGreaterThanOrEqual(7);
    expect(await cuenta("M1")).toBe(2);
    expect(await cuenta("M3")).toBe(0);
    expect(await cuenta("CL")).toBe(0);
  });

  it("el especialista solo se pone a sí mismo como responsable; una videollamada pide un enlace https", async () => {
    const base = { accion: "confirmar", scheduledStart: dentroDe(5), durationMinutes: 60, meetingPlace: "https://meet.google.com/abc-defg-hij" };
    expect((await decidir("M1", cita, { ...base, attendedByUserId: x.u.AT })).cuerpo.error).toMatch(/a ti/);
    expect((await decidir("M1", cita, { ...base, attendedByUserId: x.u.M1, meetingPlace: "meet.google.com/abc" })).cuerpo.error).toMatch(/https/);
    expect((await decidir("M1", cita, { ...base, attendedByUserId: x.u.M1, meetingPlace: "javascript:alert(1)" })).estado).toBe(400);
    expect((await decidir("M1", cita, { ...base, attendedByUserId: x.u.M1 })).estado).toBe(200);
    const vista = (await lista("CL")).find((c) => c.id === cita);
    expect(vista).toMatchObject({ estado: "confirmada", lugar: "https://meet.google.com/abc-defg-hij", atiende: { id: x.u.M1 }, puedeCancelar: true });
  });

  it("administración le cambia el horario y a quien la atiende; una confirmada no se rechaza", async () => {
    const r = await decidir("AT", cita, { accion: "confirmar", scheduledStart: dentroDe(6), attendedByUserId: x.u.L1, meetingPlace: "https://meet.google.com/xyz-abcd-efg", bamNote: "Mejor el jueves" });
    expect(r.estado).toBe(200);
    expect((await decidir("AT", cita, { accion: "rechazar", motivo: "No" })).estado).toBe(409);
    const acciones = await (await db())
      .select({ action: schema.auditLogs.action })
      .from(schema.auditLogs)
      .where(and(eq(schema.auditLogs.entityId, cita), inArray(schema.auditLogs.action, ["citas.request", "citas.confirm", "citas.reschedule"])));
    expect(acciones.map((a) => a.action).sort()).toEqual(["citas.confirm", "citas.request", "citas.reschedule"]);
  });

  it("el cliente cancela la suya; ya cancelada no se revive", async () => {
    const r = await decidir("CL", cita, { accion: "cancelar", motivo: "Se resolvió por correo" });
    expect(r.estado).toBe(200);
    const vista = (await lista("AT")).find((c) => c.id === cita);
    expect(vista).toMatchObject({ estado: "cancelada", canceladaPorCliente: true, puedeDecidir: false, puedeCancelar: false });
    expect((await decidir("AT", cita, { accion: "confirmar", scheduledStart: dentroDe(7), attendedByUserId: x.u.AT, meetingPlace: "https://meet.google.com/a" })).estado).toBe(409);
  });

  it("una por confirmar BAM la rechaza con motivo, no la cancela; en persona pide el lugar", async () => {
    const otra = (await pedir("CL", { modality: "presencial", requestedStart: dentroDe(8) })).cuerpo.id as string;
    expect((await decidir("PM", otra, { accion: "cancelar", motivo: "x" })).cuerpo.error).toMatch(/recházala/);
    expect((await decidir("PM", otra, { accion: "rechazar" })).cuerpo.error).toMatch(/por qué/);
    expect((await decidir("PM", otra, { accion: "confirmar", scheduledStart: dentroDe(8), attendedByUserId: idDe("PM") })).cuerpo.error).toMatch(/dónde/);
    expect((await decidir("PM", otra, { accion: "rechazar", motivo: "Esa semana estamos en otra ciudad" })).estado).toBe(200);
    expect((await lista("CL")).find((c) => c.id === otra)?.estado).toBe("rechazada");
    expect((await decidir("PM", otra, { accion: "borrar" })).estado).toBe(400);
  });
});
