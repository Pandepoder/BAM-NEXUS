import "dotenv/config";

import crypto from "node:crypto";
import { readFile } from "node:fs/promises";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import type * as AyudantesApi from "@/lib/api-helpers";
import { esCategoriaDeAlta } from "@/lib/categorias-incidencia";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * El catálogo de la Agenda con tipos de BAM (Fase 2 del plan de limpieza, diciembre de 2026; migración 0034):
 *
 * - una base nueva ofrece Reunión con cliente, Entrega, Revisión interna, Grabación o sesión de fotos,
 *   Soporte en sitio y Llamada; los 8 tipos electorales y los perfiles de prospecto quedan archivados;
 * - la migración corre dos veces sin error y sin cambiar nada la segunda vez;
 * - archivar no borra: una actividad vieja sigue mostrando su tipo;
 * - un tipo nuevo nace en «Otro» y solo cambia a uno de los 5 departamentos de BAM u «Otro»;
 * - los perfiles de prospecto ya no se piden, no se abren y no se fusionan.
 */

const sesion: { actor: ActorContext | null } = { actor: null };
vi.mock("@/lib/api-helpers", async (importarOriginal) => {
  const original = await importarOriginal<typeof AyudantesApi>();
  return { ...original, actorFromSession: async () => sesion.actor };
});

const opciones = await import("../app/api/equipo/opciones/route");
const opcion = await import("../app/api/equipo/opciones/[id]/route");
const fusionar = await import("../app/api/equipo/opciones/[id]/fusionar/route");

const TIPOS_DE_BAM = ["Entrega", "Grabación o sesión de fotos", "Llamada", "Reunión con cliente", "Revisión interna", "Soporte en sitio"];
const TIPOS_ELECTORALES = ["apoyos", "brigada", "estructura", "evento", "incidencia", "perifoneo", "platica", "visita"];

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let x: EstructuraDePrueba;
const db = async () => (await import("@/lib/db-client")).getDatabaseClient();
const como = (p: Persona) => {
  sesion.actor = x.actor(p);
};
const pedir = (url: string, method = "GET", cuerpo?: unknown) =>
  new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {})
  });

async function listar(p: Persona, kind: string) {
  como(p);
  const r = await opciones.GET(pedir(`/api/equipo/opciones?kind=${kind}`));
  return { estado: r.status, cuerpo: await r.json() };
}
async function crear(p: Persona, cuerpo: Record<string, unknown>) {
  como(p);
  const r = await opciones.POST(pedir("/api/equipo/opciones", "POST", cuerpo));
  return { estado: r.status, cuerpo: await r.json() };
}
async function cambiar(p: Persona, id: string, cuerpo: Record<string, unknown>) {
  como(p);
  const r = await opcion.PATCH(pedir(`/api/equipo/opciones/${id}`, "PATCH", cuerpo), { params: Promise.resolve({ id }) });
  return { estado: r.status, cuerpo: await r.json() };
}

/** Las opciones del sistema, como están: para comparar antes y después de volver a correr la migración. */
async function delSistema() {
  return (await db())
    .select({
      id: schema.activityCatalogOptions.id,
      kind: schema.activityCatalogOptions.kind,
      key: schema.activityCatalogOptions.key,
      name: schema.activityCatalogOptions.name,
      categoria: schema.activityCatalogOptions.incidentCategory,
      archivada: schema.activityCatalogOptions.archivedAt
    })
    .from(schema.activityCatalogOptions)
    .where(eq(schema.activityCatalogOptions.isSystem, true))
    .orderBy(asc(schema.activityCatalogOptions.kind), asc(schema.activityCatalogOptions.key));
}

