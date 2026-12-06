import { Permission } from "@tonala/shared/auth";

/**
 * Static role → permission map. Centralized so session and tests share one source.
 * Incluye roles BAM (`admin`, `pm`, `especialista`, `cliente`) y compatibilidad con roles heredados.
 */
export function permissionsForRole(roleKey: string): Permission[] {
  const all: Permission[] = [
    Permission.ContactsCreate,
    Permission.ContactsRead,
    Permission.TerritoryLink,
    Permission.AssignmentsCreate,
    Permission.VisitsRead,
    Permission.VisitsSchedule,
    Permission.VisitsComplete,
    Permission.DashboardRead
  ];

  switch (roleKey) {
    case "admin":
    case "pm":
    case "direction":
      return all;
    case "territorial_coordinator":
      return [
        Permission.ContactsCreate,
        Permission.ContactsRead,
        Permission.TerritoryLink,
        Permission.AssignmentsCreate,
        Permission.VisitsRead,
        Permission.VisitsSchedule,
        Permission.VisitsComplete
      ];
    case "especialista":
      return [
        Permission.ContactsRead,
        Permission.VisitsRead,
        Permission.VisitsSchedule,
        Permission.VisitsComplete
      ];
    case "capturist":
      return [
        Permission.ContactsCreate,
        Permission.ContactsRead,
        Permission.TerritoryLink,
        Permission.VisitsRead
      ];
    case "visit_responsible":
      return [
        Permission.ContactsRead,
        Permission.TerritoryLink,
        Permission.VisitsRead,
        Permission.VisitsSchedule,
        Permission.VisitsComplete
      ];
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
