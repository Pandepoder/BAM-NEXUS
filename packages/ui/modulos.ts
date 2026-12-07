import type { PantallaDelPanel } from "./capacidades.js";

/**
 * BAM NEXUS: el registro de módulos.
 *
 * Cada módulo es una pieza que se conecta al nexo con su nombre, su color de acento, el grupo del
 * menú donde vive y sus pantallas. El menú lateral, la barra del teléfono y las tarjetas de «Inicio»
 * salen de aquí; quién abre cada pantalla sigue saliendo de `ACCESO_A_PANTALLAS` (`capacidades.ts`).
 *
 * Para agregar un módulo nuevo (por ejemplo, Proyectos o Cotizaciones):
 *   1. Crea sus pantallas en `apps/web/app/(shell)/<ruta>/` con `requirePageAccess("/<ruta>")`.
 *   2. Da de alta cada ruta en `ACCESO_A_PANTALLAS` con los roles que la abren.
 *   3. Agrega aquí su entrada con `clave`, `nombre`, `grupo`, `acento` y `pantallas`.
 * Nada más: el menú, el teléfono y el Inicio lo recogen solos (`modulos.test.ts` lo comprueba).
 */

/** Los grupos del menú, en orden. «Mi cuenta» (`configuracion`) siempre va al final y aparte. */
export const GRUPOS_DEL_MENU = [
  { clave: "operacion", titulo: "Operación" },
  { clave: "control", titulo: "Control" },
  { clave: "configuracion", titulo: "Mi cuenta" }
] as const;

export type GrupoDelMenu = (typeof GRUPOS_DEL_MENU)[number]["clave"];

export type PantallaDeModulo = {
  href: PantallaDelPanel;
  /** Clave estable de la entrada (marca la pantalla activa, insignias, barra del teléfono). */
  key: string;
  label: string;
  /** Nombre corto para la barra de abajo del teléfono. */
  corto: string;
  /** Subtítulo corto para entradas que conviene aclarar. */
  ayuda?: string;
};

export type ModuloDelNexo = {
  clave: string;
  nombre: string;
  /** Una línea para la tarjeta del módulo en «Inicio». */
  descripcion: string;
  grupo: GrupoDelMenu;
  /** Color de acento del módulo (paleta BAM): marca su entrada activa y su tarjeta. */
  acento: string;
  /** ¿Sale como tarjeta en «Inicio»? Las pantallas de cuenta y el propio Inicio, no. */
  enInicio: boolean;
  pantallas: readonly PantallaDeModulo[];
};

export const ACENTOS = {
  flama: "#F07F12",
  dorado: "#FBBF48",
  rojo: "#D72828",
  cielo: "#5E8DA7",
  arena: "#EAE2B7"
} as const;

export const MODULOS_DEL_NEXO: readonly ModuloDelNexo[] = [
  {
    clave: "inicio",
    nombre: "Inicio",
    descripcion: "Lo que espera tu siguiente movimiento.",
    grupo: "operacion",
    acento: ACENTOS.flama,
    enInicio: false,
    pantallas: [{ href: "/resumen", key: "resumen", label: "Inicio", corto: "Inicio" }]
  },
  {
    clave: "pedidos",
    nombre: "Pedidos",
    descripcion: "Tickets de clientes y avisos internos, de la llegada a la entrega.",
    grupo: "operacion",
    acento: ACENTOS.flama,
    enInicio: true,
    pantallas: [
      { href: "/admin-incidencias", key: "admin-incidencias", label: "Bandeja de pedidos", corto: "Bandeja" },
      { href: "/mis-tickets", key: "mis-tickets", label: "Mis pedidos", corto: "Pedidos" },
      { href: "/mis-tickets/nuevo", key: "mis-tickets-nuevo", label: "Nuevo pedido", corto: "Nuevo" },
      { href: "/mis-citas", key: "mis-citas", label: "Mis citas", corto: "Mis citas" }
    ]
  },
  {
    clave: "contactos",
    nombre: "Clientes y contactos",
    descripcion: "El directorio de personas y empresas con las que trabaja BAM.",
    grupo: "operacion",
    acento: ACENTOS.dorado,
    enInicio: true,
    pantallas: [
      { href: "/crm/contacts", key: "crm", label: "Directorio", corto: "Directorio" },
      { href: "/crm/nuevo", key: "crm-nuevo", label: "Registrar contacto", corto: "Registrar" }
    ]
  },
  {
    clave: "equipo",
    nombre: "Equipo",
    descripcion: "Agenda de actividades, citas con clientes y los equipos de cada departamento.",
    grupo: "operacion",
    acento: ACENTOS.rojo,
    enInicio: true,
    pantallas: [
      { href: "/equipo", key: "equipo", label: "Agenda", corto: "Agenda" },
      { href: "/citas", key: "citas", label: "Citas con clientes", corto: "Citas" },
      { href: "/admin-equipos", key: "admin-equipos", label: "Equipos", corto: "Equipos" }
    ]
  },
  {
    clave: "indicadores",
    nombre: "Indicadores",
    descripcion: "Cómo va la operación, en números.",
    grupo: "control",
    acento: ACENTOS.cielo,
    enInicio: true,
    pantallas: [{ href: "/analytics", key: "analytics", label: "Análisis", corto: "Análisis", ayuda: "Indicadores en números" }]
  },
  {
    clave: "control",
    nombre: "Control",
    descripcion: "Cuentas, permisos, problemas reportados y auditoría.",
    grupo: "control",
    acento: ACENTOS.cielo,
    enInicio: true,
    pantallas: [
      { href: "/admin-usuarios", key: "admin-usuarios", label: "Usuarios y permisos", corto: "Usuarios" },
      { href: "/problemas-reportados", key: "problemas-reportados", label: "Problemas reportados", corto: "Problemas" },
      { href: "/auditoria", key: "auditoria", label: "Auditoría de cambios", corto: "Cambios" }
    ]
  },
  {
    clave: "cuenta",
    nombre: "Mi cuenta",
    descripcion: "Tu perfil y ayuda.",
    grupo: "configuracion",
    acento: ACENTOS.arena,
    enInicio: false,
    pantallas: [
      { href: "/perfil", key: "perfil", label: "Mi perfil", corto: "Perfil" },
      { href: "/reportar-problema", key: "reportar-problema", label: "Reportar un problema", corto: "Reportar", ayuda: "Algo falla o no se entiende" }
    ]
  }
];

/** El módulo al que pertenece una entrada del menú, por su clave. */
export function moduloDeEntrada(key: string): ModuloDelNexo | undefined {
  return MODULOS_DEL_NEXO.find((m) => m.pantallas.some((p) => p.key === key));
}
