import { describe, expect, it } from "vitest";

import { MODULOS_DEL_NEXO, puedeAbrir } from "@tonala/ui";

import { filtrarPantallas, LARGO_MAXIMO_BUSQUEDA, leerBusqueda, llano, moverOpcion, siguenCoincidiendo, type ResultadoDelBuscador } from "./buscador";

const pantallasDe = (rol: string) => MODULOS_DEL_NEXO.flatMap((m) => m.pantallas.filter((p) => puedeAbrir(p.href, rol)).map((p) => ({ ...p, modulo: m.nombre })));
const buscar = (rol: string, texto: string) => filtrarPantallas(pantallasDe(rol), texto).map((p) => p.label);

describe("pantallas del buscador", () => {
  it("sin texto, las del menú y en su orden", () => {
    expect(filtrarPantallas(pantallasDe("pm"), "  ")).toEqual(pantallasDe("pm"));
  });

  it("sin acentos ni mayúsculas, por el principio de cualquier palabra", () => {
    expect(buscar("admin", "analisis")).toEqual(["Análisis"]);
    expect(buscar("admin", "PEDIDOS")[0]).toBe("Bandeja de pedidos");
    expect(buscar("cliente", "nue ped")).toEqual(["Nuevo pedido"]);
    // «genda» está dentro de «Agenda», pero nadie empieza a escribirla por ahí.
    expect(buscar("admin", "genda")).toEqual([]);
  });

  it("primero las que coinciden por nombre; después, por su módulo", () => {
    expect(buscar("admin", "clientes")).toEqual(["Citas con clientes", "Directorio", "Registrar contacto"]);
  });

  it("solo signos no es una búsqueda de todo", () => {
    expect(buscar("admin", "%")).toEqual([]);
    expect(buscar("admin", "_ -")).toEqual([]);
  });
});

describe("mientras llega la respuesta", () => {
  const antes: ResultadoDelBuscador = {
    pedidos: [
      { id: "1", folio: "BAM-1042", titulo: "Menú de temporada", estado: "active", cliente: "Café Tonalá" },
      { id: "2", folio: null, titulo: "Mesa de regalos", estado: "resolved", cliente: null }
    ],
    contactos: [{ id: "3", nombre: "Melisa Núñez" }]
  };

  it("solo se queda lo que también coincide con lo nuevo", () => {
    expect(siguenCoincidiendo(antes, "menu")).toEqual({ pedidos: [antes.pedidos[0]], contactos: [] });
    expect(siguenCoincidiendo(antes, "tonala").pedidos).toHaveLength(1);
    expect(siguenCoincidiendo(antes, "1042").pedidos).toHaveLength(1);
    expect(siguenCoincidiendo(antes, "nunez").contactos).toHaveLength(1);
    expect(siguenCoincidiendo(antes, "zzz")).toEqual({ pedidos: [], contactos: [] });
  });
});

describe("piezas del buscador", () => {
  it("lee el texto del cuerpo, recortado, y nada más", () => {
    expect(leerBusqueda({ q: "  ana " })).toBe("ana");
    expect(leerBusqueda({ q: "a".repeat(500) })).toHaveLength(LARGO_MAXIMO_BUSQUEDA);
    for (const raro of [null, [], "ana", { q: 7 }, { q: ["ana"] }, {}]) expect(leerBusqueda(raro)).toBe("");
  });

  it("las flechas dan la vuelta", () => {
    expect(moverOpcion(0, 1, 3)).toBe(1);
    expect(moverOpcion(2, 1, 3)).toBe(0);
    expect(moverOpcion(0, -1, 3)).toBe(2);
    expect(moverOpcion(0, 1, 0)).toBe(0);
    expect(llano(" Ñandú ")).toBe("nandu");
  });
});