beforeAll(async () => {
  base = await crearBaseDesechable("catalogo_bam");
  x = await crearEstructuraDePrueba(await db());
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

describe("una base nueva", () => {
  it("ofrece los 6 tipos de BAM, cada uno con un departamento de BAM u «Otro»", async () => {
    const activos = (await delSistema()).filter((o) => o.kind === "type" && o.archivada === null);
    expect(activos.map((o) => o.name).sort()).toEqual(TIPOS_DE_BAM);
    for (const o of activos) expect(esCategoriaDeAlta(o.categoria), o.name).toBe(true);
    expect(activos.find((o) => o.key === "grabacion")?.categoria).toBe("multimedia");
    expect(activos.find((o) => o.key === "soporte_en_sitio")?.categoria).toBe("soporte_it");
  });

  it("archiva los 8 tipos del sistema anterior y todos los perfiles de prospecto", async () => {
    const todas = await delSistema();
    const archivadas = todas.filter((o) => o.kind === "type" && o.archivada !== null).map((o) => o.key).sort();
    expect(archivadas).toEqual(TIPOS_ELECTORALES);
    const perfiles = todas.filter((o) => o.kind === "profile");
    expect(perfiles.length).toBeGreaterThan(0);
    expect(perfiles.filter((o) => o.archivada === null)).toEqual([]);
  });

  it("la migración 0034 corre otra vez sin error y no cambia nada", async () => {
    const antes = await delSistema();
    const texto = await readFile(new URL("../../../db/migrations/0034_agenda_de_bam.sql", import.meta.url), "utf8");
    await (await db()).execute(sql.raw(texto));
    await (await db()).execute(sql.raw(texto));
    expect(await delSistema()).toEqual(antes);
  });
});

describe("lo que ofrece la Agenda", () => {
  it("a cualquiera del equipo, solo los tipos de BAM", async () => {
    for (const p of ["M1", "L1", "AT", "MA"] as const) {
      const { estado, cuerpo } = await listar(p, "type");
      expect(estado, p).toBe(200);
      expect((cuerpo.opciones as Array<{ name: string }>).map((o) => o.name).sort(), p).toEqual(TIPOS_DE_BAM);
    }
  });

  it("al administrar, las archivadas van después de las vigentes y las vigentes en su orden", async () => {
    como("MA");
    const r = await opciones.GET(pedir("/api/equipo/opciones?kind=type&archivadas=1"));
    const lista = (await r.json()).opciones as Array<{ name: string; archived: boolean }>;
    expect(lista.map((o) => o.archived)).toEqual([...Array(6).fill(false), ...Array(8).fill(true)]);
    expect(lista.slice(0, 6).map((o) => o.name)).toEqual([
      "Reunión con cliente",
      "Entrega",
      "Revisión interna",
      "Grabación o sesión de fotos",
      "Soporte en sitio",
      "Llamada"
    ]);
  });

  it("una actividad vieja sigue mostrando su tipo archivado", async () => {
    const [visita] = await (await db())
      .select({ id: schema.activityCatalogOptions.id })
      .from(schema.activityCatalogOptions)
      .where(and(eq(schema.activityCatalogOptions.key, "visita"), eq(schema.activityCatalogOptions.isSystem, true)));
    const aid = crypto.randomUUID();
    await (await db()).insert(schema.eventReports).values({
      id: aid,
      title: "zz actividad de antes",
      description: "Con un tipo del sistema anterior",
      latitude: 20.62,
      longitude: -103.24,
      category: "servicios",
      activityTypeId: visita!.id,
      createdByUserId: x.u.L1,
      assignedToUserId: x.u.L1,
      status: "active",
      eventDate: new Date()
    });
    const consulta = await import("@/lib/bitacora-consulta");
    const { resolveUserNetworkScope } = await import("@/lib/network-hierarchy");
    // En su propia agenda (la vista por omisión es «mis»).
    const pagina = await consulta.consultarBitacora(consulta.crearContexto(await resolveUserNetworkScope(x.u.L1)), consulta.leerFiltros({ vista: "todas" }));
    expect(pagina.items.find((i) => i.id === aid)?.tipo?.nombre).toBe("Visita domiciliaria");
  });
});

describe("un tipo nuevo", () => {
  it("nace en «Otro»; una categoría del sistema anterior no se acepta", async () => {
    const nuevo = await crear("AT", { kind: "type", name: "zz Taller de marca" });
    expect(nuevo.estado).toBe(201);
    expect(nuevo.cuerpo.opcion.incidentCategory).toBe("otro");
    const viejo = await crear("AT", { kind: "type", name: "zz Recorrido", incidentCategory: "bache" });
    expect(viejo.estado).toBe(400);
    expect(viejo.cuerpo.error).toMatch(/departamento/);
  });

  it("cambia a uno de los 5 departamentos de BAM u «Otro», no a una categoría del sistema anterior", async () => {
    const { cuerpo } = await crear("AT", { kind: "type", name: "zz Sesión de diseño" });
    expect((await cambiar("AT", cuerpo.opcion.id, { incidentCategory: "diseno" })).estado).toBe(200);
    expect((await cambiar("AT", cuerpo.opcion.id, { incidentCategory: "mitin" })).estado).toBe(400);
    const [fila] = await (await db())
      .select({ categoria: schema.activityCatalogOptions.incidentCategory })
      .from(schema.activityCatalogOptions)
      .where(eq(schema.activityCatalogOptions.id, cuerpo.opcion.id));
    expect(fila?.categoria).toBe("diseno");
  });
});

describe("los perfiles de prospecto", () => {
  it("ya no se piden, ni para listarlos ni para crearlos", async () => {
    expect((await listar("MA", "profile")).estado).toBe(400);
    expect((await crear("MA", { kind: "profile", name: "zz Cliente" })).estado).toBe(400);
  });

  it("no se abren ni se fusionan, aunque se conozca su id", async () => {
    const perfiles = await (await db())
      .select({ id: schema.activityCatalogOptions.id })
      .from(schema.activityCatalogOptions)
      .where(and(eq(schema.activityCatalogOptions.kind, "profile"), isNull(schema.activityCatalogOptions.createdByUserId)))
      .limit(2);
    const [uno, otro] = perfiles;
    expect((await cambiar("MA", uno!.id, { archived: false })).estado).toBe(404);
    como("MA");
    const r = await fusionar.POST(pedir(`/api/equipo/opciones/${uno!.id}/fusionar`, "POST", { destinoId: otro!.id }), { params: Promise.resolve({ id: uno!.id }) });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/no existe/);
  });
});
