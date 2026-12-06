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
 * Hallazgos C y D de la auditoría del 5 de diciembre de 2026:
 * - D: el maestro invita a un administrador y este no podía activar su cuenta (el disparador de la 0023 no
 *   deja un administrador activo en General). Ahora la invitación de administración exige sede.
 * - C: un administrador que no es el maestro veía 0 tickets: los pedidos de clientes y los internos de los
 *   departamentos de BAM no tienen municipio. Ahora los ve (y los avisos de campo siguen recortados a su sede).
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

describe("invitar a un administrador (D)", () => {
  const datos = (correo: string, municipio: string | null) => ({
    displayName: "zz Administración de sede",
    email: correo,
    roleId: roles.admin!,
    municipio
  });

  it("sin sede no se crea la invitación: la cuenta no podría activarse", async () => {
    const r = await invitaciones.crearInvitacion(x.actor("MA"), await alcance(x.u.MA), datos(`zz-sin-sede-${id().slice(0, 6)}@prueba.local`, null));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("Elige la sede del nuevo administrador.");
  });

  it("una sede fuera del catálogo se rechaza", async () => {
    const r = await invitaciones.crearInvitacion(x.actor("MA"), await alcance(x.u.MA), datos(`zz-otra-${id().slice(0, 6)}@prueba.local`, "Ciudad Inventada"));
    expect(r.ok).toBe(false);
  });

  it("con sede, la cuenta se activa y queda gobernando esa sede", async () => {
    const correo = `zz-sede-${id().slice(0, 6)}@prueba.local`;
    const r = await invitaciones.crearInvitacion(x.actor("MA"), await alcance(x.u.MA), datos(correo, "Tonalá"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const activada = await invitaciones.aceptarInvitacion({ token: r.token, password: "Sede-Prueba-2026" });
    expect(activada.ok).toBe(true);

    const [cuenta] = await db
      .select({ status: schema.userProfiles.status, municipio: schema.municipalities.name, tipo: schema.municipalities.kind })
      .from(schema.userProfiles)
      .innerJoin(schema.municipalities, eq(schema.userProfiles.municipalityId, schema.municipalities.id))
      .where(eq(schema.userProfiles.email, correo));
    expect(cuenta).toEqual({ status: "active", municipio: "Tonalá", tipo: "municipio" });
  });
});

describe("lo que ve un administrador de sede (C)", () => {
  it("ve los pedidos de clientes y los internos de BAM, pero no los avisos de campo de otra sede", async () => {
    const cliente = id();
    await db.insert(schema.userProfiles).values({ id: cliente, email: `zz-cliente-${cliente.slice(0, 6)}@prueba.local`, displayName: "zz Cliente", roleId: roles.cliente!, status: "active" });
    const pedido = id();
    const interno = id();
    const avisoDeZapopan = id();
    const base = { description: "Prueba de visibilidad", status: "pendiente" as const };
    await db.insert(schema.eventReports).values([
      { ...base, id: pedido, title: "zz Logo del cliente", category: "diseno", clientUserId: cliente, createdByUserId: cliente },
      { ...base, id: interno, title: "zz Servidor de correo", category: "soporte_it", createdByUserId: x.u.MA },
      { ...base, id: avisoDeZapopan, title: "zz Bache en Zapopan", category: "bache", createdByUserId: x.u.L3, latitude: 20.7, longitude: -103.4 }
    ]);

    const visibles = new Set(
      (await db.select({ id: schema.eventReports.id }).from(schema.eventReports).where(consulta.condicionDeIncidencias(await alcance(x.u.AT), "todas"))).map((f) => f.id)
    );
    expect(visibles.has(pedido)).toBe(true);
    expect(visibles.has(interno)).toBe(true);
    expect(visibles.has(avisoDeZapopan)).toBe(false);
  });
});
