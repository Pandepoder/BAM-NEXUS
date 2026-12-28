import "dotenv/config";

import crypto from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { schema } from "@tonala/shared/database";

import type * as ClienteDb from "@/lib/db-client";
import type * as Consulta from "@/lib/incidencias-consulta";
import { direccionDeCorte, leerFiltrosDeIncidencias, type CorteDePedidos } from "@/lib/incidencias-filtros";
import type * as Inicio from "@/lib/inicio-nexo";
import type * as Jerarquia from "@/lib/network-hierarchy";

import { crearBaseDesechable } from "./base-desechable";
import { crearEstructuraDePrueba, type EstructuraDePrueba, type Persona } from "./estructura-de-prueba";

/**
 * Las cifras de Inicio, una por una, en sus bordes. «Ahora» es el jueves 15 de octubre de 2026 a mediodía en
 * Ciudad de México: el día va de 06:00Z a 06:00Z y la semana, del lunes 12 al domingo 18.
 */

const id = (): string => crypto.randomUUID();
const AHORA = new Date("2026-10-15T18:00:00Z");
const e = {
  ayer: id(), hacia3: id(), hoyPasado: id(), hoyUltimo: id(), manana: id(), urgente: id(), sinFecha: id(),
  revisionVencida: id(), pendiente: id(), cambios: id(), equipo: id(),
  entregado: id(), entregadoLunes: id(), entregadoDomingo: id(), entregadoAntes: id(), archivadoEntregado: id(), archivadoSin: id(), archivadoReabierto: id(),
  rechazado: id(), cancelado: id(), actividad: id(), deOtraCascada: id()
};
const cita = { hoy: id(), ultima: id(), manana: id(), porConfirmar: id() };

let base: Awaited<ReturnType<typeof crearBaseDesechable>>;
let db: ReturnType<typeof ClienteDb.getDatabaseClient>;
let alcance: typeof Jerarquia.resolveUserNetworkScope;
let consulta: typeof Consulta;
let inicio: typeof Inicio;
let x: EstructuraDePrueba;
const pm = id();
const clienteId = id();
const vacio = id();

