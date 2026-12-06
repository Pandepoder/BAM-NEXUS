/**
 * Quién abre cada pantalla del panel. Es la única lista.
 *
 * De aquí salen el menú (`role-home.ts`) y la guarda de cada pantalla (`requirePageAccess`, en
 * `apps/web/src/lib/authorization.ts`). `tests/unit/capacidades.test.ts` falla si una pantalla
 * del panel se protege con otra lista, si una entrada del menú no está aquí o si la pantalla
 * de inicio de un rol no se la deja abrir.
 *
 * Roles BAM activos: `admin`, `pm`, `especialista`, `cliente`.
 * Roles heredados conservados para compatibilidad con cuentas existentes en la base de datos:
 * `direction`, `territorial_coordinator`, `capturist`, `visit_responsible`.
 */

export const ROLES_DEL_SISTEMA = [
  "admin",
  "pm",
  "especialista",
  "cliente",
  "direction",
  "territorial_coordinator",
  "capturist",
  "visit_responsible"
] as const;
export type RolDelSistema = (typeof ROLES_DEL_SISTEMA)[number];

/**
 * El administrador maestro (etapa 6) no es un rol de la tabla `roles`: es una cuenta de administración
 * con la marca `is_master_admin`. Abre todo lo que abre administración (su rol sigue siendo `admin`) y,
 * además, lo que aquí se reserva a `master_admin`.
 */
export const ROL_MAESTRO = "master_admin" as const;
export type RolDeAcceso = RolDelSistema | typeof ROL_MAESTRO;
const MAESTRO = [ROL_MAESTRO] as const;

const TODOS = ROLES_DEL_SISTEMA;
/** Personal interno de BAM (nunca clientes externos). */
const INTERNOS = [
  "admin",
  "pm",
  "especialista",
  "direction",
  "territorial_coordinator",
  "capturist",
  "visit_responsible"
] as const;
/** Quien coordina operación y clientes: administración, PM y mandos heredados. */
const MANDO = ["admin", "pm", "direction", "territorial_coordinator"] as const;
/** Bandeja operativa de tickets: mando + especialistas asignados. */
const GESTION_TICKETS = ["admin", "pm", "especialista", "direction", "territorial_coordinator"] as const;

export const ACCESO_A_PANTALLAS = {
  "/resumen": MANDO,
  "/analytics": ["admin", "pm", "direction"],
  "/crm/contacts": INTERNOS,
  "/crm/nuevo": ["admin", "pm", "direction", "territorial_coordinator", "capturist"],
  "/crm/importar": ["admin"],
  "/equipo": INTERNOS,
  "/admin-equipos": MANDO,
  "/admin-incidencias": GESTION_TICKETS,
  "/reportes": MANDO,
  "/avisar-incidencia": ["capturist", "visit_responsible"],
  // Portal exclusivo para clientes externos: ven únicamente sus propios pedidos/tickets.
  "/mis-tickets": ["cliente"],
  "/mis-tickets/nuevo": ["cliente"],
  // Detalle de ticket (`/tickets/[id]`): el acceso por registro lo exige `cargarContextoIncidencia`.
  "/tickets": TODOS,
  "/perfil": TODOS,
  "/reportar-problema": TODOS,
  "/admin-usuarios": ["admin"],
  "/problemas-reportados": ["admin"],
  "/auditoria": MAESTRO
} as const satisfies Record<string, readonly RolDeAcceso[]>;

export type PantallaDelPanel = keyof typeof ACCESO_A_PANTALLAS;

export function rolesDePantalla(pantalla: PantallaDelPanel): readonly RolDeAcceso[] {
  return ACCESO_A_PANTALLAS[pantalla];
}

export function puedeAbrir(pantalla: PantallaDelPanel, rol: string): boolean {
  return (ACCESO_A_PANTALLAS[pantalla] as readonly string[]).includes(rol);
}

/** Los roles con que se decide el acceso: el del perfil y, para el maestro, `master_admin`. */
export function rolesDeAcceso(rol: string, esMaestro: boolean): string[] {
  return esMaestro ? [rol, ROL_MAESTRO] : [rol];
}
