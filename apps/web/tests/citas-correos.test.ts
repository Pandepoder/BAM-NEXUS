import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";
import type { Correo } from "@/lib/correo";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * Los avisos por correo de las citas (`citas-correos.ts`, `correo.ts`), contra la API y con un buzón en memoria:
 * a quién le llega cada cambio de verdad (con la base, los roles y el pedido), y que un correo que falla no
 * deshace la acción.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const coleccion = await import("../app/api/citas/route");
const registro = await import("../app/api/citas/[id]/route");
const { esperarCorreosPendientes, usarTransporteDePrueba } = await import("@/lib/correo");

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
const extra = { CL: crypto.randomUUID(), CL2: crypto.randomUUID(), PM: crypto.randomUUID() };
type Quien = Persona | keyof typeof extra;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const correos = new Map<string, Quien>();
const quien = (direccion: string) => correos.get(direccion) ?? `otra (${direccion})`;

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

const dentroDe = (dias: number) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(17, 0, 0, 0);
  return d.toISOString();
};

const buzon: Correo[] = [];
let fallar = false;
let deshacer: () => void = () => {};

/** Hace algo y devuelve su respuesta y los correos que salieron por ello, ya enviados. */
async function tras<T>(accion: () => Promise<Response>): Promise<{ estado: number; cuerpo: T; correos: Correo[] }> {
  buzon.length = 0;
  const r = await accion();
  await esperarCorreosPendientes();
  return { estado: r.status, cuerpo: (await r.json()) as T, correos: [...buzon] };
}

const pedir = (p: Quien, cuerpo: Record<string, unknown> = {}) =>
  tras<{ id: string }>(() => {
    como(p);
    return coleccion.POST(
      new Request("http://localhost/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modality: "videollamada", reason: "zz Revisar el avance del sitio", requestedStart: dentroDe(2), durationMinutes: 60, ...cuerpo })
      })
    );
  });

