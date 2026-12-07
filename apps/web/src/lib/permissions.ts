import { Permission } from "@tonala/shared/auth";

/**
 * Static role → permission map. Centralized so session and tests share one source.
 * Los cuatro roles de BAM (`admin`, `pm`, `especialista`, `cliente`). Un rol del sistema anterior no
 * recibe ningún permiso (Fase 1 del plan de limpieza).
 */
export function permissionsForRole(roleKey: string): Permission[] {
  const all: Permission[] = [
    Permission.ContactsCreate,
    Permission.ContactsRead,
    Permission.TerritoryLink,
    Permission.AssignmentsCreate,
    Permission.DashboardRead
  ];

  switch (roleKey) {
    case "admin":
    case "pm":
      return all;
    case "especialista":
      return [Permission.ContactsRead];
    case "cliente":
      // Los clientes externos solo acceden a su portal de pedidos (`/mis-tickets`) y a sus propios tickets.
      return [];
    default:
      return [];
  }
}

export function roleHasAny(roleKey: string, allowed: readonly string[]): boolean {
  return allowed.includes(roleKey);
}
