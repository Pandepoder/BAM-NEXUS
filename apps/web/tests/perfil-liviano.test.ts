import "dotenv/config";

import crypto from "node:crypto";

import React from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { schema } from "@tonala/shared/database";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * El perfil (Fase 3 del plan de limpieza): la carga de pedidos de una persona (abiertos por estado, los 20 más
 * urgentes, cuántos cerrados; los de un cliente, los que pidió), sus 30 últimas actividades de la Agenda con los
 * totales contados en la base, todo recortado a lo que quien mira puede ver; quién abre qué perfil; y
 * «Registrados por…» del Directorio (`?registro=`: solo personas cuyo perfil se puede abrir; uno ajeno se ignora
 * sin decir si existe).
 */

// La página del Directorio se llama directo y devuelve JSX: en estas pruebas se compila con `React` global.
Object.assign(globalThis, { React });

const sesion: { userId: string; roleKey: string } = { userId: "", roleKey: "" };
vi.mock("@/lib/session-server", () => ({ getServerSession: async () => sesion }));

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const alcanceDe = async (userId: string) => (await import("@/lib/network-hierarchy")).resolveUserNetworkScope(userId);
const alcance = (p: Persona) => alcanceDe(x.u[p]);
const id = () => crypto.randomUUID();
const cliente = id();
const otroCliente = id();

// Los pedidos abiertos de L1, por estado y prioridad (en el orden en que se insertan: del más antiguo al más nuevo).
const ABIERTOS: Array<[string, string]> = [
  ...Array.from({ length: 5 }, () => ["pendiente", "media"] as [string, string]),
  ...Array.from({ length: 6 }, () => ["active", "baja"] as [string, string]),
  ...Array.from({ length: 8 }, () => ["in_progress", "media"] as [string, string]),
  ...Array.from({ length: 4 }, () => ["en_revision", "media"] as [string, string])
];
// Los urgentes y altos, los más nuevos: aun así van primero.
ABIERTOS[20] = ["en_revision", "urgente"];
ABIERTOS[21] = ["en_revision", "urgente"];
ABIERTOS[22] = ["en_revision", "alta"];
ABIERTOS[17] = ["in_progress", "alta"];
ABIERTOS[3] = ["pendiente", "alta"];

