import { describe, expect, it } from "vitest";

import { getNavSection, itemsDeBarraMovil, LUGARES_EN_BARRA_MOVIL, SECCIONES_DEL_MENU } from "./role-home.js";

/**
 * La barra de abajo del teléfono, con el menú real: lo que cada rol puede abrir, filtrado igual
 * que en AppShell.
 */
const SECCIONES = SECCIONES_DEL_MENU.map((s) => s.clave);
const menuDe = (rol: string) =>
  SECCIONES.flatMap((s) => getNavSection(s)).filter((i) => i.allowedRoles.includes(rol));
const barra = (rol: string) => itemsDeBarraMovil(rol, menuDe(rol)).map((i) => i.key);

const ROLES = ["admin", "direction", "territorial_coordinator", "capturist", "visit_responsible"];
const ROLES_BAM = ["pm", "especialista", "cliente"];

describe("barra de abajo del teléfono", () => {
  it.each(ROLES)("%s: Agenda y Directorio van primero", (rol) => {
    expect(barra(rol).slice(0, 2)).toEqual(["equipo", "crm"]);
  });

  it("roles BAM muestran primero su bandeja o portal de tickets", () => {
    expect(barra("cliente")).toEqual(["mis-tickets", "mis-tickets-nuevo", "reportar-problema"]);
    expect(barra("pm").slice(0, 2)).toEqual(["admin-incidencias", "resumen"]);
    expect(barra("especialista")[0]).toBe("admin-incidencias");
  });

  it.each([...ROLES, ...ROLES_BAM])("%s: hasta cuatro entradas, todas permitidas, sin repetir, sin Perfil", (rol) => {
    const claves = barra(rol);
    const permitidas = menuDe(rol).filter((i) => i.key !== "perfil").map((i) => i.key);
    expect(claves).toHaveLength(Math.min(LUGARES_EN_BARRA_MOVIL, permitidas.length));
    expect(new Set(claves).size).toBe(claves.length);
    for (const clave of claves) expect(permitidas).toContain(clave);
    expect(claves).not.toContain("perfil");
  });

  it("si una entrada de la lista no le está permitida, se completa con las siguientes del menú", () => {
    const menu = [{ key: "crm" }, { key: "perfil" }, { key: "admin-incidencias" }, { key: "analytics" }, { key: "admin-equipos" }];
    expect(itemsDeBarraMovil("admin", menu).map((i) => i.key)).toEqual(["crm", "admin-incidencias", "analytics", "admin-equipos"]);
  });

  it("un rol sin lista usa el orden del menú", () => {
    const menu = [{ key: "a" }, { key: "b" }, { key: "perfil" }, { key: "c" }, { key: "d" }, { key: "e" }];
    expect(itemsDeBarraMovil("rol-nuevo", menu).map((i) => i.key)).toEqual(["a", "b", "c", "d"]);
  });
});
