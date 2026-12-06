import { describe, expect, it } from "vitest";

import { ACCESO_A_PANTALLAS } from "./capacidades.js";
import { GRUPOS_DEL_MENU, MODULOS_DEL_NEXO, moduloDeEntrada } from "./modulos.js";

describe("registro de módulos de BAM NEXUS", () => {
  const pantallas = MODULOS_DEL_NEXO.flatMap((m) => m.pantallas);

  it("cada módulo tiene clave única, grupo válido, acento de la paleta y al menos una pantalla", () => {
    const claves = MODULOS_DEL_NEXO.map((m) => m.clave);
    expect(new Set(claves).size).toBe(claves.length);
    const grupos = GRUPOS_DEL_MENU.map((g) => g.clave as string);
    for (const modulo of MODULOS_DEL_NEXO) {
      expect(grupos).toContain(modulo.grupo);
      expect(modulo.acento).toMatch(/^#[0-9A-F]{6}$/);
      expect(modulo.pantallas.length).toBeGreaterThan(0);
      expect(modulo.nombre.trim()).not.toBe("");
      expect(modulo.descripcion.trim()).not.toBe("");
    }
  });

  it("ninguna pantalla se repite ni queda fuera de la lista de accesos", () => {
    const claves = pantallas.map((p) => p.key);
    const rutas = pantallas.map((p) => p.href);
    expect(new Set(claves).size).toBe(claves.length);
    expect(new Set(rutas).size).toBe(rutas.length);
    for (const ruta of rutas) expect(Object.keys(ACCESO_A_PANTALLAS)).toContain(ruta);
  });

  it("cada entrada sabe a qué módulo pertenece", () => {
    for (const p of pantallas) expect(moduloDeEntrada(p.key)?.pantallas).toContain(p);
    expect(moduloDeEntrada("no-existe")).toBeUndefined();
  });

  it("los nombres cortos caben en la barra del teléfono", () => {
    for (const p of pantallas) expect(p.corto.length).toBeLessThanOrEqual(11);
  });
});
