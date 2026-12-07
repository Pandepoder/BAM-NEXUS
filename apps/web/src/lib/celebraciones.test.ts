import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { celebrar, cerrarPrimerosPasos, EVENTO_CELEBRAR, primerosPasosCerrados, type Celebracion } from "./celebraciones";

/**
 * Lo que se guarda en el teléfono («Primeros pasos» cerrado) y el aviso de «guardado». Todo debe seguir
 * funcionando con el almacenamiento bloqueado (ventana privada): solo se pierde la preferencia.
 *
 * El ritmo, las insignias y el progreso de «Mi día» salieron en la Fase 2 del plan de limpieza.
 */

function almacen() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    datos
  };
}

let ventana: EventTarget & { localStorage: ReturnType<typeof almacen> | object };

beforeEach(() => {
  ventana = Object.assign(new EventTarget(), { localStorage: almacen() });
  vi.stubGlobal("window", ventana);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preferencias en el teléfono", () => {
  it("«Primeros pasos» se cierra una vez por persona", () => {
    expect(primerosPasosCerrados("ana")).toBe(false);
    cerrarPrimerosPasos("ana");
    expect(primerosPasosCerrados("ana")).toBe(true);
    expect(primerosPasosCerrados("beto")).toBe(false);
  });

  it("con el almacenamiento bloqueado todo sigue funcionando", () => {
    const bloqueado = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      }
    };
    vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: bloqueado }));
    expect(() => cerrarPrimerosPasos("ana")).not.toThrow();
    expect(primerosPasosCerrados("ana")).toBe(false);
  });
});

describe("celebrar", () => {
  it("celebrar avisa a la capa con lo que pasó", () => {
    const recibidas: Celebracion[] = [];
    ventana.addEventListener(EVENTO_CELEBRAR, (e) => recibidas.push((e as CustomEvent<Celebracion>).detail));
    celebrar({ tipo: "registro", titulo: "Contacto registrado" });
    expect(recibidas).toEqual([{ tipo: "registro", titulo: "Contacto registrado" }]);
  });
});
