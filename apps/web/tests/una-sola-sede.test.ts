import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { schema } from "@tonala/shared/database";

import type * as ClienteDb from "@/lib/db-client";
import type * as Consulta from "@/lib/incidencias-consulta";
import type * as Invitaciones from "@/lib/invitaciones";
import type * as Jerarquia from "@/lib/network-hierarchy";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba } from "./estructura-de-prueba";

/**
 * Una sola sede (Fase 4 del plan de limpieza, diciembre de 2026): BAM trabaja desde una oficina. Nadie elige
 * sede al invitar a un administrador (migración 0037: el disparador ya no le exige municipio) y toda cuenta
 * de administración ve lo mismo que el maestro. Sustituye a las pruebas de «administración de sede» de los
 * hallazgos C y D de la auditoría del 5 de diciembre de 2026.
 */

const id = (): string => crypto.randomUUID();

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let db: ReturnType<typeof ClienteDb.getDatabaseClient>;
let alcance: typeof Jerarquia.resolveUserNetworkScope;
let invitaciones: typeof Invitaciones;
let consulta: typeof Consulta;
let x: EstructuraDePrueba;
let roles: Record<string, string>;

beforeAll(async () => {
  base = await crearBaseDesechable("sede");
  db = (await import("@/lib/db-client")).getDatabaseClient();
  alcance = (await import("@/lib/network-hierarchy")).resolveUserNetworkScope;
  invitaciones = await import("@/lib/invitaciones");
  consulta = await import("@/lib/incidencias-consulta");
  x = await crearEstructuraDePrueba(db);
  roles = Object.fromEntries((await db.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("invitar a un administrador", () => {
  const datos = (correo: string, municipio: string | null) => ({
    displayName: "zz Administración nueva",
    email: correo,
    roleId: roles.admin!,
    municipio
  });

  it("no se elige sede: la invitación se crea sin ella y la cuenta se activa viéndolo todo", async () => {
    const correo = `zz-admin-${id().slice(0, 6)}@prueba.local`;
    const r = await invitaciones.crearInvitacion(x.actor("MA"), await alcance(x.u.MA), datos(correo, null));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const activada = await invitaciones.aceptarInvitacion({ token: r.token, password: "Sede-Prueba-2026" });
    expect(activada.ok).toBe(true);

    const [cuenta] = await db
      .select({ id: schema.userProfiles.id, status: schema.userProfiles.status })
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.email, correo));
    expect(cuenta?.status).toBe("active");
    const suAlcance = await alcance(cuenta!.id);
    expect({ isAdmin: suAlcance.isAdmin, ve: suAlcance.allowedUserIds }).toEqual({ isAdmin: true, ve: null });
  });

  it("si el cuerpo trae una sede, se ignora", async () => {
    const r = await invitaciones.crearInvitacion(x.actor("MA"), await alcance(x.u.MA), datos(`zz-otra-${id().slice(0, 6)}@prueba.local`, "Ciudad Inventada"));
    expect(r.ok).toBe(true);
  });

  it("cualquier cuenta de administración invita administradores, no solo el maestro; un PM, no", async () => {
    expect((await invitaciones.crearInvitacion(x.actor("AT"), await alcance(x.u.AT), datos(`zz-at-${id().slice(0, 6)}@prueba.local`, null))).ok).toBe(true);
    const pm = id();
    await db.insert(schema.userProfiles).values({ id: pm, email: `zz-pm-${pm.slice(0, 6)}@prueba.local`, displayName: "zz PM", roleId: roles.pm!, status: "active" });
    const r = await invitaciones.crearInvitacion(x.actor("D"), await alcance(pm), datos(`zz-no-${id().slice(0, 6)}@prueba.local`, null));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(403);
  });
});

describe("lo que ve una cuenta de administración que no es el maestro", () => {
  it("todo: los pedidos de clientes, los internos de BAM y lo que levantó cualquiera", async () => {
    const cliente = id();
    await db.insert(schema.userProfiles).values({ id: cliente, email: `zz-cliente-${cliente.slice(0, 6)}@prueba.local`, displayName: "zz Cliente", roleId: roles.cliente!, status: "active" });
    const pedido = id();
    const interno = id();
    const deOtroLado = id();
    const datos = { description: "Prueba de visibilidad", status: "pendiente" as const };
    await db.insert(schema.eventReports).values([
      { ...datos, id: pedido, title: "zz Logo del cliente", category: "diseno", clientUserId: cliente, createdByUserId: cliente },
      { ...datos, id: interno, title: "zz Servidor de correo", category: "soporte_it", createdByUserId: x.u.MA },
      { ...datos, id: deOtroLado, title: "zz Lo levantó alguien de otra oficina", category: "otro", createdByUserId: x.u.L3, latitude: 20.7, longitude: -103.4 }
    ]);

    for (const quien of ["AT", "AZ", "MA"] as const) {
      const visibles = new Set(
        (await db.select({ id: schema.eventReports.id }).from(schema.eventReports).where(consulta.condicionDeIncidencias(await alcance(x.u[quien]), "todas"))).map((f) => f.id)
      );
      expect({ quien, pedido: visibles.has(pedido), interno: visibles.has(interno), deOtroLado: visibles.has(deOtroLado) }).toEqual({
        quien,
        pedido: true,
        interno: true,
        deOtroLado: true
      });
    }
  });
});