const decidir = (p: Quien, id: string, cuerpo: Record<string, unknown>) =>
  tras<{ error?: string }>(() => {
    como(p);
    return registro.PATCH(
      new Request(`http://localhost/api/citas/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
      { params: Promise.resolve({ id }) }
    );
  });

const destinatarios = (lista: Correo[]) => lista.map((c) => quien(c.para));

let pedido: string;

beforeAll(async () => {
  base = await crearBaseDesechable("citas_correos");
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
  for (const fila of await (await db()).select({ id: schema.userProfiles.id, email: schema.userProfiles.email }).from(schema.userProfiles)) {
    const clave = [...Object.entries(extra), ...Object.entries(x.u)].find(([, id]) => id === fila.id)?.[0];
    if (clave) correos.set(fila.email, clave as Quien);
  }
  // El pedido de CL lo atiende M1, en la brigada B1 que lidera L1.
  pedido = crypto.randomUUID();
  await (await db()).insert(schema.eventReports).values({
    id: pedido,
    title: "zz Sitio de CL",
    description: "Pedido",
    category: "programacion",
    clientUserId: extra.CL,
    createdByUserId: extra.CL,
    assignedToUserId: x.u.M1,
    assignedTeamId: x.t.B1,
    status: "in_progress"
  });
  deshacer = usarTransporteDePrueba({
    enviar: async (correo) => {
      if (fallar) throw Object.assign(new Error("Sin conexión con zz@prueba.local"), { code: "ECONNECTION" });
      buzon.push(correo);
    }
  });
}, 120_000);

afterAll(async () => {
  deshacer();
  await base?.borrar();
});

describe("avisos por correo de las citas", () => {
  let cita: string;

  it("el cliente pide: su acuse, y aviso a administración, PM y a quienes trabajan el pedido", async () => {
    const r = await pedir("CL", { ticketId: pedido });
    expect(r.estado).toBe(201);
    cita = r.cuerpo.id;
    const para = destinatarios(r.correos);
    for (const p of ["CL", "AT", "AZ", "MA", "PM", "M1", "L1"]) expect(para, p).toContain(p);
    for (const p of ["M3", "L2", "K1", "CL2"]) expect(para, p).not.toContain(p);
    expect(new Set(para).size).toBe(para.length);
    expect(r.correos.find((c) => quien(c.para) === "CL")?.asunto).toBe("Recibimos tu solicitud de cita");
    const alEquipo = r.correos.find((c) => quien(c.para) === "AT")!;
    expect(alEquipo.asunto).toBe("Nueva cita por confirmar: zz CL");
    expect(alEquipo.texto).toContain("https://nexus.bam.prueba/citas");
  });

  it("quien atiende el pedido la confirma: le llega al cliente, con el enlace y el .ics; a él no", async () => {
    const r = await decidir("M1", cita, {
      accion: "confirmar",
      scheduledStart: dentroDe(3),
      durationMinutes: 60,
      attendedByUserId: x.u.M1,
      meetingPlace: "https://meet.google.com/zzz-prue-baaa"
    });
    expect(r.estado).toBe(200);
    expect(destinatarios(r.correos)).toEqual(["CL"]);
    const [alCliente] = r.correos;
    expect(alCliente!.asunto).toMatch(/^Tu cita con BAM está confirmada: /);
    expect(alCliente!.texto).toContain("Entrar a la videollamada: https://meet.google.com/zzz-prue-baaa");
    expect(alCliente!.texto).toContain("Te atiende: zz M1");
    expect(alCliente!.adjuntos?.[0]?.contenido).toContain(`UID:cita-${cita}@bam-nexus`);
  });

  it("administración le cambia el responsable: el cliente, quien la atiende ahora y quien la atendía", async () => {
    const r = await decidir("AT", cita, {
      accion: "confirmar",
      scheduledStart: dentroDe(4),
      attendedByUserId: x.u.L1,
      meetingPlace: "https://meet.google.com/zzz-prue-baaa"
    });
    expect(r.estado).toBe(200);
    expect(destinatarios(r.correos).sort()).toEqual(["CL", "L1", "M1"]);
    expect(r.correos.find((c) => quien(c.para) === "M1")?.asunto).toBe("Ya no atiendes la cita con zz CL");
    expect(r.correos.find((c) => quien(c.para) === "L1")?.asunto).toMatch(/^Cambió la cita con zz CL: /);
  });

  it("el cliente la cancela: solo quien la atiende, con el motivo", async () => {
    const r = await decidir("CL", cita, { accion: "cancelar", motivo: "zz Se resolvió por correo" });
    expect(r.estado).toBe(200);
    expect(destinatarios(r.correos)).toEqual(["L1"]);
    expect(r.correos[0]!.texto).toContain("Motivo: zz Se resolvió por correo");
  });

  it("BAM dice que no se puede: solo el cliente, con el motivo y para pedir otra fecha", async () => {
    const otra = (await pedir("CL2", { modality: "presencial" })).cuerpo.id;
    const r = await decidir("PM", otra, { accion: "rechazar", motivo: "zz Esa semana no hay agenda" });
    expect(r.estado).toBe(200);
    expect(destinatarios(r.correos)).toEqual(["CL2"]);
    expect(r.correos[0]!.texto).toContain("Motivo: zz Esa semana no hay agenda");
    expect(r.correos[0]!.texto).toContain("https://nexus.bam.prueba/mis-citas/nueva");
  });

  it("si el correo falla, la cita ya quedó: no se pierde ni se traba la respuesta", async () => {
    fallar = true;
    try {
      const r = await pedir("CL2", { modality: "llamada", requestedStart: dentroDe(5) });
      expect(r.estado).toBe(201);
      expect(r.correos).toEqual([]);
      const [guardada] = await (await db()).select({ estado: schema.clientAppointments.status }).from(schema.clientAppointments).where(eq(schema.clientAppointments.id, r.cuerpo.id));
      expect(guardada?.estado).toBe("solicitada");
    } finally {
      fallar = false;
    }
  });

  it("una cuenta dada de baja no recibe avisos", async () => {
    await (await db()).update(schema.userProfiles).set({ status: "inactive" }).where(eq(schema.userProfiles.id, x.u.AZ));
    const r = await pedir("CL", { requestedStart: dentroDe(6) });
    expect(destinatarios(r.correos)).not.toContain("AZ");
    expect(destinatarios(r.correos)).toContain("AT");
  });
});
