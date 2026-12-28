import { describe, expect, it } from "vitest";

import { avanceDelAnillo, diaCorto, fechaProtagonista, puntosDeSparkline } from "./piezas";

describe("minigráfica", () => {
  it("sin historia suficiente no dibuja nada", () => {
    expect(puntosDeSparkline([], 100, 30)).toBeNull();
    expect(puntosDeSparkline([4], 100, 30)).toBeNull();
    expect(puntosDeSparkline([1, Number.NaN], 100, 30)).toBeNull();
  });

  it("reparte los puntos a lo ancho y pone el máximo arriba", () => {
    expect(puntosDeSparkline([0, 5, 10], 104, 34)).toBe("2,32 52,17 102,2");
  });

  it("una serie plana va al centro", () => {
    expect(puntosDeSparkline([3, 3], 104, 34)).toBe("2,17 102,17");
  });
});

describe("anillo de avance", () => {
  it.each([
    [0, 8, 0, -180, -180],
    [2, 8, 25, -90, -180],
    [4, 8, 50, 0, -180],
    [6, 8, 75, 0, -90],
    [8, 8, 100, 0, 0]
  ])("%i de %i", (cumplidos, total, porcentaje, derecha, izquierda) => {
    expect(avanceDelAnillo(cumplidos, total)).toEqual({ porcentaje, derecha, izquierda });
  });

  it("sin nada que cumplir queda vacío, y nunca se pasa de la vuelta completa", () => {
    expect(avanceDelAnillo(0, 0)).toEqual({ porcentaje: 0, derecha: -180, izquierda: -180 });
    expect(avanceDelAnillo(9, 8).porcentaje).toBe(100);
  });
});

describe("fechas de las piezas", () => {
  // 03:00 UTC del 1 de enero es todavía 31 de diciembre en la Ciudad de México.
  const casiAnoNuevo = new Date("2027-01-01T03:00:00Z");

  it("el día protagonista es el de México, no el del servidor", () => {
    expect(fechaProtagonista(casiAnoNuevo)).toEqual({ dia: "31", semana: "Jueves", mes: "diciembre", iso: "2026-12-31" });
  });

  it("escribe el día corto sin punto", () => {
    expect(diaCorto("2027-01-01T03:00:00Z")).toBe("31 dic");
  });
});