beforeAll(async () => {
  base = await crearBaseDesechable("inicio");
  db = (await import("@/lib/db-client")).getDatabaseClient();
  alcance = (await import("@/lib/network-hierarchy")).resolveUserNetworkScope;
  consulta = await import("@/lib/incidencias-consulta");
  inicio = await import("@/lib/inicio-nexo");
  x = await crearEstructuraDePrueba(db);

  const roles = Object.fromEntries((await db.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  const cuenta = (uid: string, rol: string, nombre: string) => ({ id: uid, email: `zz-${uid.slice(0, 8)}@prueba.local`, displayName: nombre, roleId: roles[rol]!, status: "active" });
  await db.insert(schema.userProfiles).values([cuenta(pm, "pm", "zz PM"), cuenta(clienteId, "cliente", "zz Cliente"), cuenta(vacio, "especialista", "zz Sin equipo")]);
  const [tipo] = await db
    .insert(schema.activityCatalogOptions)
    .values({ kind: "type", key: `zz-${id().slice(0, 6)}`, name: "zz Tipo", normalizedName: `zz tipo ${id().slice(0, 6)}`, createdByUserId: x.u.MA })
    .returning({ id: schema.activityCatalogOptions.id });

  const pedido = (eid: string, dueAt: string | null, extra: Partial<typeof schema.eventReports.$inferInsert> = {}) => ({
    id: eid, title: `zz ${Object.entries(e).find(([, v]) => v === eid)?.[0]}`, description: "Prueba de Inicio", category: "diseno",
    createdByUserId: x.u.L1, clientUserId: clienteId, status: "active", createdAt: new Date("2026-10-13T18:00:00Z"), dueAt: dueAt ? new Date(dueAt) : null, ...extra
  });
  const cerrado = { closedAt: AHORA, closedByUserId: x.u.L1 };
  await db.insert(schema.eventReports).values([
    // El último instante de ayer y el primero de hoy: 05:59:59Z y 06:00Z.
    pedido(e.ayer, "2026-10-15T05:59:59Z", { assignedToUserId: x.u.M1, status: "in_progress" }),
    pedido(e.hacia3, "2026-10-12T18:00:00Z", { priority: "baja" }),
    pedido(e.hoyPasado, "2026-10-15T06:00:00Z", { assignedToUserId: x.u.M1 }),
    pedido(e.hoyUltimo, "2026-10-16T05:59:59Z"),
    pedido(e.manana, "2026-10-16T06:00:00Z", { priority: "alta" }),
    pedido(e.urgente, "2026-10-30T18:00:00Z", { priority: "urgente" }),
    pedido(e.sinFecha, null),
    pedido(e.revisionVencida, "2026-10-13T18:00:00Z", { status: "en_revision", assignedToUserId: x.u.M2 }),
    pedido(e.pendiente, "2026-11-20T18:00:00Z", { status: "pendiente" }),
    pedido(e.cambios, "2026-11-21T18:00:00Z", { status: "cambios_solicitados", assignedToUserId: x.u.M1 }),
    pedido(e.equipo, "2026-11-22T18:00:00Z", { assignedTeamId: x.t.B1 }),
    pedido(e.entregado, "2026-10-14T18:00:00Z", { status: "resolved", ...cerrado }),
    // Los dos extremos de la semana, dentro; el domingo anterior, fuera.
    pedido(e.entregadoLunes, "2026-10-12T06:00:00Z", { status: "resolved", ...cerrado }),
    pedido(e.entregadoDomingo, "2026-10-19T05:59:59Z", { status: "resolved", ...cerrado }),
    pedido(e.entregadoAntes, "2026-10-12T05:59:59Z", { status: "resolved", ...cerrado, createdAt: new Date("2026-10-12T05:59:59Z") }),
    pedido(e.archivadoEntregado, "2026-10-13T18:00:00Z", { status: "archived", ...cerrado, createdAt: new Date("2026-09-22T18:00:00Z") }),
    pedido(e.archivadoSin, "2026-10-13T18:00:00Z", { status: "archived", ...cerrado }),
    pedido(e.archivadoReabierto, "2026-10-13T18:00:00Z", { status: "archived", ...cerrado }),
    pedido(e.rechazado, "2026-10-13T18:00:00Z", { status: "rechazada", ...cerrado }),
    pedido(e.cancelado, "2026-10-13T18:00:00Z", { status: "cancelada", ...cerrado }),
    pedido(e.actividad, "2026-10-13T18:00:00Z", { activityTypeId: tipo!.id, clientUserId: null }),
    pedido(e.deOtraCascada, "2026-10-13T18:00:00Z", { createdByUserId: x.u.L4 })
  ]);
  const paso = (eventReportId: string, kind: string, toStatus: string, hora: string) => ({ eventReportId, actorUserId: x.u.L1, kind, data: { toStatus }, createdAt: new Date(`2026-10-14T${hora}:00Z`) });
  await db.insert(schema.activityHistory).values([
    paso(e.archivadoEntregado, "completed", "resolved", "15:00"),
    paso(e.archivadoEntregado, "edited", "archived", "16:00"),
    { ...paso(e.archivadoEntregado, "note", "", "17:00"), data: null },
    paso(e.archivadoSin, "edited", "archived", "16:00"),
    // Se entregó, se reabrió y se archivó sin volver a entregar.
    paso(e.archivadoReabierto, "completed", "resolved", "14:00"),
    paso(e.archivadoReabierto, "edited", "in_progress", "15:00"),
    paso(e.archivadoReabierto, "edited", "archived", "16:00")
  ]);
  const nuevaCita = (cid: string, inicioIso: string, status = "confirmada") => ({
    id: cid, clientUserId: clienteId, modality: "llamada", reason: `zz cita ${cid.slice(0, 4)}`, requestedStart: new Date(inicioIso), status,
    ...(status === "confirmada" ? { scheduledStart: new Date(inicioIso), attendedByUserId: x.u.M1 } : {})
  });
  await db.insert(schema.clientAppointments).values([
    nuevaCita(cita.ultima, "2026-10-16T05:30:00Z"),
    nuevaCita(cita.hoy, "2026-10-15T16:00:00Z"),
    nuevaCita(cita.manana, "2026-10-16T06:00:00Z"),
    nuevaCita(cita.porConfirmar, "2026-10-15T20:00:00Z", "solicitada")
  ]);
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

const de = async (persona: Persona | { id: string }) => alcance(typeof persona === "string" ? x.u[persona] : persona.id);

describe("cifras de Inicio", () => {
  it("vencidos: de un día anterior y a la espera de BAM", async () => {
    const c = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    // ayer, hace 3 días y el de la otra cascada; ni el que ya está en revisión ni lo de hoy.
    expect(c.vencidos).toBe(3);
    expect(c.diasDelMasAtrasado).toBe(3);
  });

  it("vencen hoy: todo el día de Ciudad de México, aunque ya haya pasado la hora", async () => {
    const c = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    expect(c.vencenHoy).toBe(2);
    expect(c.proximaFecha).toBe("2026-10-16T06:00:00.000Z");
  });

  it("en curso, sin responsable y con el cliente", async () => {
    const c = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    // Aceptados, en proceso y con cambios; «por revisar» y «en revisión» no.
    expect(c.enCurso).toBe(10);
    // Sin persona ni equipo: uno asignado a un equipo sí tiene quién responda.
    expect(c.enCursoSinResponsable).toBe(6);
    expect(c.conElCliente).toBe(1);
    expect(c.porRevisar).toBe(1);
  });

  it("entregas de la semana: solo lo entregado cuenta, y salen rechazados, cancelados y archivados sin entrega", async () => {
    const c = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    // Cumplidas: entregado, los dos extremos y el archivado que sí se entregó.
    expect(c.entregas.cumplidas).toBe(4);
    // Más las abiertas con fecha de esta semana: ayer, hace 3, dos de hoy, mañana, en revisión y la otra cascada.
    expect(c.entregas.total).toBe(11);
  });

  it("recibidos por semana: la semana empieza el lunes en Ciudad de México", async () => {
    const c = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    // El creado un segundo antes del lunes es de la semana pasada; el archivado, de hace tres.
    expect(c.recibidos).toEqual({ estaSemana: 19, semanaPasada: 1, serie: [1, 0, 1, 19] });
  });

  it("cada cifra abre en la bandeja una lista con ese mismo número", async () => {
    for (const quien of ["MA", { id: pm }, "L1"] as const) {
      const a = await de(quien);
      const c = await inicio.cifrasDelInicio(a, AHORA);
      const esperado: Partial<Record<CorteDePedidos, number>> = { vencidos: c.vencidos, hoy: c.vencenHoy, en_curso: c.enCurso, con_cliente: c.conElCliente, recibidos: c.recibidos.estaSemana };
      for (const corte of Object.keys(esperado) as CorteDePedidos[]) {
        const filtros = leerFiltrosDeIncidencias(Object.fromEntries(new URLSearchParams(direccionDeCorte(corte).split("?")[1])));
        const lista = await consulta.consultarIncidencias(a, filtros, AHORA);
        expect(lista.total, corte).toBe(esperado[corte]);
        expect(lista.indicadores).toMatchObject({ vencidos: c.vencidos, vencenHoy: c.vencenHoy });
      }
    }
  });
});

describe("tu siguiente movimiento", () => {
  it("vencidos, lo de hoy, urgentes y el resto por fecha; nunca lo que espera al cliente", async () => {
    const { pedidos, total } = await inicio.siguientesDelInicio(await de("L1"), AHORA);
    expect(pedidos.map((p) => p.id)).toEqual([e.hacia3, e.ayer, e.hoyPasado, e.hoyUltimo, e.urgente, e.manana]);
    expect(total).toBe(10);
  });
});

describe("pulso del equipo", () => {
  it("cuenta la carga de cada quien, cuántos lleva vencidos y quién está libre", async () => {
    const p = await inicio.pulsoDelInicio(await de({ id: pm }), AHORA);
    expect(p.personas).toEqual([
      { id: x.u.M1, nombre: "zz M1", abiertos: 3, vencidos: 1 },
      { id: x.u.M2, nombre: "zz M2", abiertos: 1, vencidos: 0 }
    ]);
    expect(p.otras).toBe(0);
    expect(p.sinResponsable).toBe(7);
    expect(p.libres).toContain("zz PM");
    expect(p.libres).not.toContain("zz M1");
    // Ni clientes ni administración salen como gente a quien repartir.
    expect(p.libres).not.toContain("zz Cliente");
    expect(p.libres).not.toContain("zz AT");
  });

  it("la carga de cada persona es la lista que abre", async () => {
    const a = await de("MA");
    for (const p of (await inicio.pulsoDelInicio(a, AHORA)).personas) {
      expect((await consulta.consultarIncidencias(a, leerFiltrosDeIncidencias({ responsable: p.id }), AHORA)).total).toBe(p.abiertos);
    }
  });
});

describe("agenda de hoy", () => {
  it("solo citas confirmadas de hoy, por hora, y los pedidos que vencen", async () => {
    const a = await inicio.agendaDelInicio(await de("MA"), AHORA);
    expect(a.citas.map((c) => c.id)).toEqual([cita.hoy, cita.ultima]);
    expect(a.citas[0]).toMatchObject({ cliente: "zz Cliente", inicio: "2026-10-15T16:00:00.000Z" });
    expect(a.vencimientos.map((v) => v.id)).toEqual([e.hoyPasado, e.hoyUltimo]);
    expect(a.totalVencimientos).toBe(2);
  });
});

describe("alcance", () => {
  it("cada quien cuenta solo lo que ve", async () => {
    const total = await inicio.cifrasDelInicio(await de("MA"), AHORA);
    expect(await inicio.cifrasDelInicio(await de({ id: pm }), AHORA)).toEqual(total);
    // L1 no ve el pedido de la otra cascada; L4 solo ve el suyo.
    expect((await inicio.cifrasDelInicio(await de("L1"), AHORA)).vencidos).toBe(2);
    expect(await inicio.cifrasDelInicio(await de("L4"), AHORA)).toMatchObject({ vencidos: 1, vencenHoy: 0, enCurso: 1, conElCliente: 0, recibidos: { estaSemana: 1 }, entregas: { cumplidas: 0, total: 1 } });
    expect((await inicio.agendaDelInicio(await de("L4"), AHORA)).citas).toEqual([]);
  });

  it("un alcance vacío ve ceros, no todo", async () => {
    const a = await de({ id: vacio });
    expect(await inicio.cifrasDelInicio(a, AHORA)).toMatchObject({ vencidos: 0, vencenHoy: 0, porRevisar: 0, enCurso: 0, conElCliente: 0, entregas: { cumplidas: 0, total: 0 }, recibidos: { estaSemana: 0, serie: [0] } });
    expect(await inicio.siguientesDelInicio(a, AHORA)).toEqual({ pedidos: [], total: 0 });
    expect(await inicio.pulsoDelInicio(a, AHORA)).toMatchObject({ personas: [], sinResponsable: 0, libres: ["zz Sin equipo"] });
    expect(await inicio.agendaDelInicio(a, AHORA)).toEqual({ citas: [], vencimientos: [], totalVencimientos: 0 });
  });

  it("los datos de Inicio no dependen de la fecha de cierre, que archivar reescribe", async () => {
    await db.update(schema.eventReports).set({ closedAt: new Date("2027-01-01T00:00:00Z") }).where(eq(schema.eventReports.id, e.archivadoEntregado));
    expect((await inicio.cifrasDelInicio(await de("MA"), AHORA)).entregas).toEqual({ cumplidas: 4, total: 11 });
  });
});
