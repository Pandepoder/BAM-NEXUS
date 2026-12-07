import "dotenv/config";

import crypto from "node:crypto";

import { and, eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { huellaDeTelefono, schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";
import { permissionsForRole } from "@/lib/permissions";

import { crearBaseDesechable } from "./base-desechable";

/**
 * Las rutas que usa el teléfono en el plan de experiencia sencilla, con la sesión de cada rol y contra una
 * base desechable:
 * - el aviso de teléfono repetido al escribirlo (`POST /api/crm/contacts/telefono-repetido`, con el teléfono en el
 *   cuerpo y no en la dirección), que solo dice de quién es la ficha si quien pregunta la puede ver;
 * - los mensajes del alta de ciudadano (`POST /api/crm/contacts`): en español y con el campo a corregir;
 * - el resultado que la cola del teléfono reenvía al volver la señal: el mismo cierre repetido responde lo
 *   ya hecho, y cualquier otro cierre sobre algo cerrado sigue siendo un conflicto (actividad de la Agenda).
 *
 *   L lidera B ── M, K (especialistas); LZ lidera BZ ── MZ; AT es administración y P un PM (los dos dan de alta
 *   contactos). Una sola sede (Fase 4): AT ve todas las fichas; P, todas menos las que registró administración.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const rutaTelefono = await import("../app/api/crm/contacts/telefono-repetido/route");
const rutaActividad = await import("../app/api/equipo/tareas/[id]/route");
const rutaAlta = await import("../app/api/crm/contacts/route");
const { getDatabaseClient } = await import("@/lib/db-client");

const id = (): string => crypto.randomUUID();
const db = () => getDatabaseClient();
const u = { L: id(), M: id(), K: id(), AT: id(), P: id(), LZ: id(), MZ: id() };
const ROL: Record<string, string> = { L: "especialista", M: "especialista", K: "especialista", AT: "admin", P: "pm", LZ: "especialista", MZ: "especialista" };
const c = { deM: id(), deMZ: id(), deAT: id() };
const TEL_AT = "3355550000";
const actividad = id();
const TEL_M = "3312345678";
const TEL_MZ = "3398765432";
let base: Awaited<ReturnType<typeof crearBaseDesechable>>;

function como(clave: keyof typeof u | null) {
  sesion.actor = clave
    ? createAuthenticatedActor({
        actorId: u[clave],
        roles: [ROL[clave]!],
        permissions: permissionsForRole(ROL[clave]!),
        correlationId: id(),
        authenticationMethod: "password",
        requestStartedAt: new Date()
      })
    : null;
}

const json = (url: string, method: string, cuerpo?: unknown, crudo?: string) =>
  new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(cuerpo !== undefined || crudo !== undefined ? { body: crudo ?? JSON.stringify(cuerpo) } : {})
  });

const telefono = (numero: string, crudo?: string) => rutaTelefono.POST(json("/api/crm/contacts/telefono-repetido", "POST", { telefono: numero }, crudo));
const cerrarActividad = (cuerpo: unknown) =>
  rutaActividad.PATCH(json(`/api/equipo/tareas/${actividad}`, "PATCH", cuerpo), { params: Promise.resolve({ id: actividad }) });

beforeAll(async () => {
  base = await crearBaseDesechable("rutas_sencilla");
  const roles = Object.fromEntries((await db().select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  await db().insert(schema.userProfiles).values(
    (Object.keys(u) as Array<keyof typeof u>).map((k) => ({
      id: u[k],
      email: `zz-${k.toLowerCase()}-${u[k].slice(0, 6)}@prueba.local`,
      displayName: `zz ${k}`,
      roleId: roles[ROL[k]!]!,
      status: "active",
      municipality: k.endsWith("Z") ? "Zapopan" : "Tonalá"
    }))
  );
  const B = id();
  const BZ = id();
  await db().insert(schema.teams).values([
    { id: B, name: "zz B", leaderId: u.L, municipality: "Tonalá" },
    { id: BZ, name: "zz BZ", leaderId: u.LZ, municipality: "Zapopan" }
  ]);
  await db().insert(schema.teamMembers).values([
    { teamId: B, userId: u.M },
    { teamId: B, userId: u.K },
    { teamId: BZ, userId: u.MZ }
  ]);
  await db().insert(schema.contacts).values([
    { id: c.deM, displayName: "zz ciudadano de M", createdByUserId: u.M, municipality: "Tonalá", status: "active", createdAt: new Date(), phone: TEL_M, phoneHash: huellaDeTelefono(TEL_M) },
    { id: c.deMZ, displayName: "zz ciudadano de MZ", createdByUserId: u.MZ, municipality: "Zapopan", status: "active", createdAt: new Date(), phone: TEL_MZ, phoneHash: huellaDeTelefono(TEL_MZ) },
    { id: c.deAT, displayName: "zz contacto de administración", createdByUserId: u.AT, status: "active", createdAt: new Date(), phone: TEL_AT, phoneHash: huellaDeTelefono(TEL_AT) }
  ]);
  await db().insert(schema.eventReports).values({
    id: actividad,
    title: "zz actividad para cerrar",
    description: "Prueba de cierre repetido",
    latitude: 20.62,
    longitude: -103.24,
    category: "brigada",
    createdByUserId: u.M,
    assignedToUserId: u.M,
    municipality: "Tonalá",
    status: "active"
  });
}, 180_000);

afterAll(async () => {
  sesion.actor = null;
  await base?.borrar();
});

describe("POST /api/crm/contacts/telefono-repetido", () => {
  it("el teléfono viaja en el cuerpo, nunca en la dirección: ya no hay GET", async () => {
    expect("GET" in rutaTelefono).toBe(false);
    como("AT");
    expect((await telefono("", "no es json")).status).toBe(400);
  });

  it("sin sesión 401; quien no da de alta contactos (especialista) 403", async () => {
    como(null);
    expect((await telefono(TEL_M)).status).toBe(401);
    como("M");
    expect((await telefono(TEL_M)).status).toBe(403);
  });

  it("avisa del repetido, y solo dice de quién es la ficha si quien pregunta la puede ver", async () => {
    como("AT");
    expect(await (await telefono("123")).json()).toEqual({ repetido: false });
    expect(await (await telefono("3300000000")).json()).toEqual({ repetido: false });
    // Administración (una sola sede) ve todas las fichas.
    expect(await (await telefono(TEL_M)).json()).toMatchObject({ repetido: true, contactoExistenteId: c.deM });
    expect(await (await telefono(TEL_MZ)).json()).toMatchObject({ repetido: true, contactoExistenteId: c.deMZ });
    // El PM no ve lo que registró administración: sabe que está, no de quién es.
    como("P");
    expect(await (await telefono(TEL_M)).json()).toMatchObject({ repetido: true, contactoExistenteId: c.deM });
    const ajeno = await (await telefono(TEL_AT)).json();
    expect(ajeno).toMatchObject({ repetido: true, contactoExistenteId: null });
    expect(JSON.stringify(ajeno)).not.toContain(c.deAT);
  });
});

describe("POST /api/crm/contacts: mensajes que dicen qué corregir", () => {
  const alta = (cuerpo: unknown) => rutaAlta.POST(json("/api/crm/contacts", "POST", cuerpo));

  it("quien no da de alta recibe 403 antes que la lista de lo que le falta", async () => {
    como("M");
    expect((await alta({ birthYear: 1800 })).status).toBe(403);
  });

  it("un dato mal escrito: 400 con el campo y el mensaje en español, no el de Zod en inglés", async () => {
    como("AT");
    const casos: Array<[Record<string, unknown>, string, RegExp]> = [
      [{ firstName: "zz", birthYear: 1800 }, "birthYear", /año con 4 dígitos/],
      [{ firstName: "zz", email: "sin-arroba" }, "email", /correo/],
      [{ firstName: "zz", sectionNum: "abc" }, "sectionNum", /sección son solo números/],
      [{ firstName: "zz", birthMonth: 13 }, "birthMonth", /mes del cumpleaños/]
    ];
    for (const [cuerpo, campo, mensaje] of casos) {
      const r = await alta(cuerpo);
      expect(r.status, campo).toBe(400);
      const datos = await r.json();
      expect(datos, campo).toMatchObject({ code: "datos_invalidos", campo });
      expect(datos.message, campo).toMatch(mensaje);
      expect(datos.message, campo).not.toMatch(/expected|Too small|Invalid/i);
    }
  });
});

describe("el mismo cierre reenviado por la cola del teléfono", () => {
  it("actividad de la Agenda: lo mismo, con un solo cierre en el historial y en la auditoría", async () => {
    const cuerpo = { accion: "completar", outcome: "successful", summary: "Platicamos con la familia." };
    como("M");
    expect((await cerrarActividad(cuerpo)).status).toBe(200);
    expect((await cerrarActividad(cuerpo)).status).toBe(200);
    expect((await cerrarActividad({ ...cuerpo, summary: "Otra conclusión." })).status).toBe(409);
    como("L");
    expect((await cerrarActividad(cuerpo)).status).toBe(409);

    const [a] = await db().select().from(schema.eventReports).where(eq(schema.eventReports.id, actividad));
    expect([a!.status, a!.closedByUserId, a!.outcome]).toEqual(["resolved", u.M, "successful"]);
    const cierres = await db()
      .select({ n: sql<string>`count(*)` })
      .from(schema.activityHistory)
      .where(and(eq(schema.activityHistory.eventReportId, actividad), eq(schema.activityHistory.kind, "completed")));
    expect(Number(cierres[0]!.n)).toBe(1);
    const auditoria = await db()
      .select({ n: sql<string>`count(*)` })
      .from(schema.auditLogs)
      .where(and(eq(schema.auditLogs.entityId, actividad), eq(schema.auditLogs.action, "agenda.task.complete")));
    expect(Number(auditoria[0]!.n)).toBe(1);
  });
});
