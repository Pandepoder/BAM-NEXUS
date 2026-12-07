import { describe, expect, it } from "vitest";

import { direccionDelDirectorio, leerFiltrosDelDirectorio } from "./directorio-filtros";

const UNO = "3f2c1a8e-5b7d-4c9e-8a1f-2d3e4f5a6b7c";

describe("los filtros del Directorio (O2: el texto buscado no va en la dirección)", () => {
  it("la dirección lleva los filtros pero nunca el texto del buscador", () => {
    const f = leerFiltrosDelDirectorio({ q: "Ana López 3312345678", asignados: "mios", registro: UNO, page: "3" });
    const direccion = direccionDelDirectorio(f);
    expect(direccion).toBe(`?registro=${UNO}&asignados=mios&page=3`);
    expect(direccion).not.toMatch(/q=|Ana|3312345678/);
    expect(direccionDelDirectorio(leerFiltrosDelDirectorio({ q: "solo texto" }))).toBe("");
  });

  it("lee igual la dirección (y los enlaces viejos con `q=`) que el cuerpo de la consulta", () => {
    const deLaDireccion = leerFiltrosDelDirectorio({ q: " ana ", asignados: "mios", registro: UNO, page: "2" });
    const delCuerpo = leerFiltrosDelDirectorio({ q: "ana", soloAsignados: true, registro: UNO, pagina: 2 });
    expect(deLaDireccion).toEqual(delCuerpo);
    expect(delCuerpo).toEqual({ q: "ana", soloAsignados: true, registro: UNO, pagina: 2 });
  });

  it("un enlace viejo con militancia o «sin ubicación» (Fase 4) se lee sin ellos", () => {
    const f = leerFiltrosDelDirectorio({ pan: "confirmada", ubicacion: "sin", asignados: "mios" });
    expect(f).toEqual({ q: "", soloAsignados: true, registro: null, pagina: 1 });
    expect(direccionDelDirectorio(f)).toBe("?asignados=mios");
  });

  it("lo que no se entiende se ignora: registro que no es id, páginas raras, texto largo", () => {
    const f = leerFiltrosDelDirectorio({ registro: "no-es-un-id", page: "-4", q: "x".repeat(200), asignados: "todos" });
    expect(f).toMatchObject({ registro: null, pagina: 1, soloAsignados: false });
    expect(f.q).toHaveLength(80);
    expect(leerFiltrosDelDirectorio({ page: "999999" }).pagina).toBe(10_000);
  });
});
