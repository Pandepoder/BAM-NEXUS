import { describe, expect, it } from "vitest";

import type { AnalisisDePedidos, ClienteEnAnalisis } from "./analisis-pedidos";
import { contextoDelAnalisis, detalleDeEstados, direccionDeAnalisis, direccionDeCliente, ETAPAS_DE_CARGA, etapasDe, leerAnalisis, ordenarClientes, porcentajeATiempo, porcionesDeClientes } from "./analisis-textos";
import { ESTADOS_ABIERTOS } from "./estados-incidencia";

const cliente = (id: string, pedidos: number, abiertos = 0, vencidos = 0): ClienteEnAnalisis => ({ id, nombre: `Cliente ${id}`, pedidos, abiertos, vencidos, proximaEntrega: null });
const base: AnalisisDePedidos = { semanas: 12, total: 20, recibidos: 10, recibidosAntes: 6, cerrados: 8, entregados: 6, puntualidad: { aTiempo: 3, tarde: 1 }, medianaDeDias: 6.5, cerradosSinFecha: 0, porSemana: [] };

describe("la dirección de Análisis", () => {
  it("va y vuelve, y lo que no entiende abre Pedidos con 12 semanas", () => {
    expect(leerAnalisis({})).toEqual({ vista: "pedidos", semanas: 12 });
    expect(leerAnalisis({ vista: "toString", periodo: "7" })).toEqual({ vista: "pedidos", semanas: 12 });
    expect(leerAnalisis({ vista: ["clientes"], periodo: ["4"] })).toEqual({ vista: "pedidos", semanas: 12 });
    expect(leerAnalisis({ vista: "clientes", periodo: "26" })).toEqual({ vista: "clientes", semanas: 26 });
    expect(direccionDeAnalisis("pedidos")).toBe("/analytics");
    expect(direccionDeAnalisis("pedidos", 4)).toBe("/analytics?periodo=4");
    expect(direccionDeAnalisis("contactos")).toBe("/analytics?vista=contactos");
  });
});

describe("a tiempo", () => {
  it("sin fechas cumplidas no hay porcentaje: ni 0 ni 100", () => {
    expect(porcentajeATiempo({ aTiempo: 0, tarde: 0 })).toBeNull();
    expect(porcentajeATiempo({ aTiempo: 0, tarde: 2 })).toBe(0);
    expect(porcentajeATiempo({ aTiempo: 2, tarde: 1 })).toBe(67);
  });
});

describe("lo que dice cada cifra", () => {
  it("con datos", () => {
    expect(contextoDelAnalisis(base)).toEqual({ recibidos: "En las 12 semanas anteriores, 6", cerrados: "6 entregados y 2 sin entregar", aTiempo: "1 de 4 fuera de tiempo", dias: "Mediana de 6 entregas" });
  });
  it("sin pedidos antes del periodo, dice desde cuándo hay", () => {
    const porSemana = [{ lunes: "2026-11-09T06:00:00.000Z", recibidos: 10, cerrados: 0 }];
    expect(contextoDelAnalisis({ ...base, recibidosAntes: 0, porSemana }).recibidos).toBe("Desde la semana del 9 nov");
  });
  it("con uno solo y sin ninguno", () => {
    const uno = contextoDelAnalisis({ ...base, cerrados: 1, entregados: 1, puntualidad: { aTiempo: 1, tarde: 0 }, medianaDeDias: 3 });
    expect(uno).toMatchObject({ cerrados: "Se entregó", aTiempo: "El único con fecha", dias: "De 1 entrega" });
    const nada = contextoDelAnalisis({ ...base, cerrados: 0, entregados: 0, puntualidad: { aTiempo: 0, tarde: 0 }, medianaDeDias: null });
    expect(nada).toMatchObject({ cerrados: "Ninguno en el periodo", aTiempo: "Sin fechas cumplidas en el periodo", dias: "Sin entregas en el periodo" });
  });
});

describe("carga por departamento", () => {
  it("las etapas reparten todos los estados abiertos, sin repetir", () => {
    expect(ETAPAS_DE_CARGA.flatMap((e) => [...e.estados]).sort()).toEqual([...ESTADOS_ABIERTOS].sort());
  });
  it("suma por etapa y escribe el estado exacto", () => {
    const d = { categoria: "diseno", total: 6, estados: { pendiente: 1, active: 2, cambios_solicitados: 1, en_revision: 2 } };
    expect(etapasDe(d).map((e) => e.total)).toEqual([3, 1, 2]);
    expect(detalleDeEstados(d)).toBe("Por revisar: 1 · Aceptado: 2 · En revisión: 2 · Cambios solicitados: 1");
  });
});

describe("clientes", () => {
  const todos = [cliente("a", 9, 1), cliente("b", 7, 5, 2), cliente("c", 5), cliente("d", 3, 1, 1), cliente("e", 2, 2, 2), cliente("f", 1, 1)];

  it("cada filtro deja a quien cumple y ordena por lo que cuenta", () => {
    expect(ordenarClientes(todos, "pedidos").map((c) => c.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(ordenarClientes(todos, "abiertos").map((c) => c.id)).toEqual(["b", "e", "a", "d", "f"]);
    expect(ordenarClientes(todos, "vencidos").map((c) => c.id)).toEqual(["b", "e", "d"]);
  });

  it("la dona: cuatro y «Otros», y suma el total del filtro", () => {
    const p = porcionesDeClientes(todos, "pedidos");
    expect(p.map((x) => [x.id, x.total, x.color])).toEqual([["a", 9, 1], ["b", 7, 2], ["c", 5, 3], ["d", 3, 4], ["otros", 3, 0]]);
    expect(p.reduce((n, x) => n + x.total, 0)).toBe(27);
    expect(p[0]?.porcentaje).toBe(33);
    // Con cuatro o menos no hay «Otros», y sin nadie no hay dona.
    expect(porcionesDeClientes(todos, "vencidos").map((x) => x.id)).toEqual(["b", "e", "d"]);
    expect(porcionesDeClientes([], "pedidos")).toEqual([]);
  });

  it("al filtrar, cada cliente conserva su color y nadie lo repite", () => {
    const p = porcionesDeClientes(todos, "abiertos");
    expect(p.map((x) => [x.id, x.color])).toEqual([["b", 2], ["e", 3], ["a", 1], ["d", 4], ["otros", 0]]);
  });

  it("cada cliente abre la bandeja con lo que cuenta el filtro", () => {
    expect(direccionDeCliente("x", "pedidos")).toBe("/admin-incidencias?vista=todas&cliente=x");
    expect(direccionDeCliente("x", "abiertos")).toBe("/admin-incidencias?cliente=x");
    expect(direccionDeCliente("x", "vencidos")).toBe("/admin-incidencias?cliente=x&corte=vencidos");
  });
});