beforeAll(async () => {
  base = await crearBaseDesechable("perfil");
  x = await crearEstructuraDePrueba(await db());
  const d = await db();
  const roles = Object.fromEntries((await d.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  await d.insert(schema.userProfiles).values([
    { id: cliente, email: `zz-cliente-${cliente.slice(0, 6)}@prueba.local`, displayName: "zz Cliente", roleId: roles.cliente!, status: "active" },
    { id: otroCliente, email: `zz-otro-${otroCliente.slice(0, 6)}@prueba.local`, displayName: "zz Otro cliente", roleId: roles.cliente!, status: "active" }
  ]);

  // Pedidos del cliente: 23 abiertos y 4 cerrados asignados a L1, y 2 abiertos asignados a L2.
  const ahora = Date.now();
  const pedido = (i: number, status: string, priority: string, asignado: string) => ({
    id: id(),
    ticketCode: `ZZ-${String(i).padStart(4, "0")}`,
    title: `zz Pedido ${String(i).padStart(2, "0")}`,
    description: "Prueba del perfil",
    category: "diseno",
    clientUserId: cliente,
    createdByUserId: cliente,
    assignedToUserId: asignado,
    status,
    priority,
    createdAt: new Date(ahora - (100 - i) * 60_000)
  });
  await d.insert(schema.eventReports).values([
    ...ABIERTOS.map(([estado, prioridad], i) => pedido(i, estado, prioridad, x.u.L1)),
    ...["resolved", "resolved", "resolved", "rechazada"].map((estado, i) => pedido(30 + i, estado, "media", x.u.L1)),
    pedido(40, "in_progress", "urgente", x.u.L2),
    pedido(41, "pendiente", "media", x.u.L2)
  ]);

  // 35 actividades de la Agenda de L1 (no son pedidos): 3 canceladas, 16 hechas y 16 por hacer.
  const [tipo] = await d
    .insert(schema.activityCatalogOptions)
    .values({ kind: "type", key: `zz-${id().slice(0, 6)}`, name: "zz Junta de seguimiento", normalizedName: `zz junta ${id().slice(0, 6)}`, createdByUserId: x.u.MA })
    .returning({ id: schema.activityCatalogOptions.id });
  await d.insert(schema.eventReports).values(
    Array.from({ length: 35 }, (_, i) => ({
      id: id(),
      title: `zz Actividad ${i}`,
      description: "Prueba del perfil",
      category: "brigada",
      activityTypeId: tipo!.id,
      createdByUserId: x.u.L1,
      assignedToUserId: x.u.L1,
      locationText: i === 0 ? "zz Oficina de BAM" : null,
      status: i < 3 ? "cancelada" : i % 2 ? "resolved" : "active",
      eventDate: new Date(ahora - i * 3_600_000)
    }))
  );

  // Ciudadanos para «Registrados por…» del Directorio: 25 del líder L1, 3 de M3 (otra brigada) y uno dado de baja.
  await d.insert(schema.contacts).values([
    ...Array.from({ length: 25 }, (_, i) => ({
      id: id(),
      displayName: `zz Ciudadano ${String(i).padStart(2, "0")}`,
      status: "active",
      createdByUserId: x.u.L1,
      municipality: "Tonalá",
      createdAt: new Date(ahora - i * 60_000)
    })),
    ...[1, 2, 3].map((i) => ({ id: id(), displayName: `zz De M3 ${i}`, status: "active", createdByUserId: x.u.M3, municipality: "Tonalá", createdAt: new Date() })),
    { id: id(), displayName: "zz Dado de baja", status: "inactive", createdByUserId: x.u.L1, municipality: "Tonalá", createdAt: new Date() }
  ]);
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("la carga de pedidos en el perfil", () => {
  it("de alguien de BAM: sus asignados abiertos por estado, los 20 más urgentes y cuántos cerrados", async () => {
    const { datosDelPerfil } = await import("@/lib/perfil");
    const { pedidos } = await datosDelPerfil(await alcance("MA"), { id: x.u.L1, esCliente: false });
    expect(pedidos).toMatchObject({ abiertos: 23, prioritarios: 5, cerrados: 4 });
    // En el orden del recorrido de un pedido, sin las actividades de la Agenda ni lo asignado a otros.
    expect(pedidos.porEstado).toEqual([
      { estado: "pendiente", cantidad: 5 },
      { estado: "active", cantidad: 6 },
      { estado: "in_progress", cantidad: 8 },
      { estado: "en_revision", cantidad: 4 }
    ]);
    expect(pedidos.lista).toHaveLength(20);
    // Primero lo urgente y lo alto; a igual prioridad, lo más antiguo.
    expect(pedidos.lista.slice(0, 5).map((p) => p.title)).toEqual(["zz Pedido 20", "zz Pedido 21", "zz Pedido 03", "zz Pedido 17", "zz Pedido 22"]);
    expect(pedidos.lista[0]).toMatchObject({ folio: "ZZ-0020", status: "en_revision", priority: "urgente", otraPersona: "zz Cliente" });
    expect(pedidos.lista.every((p) => !["resolved", "rechazada"].includes(p.status))).toBe(true);
  });

  it("de un cliente: los que pidió, con quién los atiende; sin Agenda", async () => {
    const { datosDelPerfil } = await import("@/lib/perfil");
    const p = await datosDelPerfil(await alcanceDe(cliente), { id: cliente, esCliente: true });
    expect(p.pedidos).toMatchObject({ abiertos: 25, prioritarios: 6, cerrados: 4 });
    expect(p.pedidos.lista[0]).toMatchObject({ title: "zz Pedido 20", otraPersona: "zz L1" });
    expect(p.pedidos.lista.some((f) => f.otraPersona === "zz L2")).toBe(true);
    expect(p.actividades).toEqual([]);
    expect(p.resumenActividades).toEqual({ total: 0, hechas: 0, canceladas: 0, porTipo: [] });
  });

  it("recortado a lo que quien mira ve: arriba de L1 sí, un integrante de su equipo y otro cliente no", async () => {
    const { datosDelPerfil } = await import("@/lib/perfil");
    const deL1 = { id: x.u.L1, esCliente: false };
    expect((await datosDelPerfil(await alcance("D"), deL1)).pedidos.abiertos).toBe(23);
    expect((await datosDelPerfil(await alcance("AT"), deL1)).pedidos.abiertos).toBe(23);
    expect((await datosDelPerfil(await alcance("M1"), deL1)).pedidos.abiertos).toBe(0);
    const ajeno = await datosDelPerfil(await alcanceDe(otroCliente), { id: cliente, esCliente: true });
    expect(ajeno.pedidos).toMatchObject({ abiertos: 0, cerrados: 0, lista: [] });
  });
});

describe("la Agenda en el perfil", () => {
  it("sus 30 actividades más recientes con el tipo de la Agenda, y los totales de todas", async () => {
    const { datosDelPerfil } = await import("@/lib/perfil");
    const p = await datosDelPerfil(await alcance("L1"), { id: x.u.L1, esCliente: false });
    expect(p.actividades).toHaveLength(30);
    expect(new Set(p.actividades.map((a) => a.tipo))).toEqual(new Set(["zz Junta de seguimiento"]));
    expect(p.actividades[0]).toMatchObject({ title: "zz Actividad 0", status: "cancelada", hecha: false, location: "zz Oficina de BAM" });
    expect(p.actividades[3]).toMatchObject({ title: "zz Actividad 3", hecha: true });
    expect(p.resumenActividades).toEqual({ total: 35, hechas: 16, canceladas: 3, porTipo: [{ tipo: "zz Junta de seguimiento", cantidad: 35 }] });
    // Los pedidos no son actividades.
    expect(p.actividades.some((a) => a.title.startsWith("zz Pedido"))).toBe(false);
  });
});

describe("quién abre qué perfil (§4.6)", () => {
  it("el propio, su estructura y administración (una sola sede: cualquier cuenta); nadie más", async () => {
    const { puedeVerPerfil } = await import("@/lib/perfil");
    const casos: Array<[Persona, Persona, boolean]> = [
      ["L1", "L1", true],
      ["D", "L1", true],
      ["AT", "L1", true],
      ["MA", "L1", true],
      ["AZ", "L1", true],
      ["L2", "L1", false],
      ["DB", "L1", false],
      ["M1", "L1", false],
      // Compartir brigada ya no abre el perfil del líder (el capturista que veía a sus compañeros salió en la Fase 1).
      ["K1", "L1", false]
    ];
    for (const [quien, de, puede] of casos) expect(await puedeVerPerfil(await alcance(quien), x.u[de]), `${quien} → ${de}`).toBe(puede);
  });
});

describe("Directorio «Registrados por…» (`?registro=`)", () => {
  const directorio = async (p: Persona, registro?: string) => {
    sesion.userId = x.u[p];
    sesion.roleKey = x.rol(p);
    const { default: Pagina } = await import("../app/(shell)/crm/contacts/page");
    const el = await Pagina({ searchParams: Promise.resolve(registro === undefined ? {} : { registro }) });
    const { inicial } = el.props as { inicial: { total: number; registro: { id: string; nombre: string } | null; filas: Array<{ displayName: string }> } };
    return { totalCount: inicial.total, registro: inicial.registro, contactsList: inicial.filas };
  };

  it("con una persona de su estructura, filtra a lo que registró y dice quién", async () => {
    const r = await directorio("D", x.u.L1);
    expect(r.registro).toEqual({ id: x.u.L1, nombre: "zz L1" });
    expect(r.totalCount).toBe(25);
    expect(r.contactsList.every((c) => c.displayName.startsWith("zz Ciudadano"))).toBe(true);
  });

  it("una persona ajena o un id inventado se ignoran: el mismo directorio que sin filtro, sin decir si existe", async () => {
    const sinFiltro = await directorio("L2");
    for (const pedido of [x.u.L1, id(), "no-es-un-id"]) {
      const r = await directorio("L2", pedido);
      expect(r.registro, pedido).toBeNull();
      expect(r.totalCount, pedido).toBe(sinFiltro.totalCount);
    }
  });

  it("su propio id también sirve", async () => {
    expect((await directorio("L1", x.u.L1)).totalCount).toBe(25);
  });
});
