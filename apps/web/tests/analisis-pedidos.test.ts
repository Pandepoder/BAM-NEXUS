import "dotenv/config";

import crypto from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { puedeAbrir } from "@tonala/ui";
import { schema } from "@tonala/shared/database";

import type * as Analisis from "@/lib/analisis-pedidos";
import { direccionDeCliente, type FiltroDeClientes } from "@/lib/analisis-textos";
import type * as ClienteDb from "@/lib/db-client";
import type * as Consulta from "@/lib/incidencias-consulta";
import { direccionDeCorte, leerFiltrosDeIncidencias } from "@/lib/incidencias-filtros";
import type * as Jerarquia from "@/lib/network-hierarchy";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * Las cifras de Análisis y Clientes, una por una, en sus bordes. «Ahora» es el jueves 15 de octubre de 2026 a
 * mediodía en Ciudad de México. Las cuatro semanas del periodo empiezan los lunes 21 y 28 de septiembre y 5 y 12
 * de octubre, siempre a las 06:00Z.
 */

const id = (): string => crypto.randomUUID();
const AHORA = new Date("2026-10-15T18:00:00Z");
const pm = id();
const vacio = id();
const acme = id();
const beta = id();

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let db: ReturnType<typeof ClienteDb.getDatabaseClient>;
let alcance: typeof Jerarquia.resolveUserNetworkScope;
let consulta: typeof Consulta;
let analisis: typeof Analisis;
let x: EstructuraDePrueba;

const CIERRES: Record<string, string> = { resolved: "completed", rechazada: "cancelled" };
type Pedido = { creado: string; estado?: string; vence?: string; pasos?: Array<[string, string]>; extra?: Partial<typeof schema.eventReports.$inferInsert> };

