import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createAuthenticatedActor, type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";
import { permissionsForRole } from "@/lib/permissions";

import { crearBaseDesechable } from "./base-desechable";

/**
 * El tablero de /admin-equipos y la API de integrantes, contra una base desechable. El tablero solo debe
 * ofrecer lo que la API acepta. Desde la Fase 4 del plan de limpieza (una sola sede, permisos por persona):
 *
 * - administración, cualquiera: todos los equipos y toda la gente de BAM, nunca un cliente;
 * - el PM, solo si administración le encendió «Editar equipos»: todos los equipos y la gente que ve;
 * - liderar un equipo ya no da permiso sobre él.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const integrantes = await import("../app/api/admin/teams/[id]/members/route");
const { getDatabaseClient } = await import("@/lib/db-client");
const { tableroDeEquipos, permisoSobreIntegrantes, motivoParaNoSumar } = await import("@/lib/integrantes-equipo");
const { resolveUserNetworkScope } = await import("@/lib/network-hierarchy");

const id = (): string => crypto.randomUUID();
const db = () => getDatabaseClient();
const u = { A: id(), P: id(), PE: id(), L: id(), B: id(), C: id() };
const equipo = { T: id(), T2: id() };
let maestro = "";
let base: Awaited<ReturnType<typeof crearBaseDesechable>>;

function como(userId: string, rol: string, esMaestro = false) {
  sesion.actor = createAuthenticatedActor({
    actorId: userId,
    roles: esMaestro ? [rol, "master_admin"] : [rol],
    permissions: permissionsForRole(rol),
    correlationId: id(),
    authenticationMethod: "password",
    requestStartedAt: new Date()
  });
}
const sumar = async (teamId: string, userId: string) =>
  (await integrantes.POST(new NextRequest(`http://localhost/api/admin/teams/${teamId}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) }), { params: Promise.resolve({ id: teamId }) })).status;
const quitar = async (teamId: string, userId: string) =>
  (await integrantes.DELETE(new NextRequest(`http://localhost/api/admin/teams/${teamId}/members?userId=${userId}`, { method: "DELETE" }), { params: Promise.resolve({ id: teamId }) })).status;

beforeAll(async () => {
  base = await crearBaseDesechable("tablero");
  const roles = Object.fromEntries((await db().select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  const persona = (pid: string, nombre: string, rol: string, editaEquipos = false) => ({
    id: pid,
    email: `zz-${nombre}-${pid.slice(0, 6)}@prueba.local`,
    displayName: `zz-${nombre}`,
    roleId: roles[rol]!,
    status: "active",
    canEditTeams: editaEquipos
  });
  await db().insert(schema.userProfiles).values([
    persona(u.A, "admin", "admin"),
    persona(u.P, "pm-sin-permiso", "pm"),
    persona(u.PE, "pm-con-permiso", "pm", true),
    persona(u.L, "lider", "especialista"),
    persona(u.B, "especialista", "especialista"),
    persona(u.C, "cliente", "cliente")
  ]);
  await db().insert(schema.teams).values([
    { id: equipo.T, name: "zz-Equipo T", leaderId: u.L },
    { id: equipo.T2, name: "zz-Equipo T2", leaderId: u.L }
  ]);
  const [m] = await db().select({ id: schema.userProfiles.id }).from(schema.userProfiles).where(eq(schema.userProfiles.isMasterAdmin, true));
  if (!m) throw new Error("La semilla debía dejar un administrador maestro");
  maestro = m.id;
}, 180_000);

afterAll(async () => {
  sesion.actor = null;
  await base?.borrar();
});

const nuestros = (ids: string[]) => ids.filter((x) => Object.values(u).includes(x) || Object.values(equipo).includes(x)).sort();

describe("tablero de equipos", () => {
  it("administración (una sola sede): todos los equipos y toda la gente de BAM, sin clientes", async () => {
    const t = await tableroDeEquipos(await resolveUserNetworkScope(u.A));
    expect(nuestros(t.columnas.map((c) => c.id))).toEqual([equipo.T, equipo.T2].sort());
    const disponibles = t.disponibles.map((p) => p.id);
    expect(disponibles).toEqual(expect.arrayContaining([u.P, u.PE, u.L, u.B]));
    expect(disponibles).not.toContain(u.C);
    expect(t.disponibles.find((p) => p.id === u.L)!.equipos).toBe(2); // al frente de T y de T2
  });

  it("el PM sin «Editar equipos» no gestiona ninguno; con el permiso, todos y la gente que ve", async () => {
    expect(await tableroDeEquipos(await resolveUserNetworkScope(u.P))).toEqual({ columnas: [], disponibles: [] });
    const t = await tableroDeEquipos(await resolveUserNetworkScope(u.PE));
    expect(nuestros(t.columnas.map((c) => c.id))).toEqual([equipo.T, equipo.T2].sort());
    const disponibles = t.disponibles.map((p) => p.id);
    expect(disponibles).toEqual(expect.arrayContaining([u.L, u.B, u.P]));
    expect(disponibles).not.toContain(u.C);
    expect(disponibles).not.toContain(u.A); // el PM no ve a administración
  });

  it("liderar un equipo ya no da permiso sobre él", async () => {
    const scope = await resolveUserNetworkScope(u.L);
    expect(await tableroDeEquipos(scope)).toEqual({ columnas: [], disponibles: [] });
    expect((await permisoSobreIntegrantes(u.L, equipo.T, scope)).ok).toBe(false);
  });

  it("todo lo que ofrece el tablero lo acepta la API, y nada más", async () => {
    for (const actorId of [u.A, u.PE, maestro]) {
      const scope = await resolveUserNetworkScope(actorId);
      const t = await tableroDeEquipos(scope);
      const ofrecidos = new Set(t.disponibles.map((p) => p.id));
      for (const col of t.columnas.filter((c) => Object.values(equipo).includes(c.id))) {
        const permiso = await permisoSobreIntegrantes(actorId, col.id, scope);
        expect(permiso.ok).toBe(true);
        for (const persona of Object.values(u)) {
          const motivo = await motivoParaNoSumar(permiso, persona);
          expect({ actorId, persona, acepta: motivo === null }).toEqual({ actorId, persona, acepta: ofrecidos.has(persona) });
        }
      }
    }
  });
});

describe("API de integrantes", () => {
  it("el líder ya no suma ni quita en su equipo", async () => {
    como(u.L, "especialista");
    expect(await sumar(equipo.T, u.B)).toBe(403);
    expect(await quitar(equipo.T, u.L)).toBe(403);
  });

  it("el PM: sin el permiso, 403; con él, suma y quita, pero nunca a un cliente", async () => {
    como(u.P, "pm");
    expect(await sumar(equipo.T, u.B)).toBe(403);
    como(u.PE, "pm");
    expect(await sumar(equipo.T, u.C)).toBe(403);
    expect(await sumar(equipo.T, u.B)).toBe(200);
    expect(await sumar(equipo.T, u.B)).toBe(400); // ya es integrante
    expect(await quitar(equipo.T, u.B)).toBe(200);
  });

  it("administración suma a cualquiera de BAM en cualquier equipo; a un cliente, no", async () => {
    como(u.A, "admin");
    expect(await sumar(equipo.T, u.C)).toBe(403);
    expect(await sumar(equipo.T2, u.B)).toBe(200);
    // Sumar no saca de otro equipo: queda en los dos.
    expect(await sumar(equipo.T, u.B)).toBe(200);
    const filas = await db().select().from(schema.teamMembers).where(eq(schema.teamMembers.userId, u.B));
    expect(filas.map((f) => f.teamId).sort()).toEqual([equipo.T, equipo.T2].sort());
    expect(await quitar(equipo.T, u.B)).toBe(200);
    expect(await quitar(equipo.T2, u.B)).toBe(200);
  });

  it("el maestro suma a cualquiera de BAM en cualquier equipo", async () => {
    como(maestro, "admin", true);
    expect(await sumar(equipo.T2, u.P)).toBe(200);
    expect(await quitar(equipo.T2, u.P)).toBe(200);
  });
});
