import { describe, expect, it } from "vitest";

import { escribirEntrada, faltaParaAbrir, leerEntrada } from "./entrada";

describe("la entrada al panel", () => {
  it("lo que escribe el acceso lo lee el panel", () => {
    const entrada = { tipo: "completa", inicio: 1_766_880_000_000 } as const;
    expect(leerEntrada(escribirEntrada(entrada))).toEqual(entrada);
  });

  it("sin cookie, o con una alterada, no hay escena", () => {
    for (const valor of [undefined, "", "completa", "otra-12", "corta-<script>", "corta-12-3"]) {
      expect(leerEntrada(valor)).toBeNull();
    }
  });

  it("espera lo que falte para el mínimo y nunca de más", () => {
    const entrada = { tipo: "completa", inicio: 10_000 } as const;
    expect(faltaParaAbrir(entrada, 11_200)).toBe(550);
    expect(faltaParaAbrir(entrada, 60_000)).toBe(0);
    // Un reloj que se atrasa no deja la escena puesta más del mínimo.
    expect(faltaParaAbrir(entrada, 0)).toBe(1750);
  });
});