beforeAll(async () => {
  base = await crearBaseDesechable("analisis");
  db = (await import("@/lib/db-client")).getDatabaseClient();
  alcance = (await import("@/lib/network-hierarchy")).resolveUserNetworkScope;
  consulta = await import("@/lib/incidencias-consulta");
  analisis = await import("@/lib/analisis-pedidos");
  x = await crearEstructuraDePrueba(db);

  const roles = Object.fromEntries((await db.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  const cuenta = (uid: string, rol: string, nombre: string, companyName: string | null = null) => ({
    id: uid, email: `zz-${uid.slice(0, 8)}@prueba.local`, displayName: nombre, companyName, roleId: roles[rol]!, status: "active"
  });
  await db.insert(schema.userProfiles).values([
    cuenta(pm, "pm", "zz PM"), cuenta(vacio, "especialista", "zz Sin equipo"),
    // El nombre es el de la empresa; si está en blanco, el de la persona.
    cuenta(acme, "cliente", "zz Ana", "zz Acme"), cuenta(beta, "cliente", "zz Beta", "  ")
  ]);
  const [tipo] = await db
    .insert(schema.activityCatalogOptions)
    .values({ kind: "type", key: `zz-${id().slice(0, 6)}`, name: "zz Tipo", normalizedName: `zz tipo ${id().slice(0, 6)}`, createdByUserId: x.u.MA })
    .returning({ id: schema.activityCatalogOptions.id });

  const B = { clientUserId: beta };
  const pedidos: Record<string, Pedido> = {
    // El primer instante del periodo y el último de antes; lo mismo un periodo atrás.
    primeroDelPeriodo: { creado: "2026-09-21T06:00:00Z" },
    ultimoDeAntes: { creado: "2026-09-21T05:59:59Z" },
    primeroDeAntes: { creado: "2026-08-24T06:00:00Z", extra: B },
    muyAntes: { creado: "2026-08-24T05:59:59Z", extra: { ...B, category: "fuga_agua" } },

    // BAM lo envió en el último segundo del día comprometido; el cliente tardó tres días en aprobarlo.
    enviadoJusto: { creado: "2026-09-30T18:00:00Z", estado: "resolved", vence: "2026-10-02T18:00:00Z", pasos: [["en_revision", "2026-10-03T05:59:59Z"], ["resolved", "2026-10-06T18:00:00Z"]] },
    // Un segundo después: tarde. Se aprobó en el primer instante del lunes 5.
    enviadoTarde: { creado: "2026-09-30T18:00:00Z", estado: "resolved", vence: "2026-10-02T18:00:00Z", pasos: [["en_revision", "2026-10-03T06:00:00Z"], ["resolved", "2026-10-05T06:00:00Z"]] },
    // Sin pasar por revisión, en el último instante del domingo 11. Llegó el 30 de septiembre por la noche.
    sinRevision: { creado: "2026-10-01T05:30:00Z", estado: "resolved", vence: "2026-10-13T18:00:00Z", pasos: [["resolved", "2026-10-12T05:59:59Z"]] },
    // La primera versión llegó a tiempo; la que se aprobó, no.
    segundaVersion: {
      creado: "2026-10-01T18:00:00Z", estado: "resolved", vence: "2026-10-07T18:00:00Z",
      pasos: [["en_revision", "2026-10-06T18:00:00Z"], ["cambios_solicitados", "2026-10-07T18:00:00Z"], ["en_revision", "2026-10-09T18:00:00Z"], ["resolved", "2026-10-10T18:00:00Z"]]
    },

    vencidoAbierto: { creado: "2026-10-08T18:00:00Z", estado: "in_progress", vence: "2026-10-14T18:00:00Z", extra: { category: "programacion" } },
    venceHoy: { creado: "2026-10-08T18:00:00Z", vence: "2026-10-15T06:00:00Z", extra: B },
    enRevisionVencido: { creado: "2026-10-08T18:00:00Z", estado: "en_revision", vence: "2026-10-13T18:00:00Z", pasos: [["en_revision", "2026-10-12T18:00:00Z"]], extra: B },
    // Entregado y reabierto: sigue abierto.
    reabierto: { creado: "2026-10-02T18:00:00Z", estado: "in_progress", vence: "2026-10-20T18:00:00Z", pasos: [["resolved", "2026-10-05T18:00:00Z"], ["in_progress", "2026-10-08T18:00:00Z"]] },
    // Entregado, reabierto y vuelto a entregar en el primer instante del lunes 12: vale la última entrega.
    reentregado: { creado: "2026-10-05T18:00:00Z", estado: "resolved", pasos: [["resolved", "2026-10-07T18:00:00Z"], ["in_progress", "2026-10-08T18:00:00Z"], ["resolved", "2026-10-12T06:00:00Z"]], extra: B },

    // Archivar no mueve la fecha: el primero se entregó antes del periodo y el segundo, dentro.
    archivadoDeAntes: { creado: "2026-09-15T18:00:00Z", estado: "archived", vence: "2026-09-18T18:00:00Z", pasos: [["resolved", "2026-09-20T18:00:00Z"], ["archived", "2026-10-14T18:00:00Z"]], extra: B },
    archivadoDentro: { creado: "2026-10-12T18:00:00Z", estado: "archived", vence: "2026-10-13T18:00:00Z", pasos: [["resolved", "2026-10-13T20:00:00Z"], ["archived", "2026-10-14T18:00:00Z"]], extra: B },
    archivadoSinEntregar: { creado: "2026-10-08T18:00:00Z", estado: "archived", vence: "2026-10-13T18:00:00Z", pasos: [["archived", "2026-10-14T18:00:00Z"]], extra: B },
    rechazado: { creado: "2026-10-08T18:00:00Z", estado: "rechazada", vence: "2026-10-13T18:00:00Z", pasos: [["rechazada", "2026-10-13T18:00:00Z"]], extra: B },
    rechazadoYArchivado: { creado: "2026-09-15T18:00:00Z", estado: "archived", pasos: [["rechazada", "2026-09-20T18:00:00Z"], ["archived", "2026-10-14T18:00:00Z"]], extra: B },
    sinHistorial: { creado: "2026-10-08T18:00:00Z", estado: "resolved", vence: "2026-10-13T18:00:00Z", extra: B },

    interno: { creado: "2026-10-08T18:00:00Z", vence: "2026-10-10T18:00:00Z", extra: { clientUserId: null } },
    deOtraCascada: { creado: "2026-10-08T18:00:00Z", vence: "2026-10-10T18:00:00Z", extra: { ...B, createdByUserId: x.u.L4 } },
    // De la Agenda: nunca cuenta como pedido.
    actividad: { creado: "2026-10-08T18:00:00Z", estado: "resolved", vence: "2026-10-10T18:00:00Z", pasos: [["resolved", "2026-10-13T18:00:00Z"]], extra: { activityTypeId: tipo!.id, clientUserId: null } }
  };
  const conId = Object.entries(pedidos).map(([nombre, p]) => ({ nombre, id: id(), ...p }));
  await db.insert(schema.eventReports).values(
    conId.map((p) => ({
      id: p.id, title: `zz ${p.nombre}`, description: "Prueba de Análisis", category: "diseno", createdByUserId: x.u.L1, clientUserId: acme,
      status: p.estado ?? "active", createdAt: new Date(p.creado), dueAt: p.vence ? new Date(p.vence) : null,
      // La fecha de cierre dice «ahora» en todos: las cifras no deben mirarla.
      ...(["resolved", "archived", "rechazada"].includes(p.estado ?? "") ? { closedAt: AHORA, closedByUserId: x.u.L1 } : {}),
      ...p.extra
    }))
  );
  await db.insert(schema.activityHistory).values(
    conId.flatMap((p) => [
      { eventReportId: p.id, actorUserId: x.u.L1, kind: "created", createdAt: new Date(p.creado) },
      ...(p.pasos ?? []).map(([toStatus, cuando]) => ({ eventReportId: p.id, actorUserId: x.u.L1, kind: CIERRES[toStatus] ?? "edited", data: { toStatus }, createdAt: new Date(cuando) }))
    ])
  );
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

const de = async (persona: Persona | { id: string }) => alcance(typeof persona === "string" ? x.u[persona] : persona.id);
const deTodo = async (semanas = 4) => analisis.analisisDePedidos(await de("MA"), semanas, AHORA);
/** Lo que enseña la bandeja al abrir una dirección. */
const lista = async (quien: Persona | { id: string }, direccion: string) =>
  consulta.consultarIncidencias(await de(quien), leerFiltrosDeIncidencias(Object.fromEntries(new URLSearchParams(direccion.split("?")[1]))), AHORA);
const titulos = async (direccion: string) => (await lista("MA", direccion)).filas.map((i) => i.titulo.slice(3)).sort();

describe("cifras de Análisis", () => {
  it("recibidos: desde el lunes a medianoche de Ciudad de México, y el periodo anterior igual de largo", async () => {
    const a = await deTodo();
    expect(a.recibidos).toBe(16);
    expect(a.recibidosAntes).toBe(4);
    expect(a.total).toBe(21);
  });

  it("cerrados: por el día en que salieron de la bandeja, no por cuándo se archivaron", async () => {
    const a = await deTodo();
    expect(a.cerrados).toBe(8);
    // Sin el rechazado ni el archivado sin entregar.
    expect(a.entregados).toBe(6);
    expect(await titulos(direccionDeCorte("cerrados", 4))).toEqual(["archivadoDentro", "archivadoSinEntregar", "enviadoJusto", "enviadoTarde", "rechazado", "reentregado", "segundaVersion", "sinRevision"]);
  });

  it("a tiempo: vale el día en que BAM envió la versión aprobada, no el día en que el cliente la aprobó", async () => {
    expect((await deTodo()).puntualidad).toEqual({ aTiempo: 3, tarde: 5 });
    // Sin rechazados, sin archivados sin entregar, sin lo que vence hoy, sin lo que espera al cliente y sin lo que no tiene historial.
    expect(await titulos(direccionDeCorte("tarde", 4))).toEqual(["deOtraCascada", "enviadoTarde", "interno", "segundaVersion", "vencidoAbierto"]);
  });

  it("días para entregar: la mediana de días de calendario, también cuando cae a la mitad", async () => {
    // 1, 5, 6, 7, 9 y 11 días.
    expect((await deTodo()).medianaDeDias).toBe(6.5);
  });

  it("cerrados sin historial: se cuentan aparte y no entran en el periodo", async () => {
    expect((await deTodo()).cerradosSinFecha).toBe(1);
    expect(await titulos(direccionDeCorte("cerrados", 4))).not.toContain("sinHistorial");
  });

  it("las barras: cada semana empieza el lunes, y todas suman lo mismo que las cifras", async () => {
    const a = await deTodo();
    expect(a.porSemana).toEqual([
      { lunes: "2026-09-21T06:00:00.000Z", recibidos: 1, cerrados: 0 },
      { lunes: "2026-09-28T06:00:00.000Z", recibidos: 5, cerrados: 0 },
      { lunes: "2026-10-05T06:00:00.000Z", recibidos: 9, cerrados: 4 },
      { lunes: "2026-10-12T06:00:00.000Z", recibidos: 1, cerrados: 4 }
    ]);
    for (const semanas of [4, 12, 26]) {
      const b = await deTodo(semanas);
      expect(b.porSemana.reduce((n, s) => n + s.recibidos, 0)).toBe(b.recibidos);
      expect(b.porSemana.reduce((n, s) => n + s.cerrados, 0)).toBe(b.cerrados);
    }
  });

  it("las barras no enseñan semanas anteriores al primer pedido", async () => {
    // El primero llegó el domingo 23 de agosto: su semana es la del 17.
    const { porSemana } = await deTodo(12);
    expect(porSemana[0]).toEqual({ lunes: "2026-08-17T06:00:00.000Z", recibidos: 1, cerrados: 0 });
    expect(porSemana).toHaveLength(9);
  });

  it("carga: solo lo abierto, por departamento y estado, con los cinco departamentos siempre", async () => {
    const carga = await analisis.cargaPorDepartamento(await de("MA"));
    expect(carga[0]).toEqual({ categoria: "diseno", total: 8, estados: { active: 6, in_progress: 1, en_revision: 1 } });
    expect(Object.fromEntries(carga.map((c) => [c.categoria, c.total]))).toEqual({ diseno: 8, programacion: 1, fuga_agua: 1, marketing: 0, multimedia: 0, soporte_it: 0 });
    for (const c of carga) expect((await lista("MA", `/admin-incidencias?categoria=${c.categoria}`)).total, c.categoria).toBe(c.total);
  });

  it("cada cifra abre en la bandeja una lista con ese mismo número", async () => {
    for (const quien of ["MA", { id: pm }, "L1"] as const) {
      for (const semanas of [4, 12, 26]) {
        const a = await analisis.analisisDePedidos(await de(quien), semanas, AHORA);
        const esperado = { recibidos: a.recibidos, cerrados: a.cerrados, entregados: a.entregados, tarde: a.puntualidad.tarde };
        for (const [corte, n] of Object.entries(esperado)) expect((await lista(quien, direccionDeCorte(corte as keyof typeof esperado, semanas))).total, `${corte} ${semanas}`).toBe(n);
      }
    }
  });
});

describe("cifras de Clientes", () => {
  it("pedidos, abiertos, vencidos y próxima entrega de cada cliente", async () => {
    const { clientes } = await analisis.analisisDeClientes(await de("MA"), AHORA);
    expect(clientes).toEqual([
      { id: beta, nombre: "zz Beta", pedidos: 12, abiertos: 5, vencidos: 1, proximaEntrega: "2026-10-15T06:00:00.000Z" },
      { id: acme, nombre: "zz Acme", pedidos: 8, abiertos: 4, vencidos: 1, proximaEntrega: "2026-10-20T18:00:00.000Z" }
    ]);
  });

  it("los pedidos internos van aparte y no se pierden", async () => {
    const { clientes, internos } = await analisis.analisisDeClientes(await de("MA"), AHORA);
    expect(internos).toEqual({ pedidos: 1, abiertos: 1, vencidos: 1 });
    expect(clientes.reduce((n, c) => n + c.pedidos, internos.pedidos)).toBe((await deTodo()).total);
    expect((await lista("MA", "/admin-incidencias?vista=todas&cliente=sin")).total).toBe(1);
  });

  it("cada cifra de un cliente es la lista que abre", async () => {
    for (const quien of ["MA", { id: pm }] as const) {
      for (const c of (await analisis.analisisDeClientes(await de(quien), AHORA)).clientes) {
        for (const filtro of ["pedidos", "abiertos", "vencidos"] satisfies FiltroDeClientes[]) expect((await lista(quien, direccionDeCliente(c.id, filtro))).total, `${c.nombre} ${filtro}`).toBe(c[filtro]);
      }
    }
  });
});

describe("alcance", () => {
  it("cada quien cuenta solo lo que ve", async () => {
    expect(await analisis.analisisDePedidos(await de({ id: pm }), 4, AHORA)).toEqual(await deTodo());
    // L4 solo ve el suyo; L1, todos menos ese.
    expect(await analisis.analisisDePedidos(await de("L4"), 4, AHORA)).toMatchObject({ total: 1, recibidos: 1, cerrados: 0, puntualidad: { aTiempo: 0, tarde: 1 }, medianaDeDias: null });
    expect(await analisis.analisisDePedidos(await de("L1"), 4, AHORA)).toMatchObject({ total: 20, recibidos: 15, puntualidad: { aTiempo: 3, tarde: 4 } });
    expect((await analisis.analisisDeClientes(await de("L4"), AHORA)).clientes).toMatchObject([{ id: beta, pedidos: 1, abiertos: 1, vencidos: 1 }]);
    expect((await analisis.cargaPorDepartamento(await de("L4"))).reduce((n, c) => n + c.total, 0)).toBe(1);
  });

  it("un alcance vacío ve ceros, no todo", async () => {
    const a = await de({ id: vacio });
    expect(await analisis.analisisDePedidos(a, 4, AHORA)).toEqual({
      semanas: 4, total: 0, recibidos: 0, recibidosAntes: 0, cerrados: 0, entregados: 0, puntualidad: { aTiempo: 0, tarde: 0 }, medianaDeDias: null, cerradosSinFecha: 0,
      porSemana: [{ lunes: "2026-10-12T06:00:00.000Z", recibidos: 0, cerrados: 0 }]
    });
    expect(await analisis.analisisDeClientes(a, AHORA)).toEqual({ clientes: [], internos: { pedidos: 0, abiertos: 0, vencidos: 0 } });
    expect((await analisis.cargaPorDepartamento(a)).every((c) => c.total === 0)).toBe(true);
  });

  it("ni el cliente ni el especialista abren Análisis", () => {
    expect(["admin", "pm", "especialista", "cliente"].filter((rol) => puedeAbrir("/analytics", rol))).toEqual(["admin", "pm"]);
  });
});
