import { describe, expect, it } from "vitest";

import { rolPorDefecto } from "./rol-por-defecto";

/** Los cuatro roles en el orden en que llegan de la base: por nombre. */
const ROLES = [
  { id: "1", key: "admin" },
  { id: "2", key: "cliente" },
  { id: "3", key: "especialista" },
  { id: "4", key: "pm" }
];

describe("rol preseleccionado al aprobar o crear una cuenta", () => {
  it("es el de cliente aunque Administrador encabece la lista", () => {
    expect(rolPorDefecto(ROLES)).toBe("2");
  });

  it("no preselecciona nada si no se puede dar el de cliente", () => {
    expect(rolPorDefecto(ROLES.filter((r) => r.key !== "cliente"))).toBe("");
    expect(rolPorDefecto([])).toBe("");
  });
});
