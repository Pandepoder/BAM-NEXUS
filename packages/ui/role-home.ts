import { rolesDePantalla, type PantallaDelPanel } from "./capacidades.js";
import { GRUPOS_DEL_MENU, MODULOS_DEL_NEXO, type GrupoDelMenu } from "./modulos.js";

/**
 * Pantalla de inicio de cada rol al entrar. Tiene que ser una que el rol pueda abrir: si no, la
 * guarda lo mandaría a su inicio y de ahí otra vez a la guarda (`capacidades.test.ts` lo comprueba).
 */
export function getHomePathForRole(roleKey: string): string {
  switch (roleKey) {
    case "admin":
    case "pm":
      return "/resumen";
    case "especialista":
      return "/admin-incidencias";
    case "cliente":
      return "/mis-tickets";
    default:
      return "/perfil";
  }
}

/**
 * Una entrada del menú. `allowedRoles` no se escribe a mano: sale de `ACCESO_A_PANTALLAS`
 * (`capacidades.ts`), la misma lista con la que cada pantalla decide quién entra. Las entradas
 * salen del registro de módulos (`modulos.ts`).
 */
export type NavItemConfig = {
  href: PantallaDelPanel;
  label: string;
  /** Nombre corto para la barra de abajo del teléfono, donde cada entrada tiene un quinto de pantalla. */
  corto?: string;
  /** Subtítulo explicativo corto para entradas que conviene aclarar. */
  ayuda?: string;
  key: string;
  allowedRoles: readonly string[];
  /** Módulo del nexo al que pertenece y su color de acento. */
  modulo: string;
  acento: string;
};

/** Alias for consumers that import `NavItem` from `@tonala/ui`. */
export type NavItem = NavItemConfig;

export type NavSectionKey = GrupoDelMenu;

export const SECCIONES_DEL_MENU: ReadonlyArray<{ clave: NavSectionKey; titulo: string }> = GRUPOS_DEL_MENU;

function entradasDelGrupo(grupo: NavSectionKey): NavItemConfig[] {
  return MODULOS_DEL_NEXO.filter((m) => m.grupo === grupo).flatMap((m) =>
    m.pantallas.map((p) => ({
      href: p.href,
      key: p.key,
      label: p.label,
      corto: p.corto,
      ...(p.ayuda ? { ayuda: p.ayuda } : {}),
      allowedRoles: rolesDePantalla(p.href),
      modulo: m.clave,
      acento: m.acento
    }))
  );
}

export const primaryNavItems: Record<NavSectionKey, NavItemConfig[]> = {
  operacion: entradasDelGrupo("operacion"),
  control: entradasDelGrupo("control"),
  configuracion: entradasDelGrupo("configuracion")
};

export function getNavSection(section: NavSectionKey): NavItemConfig[] {
  return primaryNavItems[section];
}

/**
 * Las secciones del menú ya filtradas para un rol, sin títulos sobre un solo enlace.
 * «Mi cuenta y ajustes» siempre se queda aparte al final. Las secciones vacías no se enseñan.
 */
export function juntarSeccionesSueltas<T>(
  secciones: ReadonlyArray<{ clave: NavSectionKey; titulo: string; items: T[] }>
): Array<{ clave: NavSectionKey; titulo: string; items: T[] }> {
  const salida: Array<{ clave: NavSectionKey; titulo: string; items: T[] }> = [];
  for (const s of secciones) {
    if (s.items.length === 0) continue;
    const anterior = salida[salida.length - 1];
    if (s.items.length === 1 && s.clave !== "configuracion" && anterior) anterior.items = [...anterior.items, ...s.items];
    else salida.push({ ...s, items: [...s.items] });
  }
  return salida;
}

/** El menú completo de quien tiene estos roles: de aquí salen el riel, el cajón y el buscador. */
export function seccionesDelMenu(roles: readonly string[]): Array<{ clave: NavSectionKey; titulo: string; items: NavItemConfig[] }> {
  return juntarSeccionesSueltas(
    SECCIONES_DEL_MENU.map(({ clave, titulo }) => ({
      clave,
      titulo,
      items: getNavSection(clave).filter((item) => item.allowedRoles.some((rol) => roles.includes(rol)))
    }))
  );
}

/**
 * El nombre de las pantallas que no tienen entrada directa en el menú (para la barra superior móvil).
 */
export const TITULOS_FUERA_DEL_MENU: Readonly<Record<string, string>> = {
  tickets: "Detalle del pedido"
};

/** Cuántas pantallas caben en la barra de abajo del teléfono, además de «Más». */
export const LUGARES_EN_BARRA_MOVIL = 4;

const PRIORIDAD_EN_BARRA_MOVIL: Record<string, readonly string[]> = {
  admin: ["equipo", "crm", "resumen", "admin-incidencias"],
  pm: ["admin-incidencias", "resumen", "equipo", "crm"],
  especialista: ["admin-incidencias", "equipo", "crm"],
  cliente: ["mis-tickets", "mis-tickets-nuevo", "mis-citas", "reportar-problema"]
};

/**
 * Las entradas de la barra del teléfono para un rol, tomadas de las que ya le permite el menú.
 * Perfil nunca va: se llega a él desde «Más» o el avatar superior.
 */
export function itemsDeBarraMovil<T extends Pick<NavItemConfig, "key">>(roleKey: string, permitidos: readonly T[]): T[] {
  const candidatos = permitidos.filter((item) => item.key !== "perfil");
  const porClave = new Map(candidatos.map((item) => [item.key, item]));
  const elegidos: T[] = [];
  for (const clave of PRIORIDAD_EN_BARRA_MOVIL[roleKey] ?? []) {
    const item = porClave.get(clave);
    if (item && !elegidos.includes(item)) elegidos.push(item);
  }
  for (const item of candidatos) {
    if (elegidos.length >= LUGARES_EN_BARRA_MOVIL) break;
    if (!elegidos.includes(item)) elegidos.push(item);
  }
  return elegidos.slice(0, LUGARES_EN_BARRA_MOVIL);
}
