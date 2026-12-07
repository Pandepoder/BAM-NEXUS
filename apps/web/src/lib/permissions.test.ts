import { describe, expect, it } from "vitest";

import { Permission } from "@tonala/shared/auth";

import { permissionsForRole, roleHasAny } from "@/lib/permissions";

describe("permissionsForRole", () => {
  it("grants full access to admin", () => {
    const perms = permissionsForRole("admin");
    expect(perms).toContain(Permission.DashboardRead);
    expect(perms).toContain(Permission.ContactsCreate);
  });

  it("grants the same access to pm", () => {
    expect(permissionsForRole("pm")).toEqual(permissionsForRole("admin"));
  });

  // El especialista consulta el directorio y trabaja su agenda, pero no da de alta contactos ni asigna trabajo.
  it("restricts especialista from creating contacts or assigning work", () => {
    const perms = permissionsForRole("especialista");
    expect(perms).not.toContain(Permission.ContactsCreate);
    expect(perms).not.toContain(Permission.AssignmentsCreate);
    expect(perms).not.toContain(Permission.DashboardRead);
    expect(perms).toEqual([Permission.ContactsRead]);
  });

  // El cliente solo usa su portal de pedidos.
  it("gives cliente no internal permission", () => {
    expect(permissionsForRole("cliente")).toEqual([]);
  });

  // Fase 1 del plan de limpieza: los roles del sistema anterior ya no reciben nada.
  it("gives nothing to the retired roles", () => {
    for (const rol of ["direction", "territorial_coordinator", "capturist", "visit_responsible"]) {
      expect(permissionsForRole(rol), rol).toEqual([]);
    }
  });
});

describe("roleHasAny", () => {
  it("matches allowed roles", () => {
    expect(roleHasAny("admin", ["admin", "pm"])).toBe(true);
    expect(roleHasAny("especialista", ["admin"])).toBe(false);
  });
});
