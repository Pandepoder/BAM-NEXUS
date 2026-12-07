/**
 * Quién abre cada pantalla del panel. Es la única lista.
 *
 * De aquí salen el menú (`role-home.ts`) y la guarda de cada pantalla (`requirePageAccess`, en
 * `apps/web/src/lib/authorization.ts`). `tests/unit/capacidades.test.ts` falla si una pantalla
 * del panel se protege con otra lista, si una entrada del menú no está aquí o si la pantalla
 * de inicio de un rol no se la deja abrir.
 *
 * Los cuatro roles de BAM: `admin`, `pm`, `especialista` y `cliente`. Los roles del sistema anterior
 * (`direction`, `territorial_coordinator`, `capturist`, `visit_responsible`) salieron en la Fase 1 del
 * plan de limpieza (diciembre de 2026): una cuenta que aún tenga uno no abre ninguna pantalla.
 */

export const ROLES_DEL_SISTEMA = ["admin", "pm", "especialista", "cliente"] as const;
export type RolDelSistema = (typeof ROLES_DEL_SISTEMA)[number];

/** ¿Es uno de los cuatro roles de BAM? Lo usan la invitación y el cambio de rol para no dar uno heredado. */
export function esRolDelSistema(rol: string): rol is RolDelSistema {
  return (ROLES_DEL_SISTEMA as readonly string[]).includes(rol);
}

/**
 * El administrador maestro (etapa 6) no es un rol de la tabla `roles`: es una cuenta de administración
 * con la marca `is_master_admin`. Abre todo lo que abre administración (su rol sigue siendo `admin`) y,
 * además, lo que aquí se reserva a `master_admin`.
 */
export const ROL_MAESTRO = "master_admin" as const;
export type RolDeAcceso = RolDelSistema | typeof ROL_MAESTRO;
const MAESTRO = [ROL_MAESTRO] as const;

const TODOS = ROLES_DEL_SISTEMA;
/**
 * Personal interno de BAM (nunca clientes externos ni roles retirados): las pantallas internas y la gente que se
 * ofrece para atender un contacto (alta e importación).
 */
export const ROLES_DEL_EQUIPO_BAM = ["admin", "pm", "especialista"] as const;
const INTERNOS = ROLES_DEL_EQUIPO_BAM;
/** Quien coordina operación y clientes: administración y PM. */
const MANDO = ["admin", "pm"] as const;
/** Bandeja operativa de tickets: mando + especialistas asignados. */
const GESTION_TICKETS = ["admin", "pm", "especialista"] as const;

export const ACCESO_A_PANTALLAS = {
  "/resumen": MANDO,
  "/analytics": MANDO,
  "/crm/contacts": INTERNOS,
  "/crm/nuevo": MANDO,
  "/crm/importar": ["admin"],
  "/equipo": INTERNOS,
  "/admin-equipos": MANDO,
  "/admin-incidencias": GESTION_TICKETS,
  // Alta interna de pedidos: administración y PM; el especialista, solo con el permiso «Abre pedidos» que le da
  // administración (la pantalla lo revisa con `permisos.coordina`, como la API).
  "/reportes": INTERNOS,
  // Portal exclusivo para clientes externos: ven únicamente sus propios pedidos/tickets.
  "/mis-tickets": ["cliente"],
  "/mis-tickets/nuevo": ["cliente"],
  // Citas con clientes: el cliente pide las suyas; el equipo las confirma (quién decide, en `citas-servicio.ts`).
  "/mis-citas": ["cliente"],
  "/mis-citas/nueva": ["cliente"],
  "/citas": INTERNOS,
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
