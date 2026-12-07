/**
 * Catálogo único de categorías / departamentos de tickets CRM-BAM.
 *
 * Las 5 áreas de BAM (`diseno`, `marketing`, `multimedia`, `programacion`, `soporte_it`) y `otro`
 * se muestran en todos los formularios de alta (`enFormulario: true`).
 * Las categorías heredadas se conservan con `enFormulario: false` para que ningún registro
 * histórico de la base de datos pierda etiqueta, color ni ícono.
 *
 * Todas las claves coinciden con la restricción `event_reports_category_check` (migración 0031).
 */

const svg = (contenido: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${contenido}</svg>`;

export const ICONOS_CATEGORIA = {
  Paleta: svg(`<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>`),
  Megaphone: svg(`<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>`),
  Claqueta: svg(`<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>`),
  Codigo: svg(`<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>`),
  Servidor: svg(`<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>`),
  TriangleAlert: svg(`<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>`),
  AlertCircle: svg(`<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>`),
  Users: svg(`<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`),
  Wrench: svg(`<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>`),
  Eye: svg(`<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>`),
  MapPin: svg(`<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>`),
  Trash: svg(`<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>`),
  Cono: svg(`<path d="M12 2 4 20h16L12 2z"/><path d="M8.5 12h7"/><path d="M6.5 16h11"/>`),
  Foco: svg(`<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>`),
  Gota: svg(`<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>`),
  Ola: svg(`<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 1.3 0 1.9-.5 2.5-1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 1.3 0 1.9-.5 2.5-1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 1.3 0 1.9-.5 2.5-1"/>`),
  Escudo: svg(`<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>`),
  Bandera: svg(`<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>`)
} as const;

export type CategoriaIncidencia = {
  label: string;
  descripcion?: string;
  svg: string;
  color: string;
  bg: string;
  border: string;
  /** Si aparece en los formularios de alta. Las heredadas permanecen para historial. */
  enFormulario: boolean;
  /** True para los 5 departamentos operativos oficiales de BAM. */
  esDepartamentoBam?: boolean;
};

export const CATEGORIAS_INCIDENCIA: Record<string, CategoriaIncidencia> = {
  // --- 5 Departamentos BAM ---
  diseno: {
    label: "Diseño",
    descripcion: "Identidad, piezas gráficas, UI/UX, presentaciones y artes",
    svg: ICONOS_CATEGORIA.Paleta,
    color: "#B31E1E",
    bg: "#FFF1F1",
    border: "#F7B9B9",
    enFormulario: true,
    esDepartamentoBam: true
  },
  marketing: {
    label: "Marketing",
    descripcion: "Campañas, redes sociales, pauta, contenido y estrategia",
    svg: ICONOS_CATEGORIA.Megaphone,
    color: "#9F4C04",
    bg: "#FEF6E4",
    border: "#F3CF85",
    enFormulario: true,
    esDepartamentoBam: true
  },
  multimedia: {
    label: "Multimedia",
    descripcion: "Video, edición, motion graphics, audio y fotografía",
    svg: ICONOS_CATEGORIA.Claqueta,
    color: "#7C4D00",
    bg: "#FEF9E7",
    border: "#F5D67B",
    enFormulario: true,
    esDepartamentoBam: true
  },
  programacion: {
    label: "Programación",
    descripcion: "Desarrollo web, apps, automatizaciones, APIs y despliegues",
    svg: ICONOS_CATEGORIA.Codigo,
    color: "#0C3148",
    bg: "#EFF4F7",
    border: "#B5CEDC",
    enFormulario: true,
    esDepartamentoBam: true
  },
  soporte_it: {
    label: "Soporte IT",
    descripcion: "Dominios, correos, servidores, respaldos y soporte técnico",
    svg: ICONOS_CATEGORIA.Servidor,
    color: "#1B5564",
    bg: "#EDF6F8",
    border: "#B4D7DF",
    enFormulario: true,
    esDepartamentoBam: true
  },
  otro: {
    label: "Otro servicio",
    descripcion: "Requerimiento general o solicitud multidisciplinaria",
    svg: ICONOS_CATEGORIA.AlertCircle,
    color: "#475569",
    bg: "#F8FAFC",
    border: "#CBD5E1",
    enFormulario: true
  },

  // --- Categorías históricas (conservadas para lectura de registros previos en BD) ---
  emergencia:   { label: "Emergencia Crítica",     svg: ICONOS_CATEGORIA.TriangleAlert, color: "#B31E1E", bg: "#fef2f2", border: "#fecaca", enFormulario: false },
  seguridad:    { label: "Seguridad Ciudadana",    svg: ICONOS_CATEGORIA.Escudo,        color: "#b91c1c", bg: "#fef2f2", border: "#fecaca", enFormulario: false },
  bache:        { label: "Bacheo y Pavimento",     svg: ICONOS_CATEGORIA.Cono,          color: "#a16207", bg: "#fefce8", border: "#fef08a", enFormulario: false },
  alumbrado:    { label: "Alumbrado Público",      svg: ICONOS_CATEGORIA.Foco,          color: "#ca8a04", bg: "#fefce8", border: "#fde68a", enFormulario: false },
  fuga_agua:    { label: "Fuga de Agua / Drenaje", svg: ICONOS_CATEGORIA.Gota,          color: "#0284c7", bg: "#f0f9ff", border: "#bae6fd", enFormulario: false },
  inundacion:   { label: "Inundación",             svg: ICONOS_CATEGORIA.Ola,           color: "#0369a1", bg: "#f0f9ff", border: "#bae6fd", enFormulario: false },
  basura:       { label: "Recolección de Basura",  svg: ICONOS_CATEGORIA.Trash,         color: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", enFormulario: false },
  servicios:    { label: "Falla de Servicios",     svg: ICONOS_CATEGORIA.Wrench,        color: "#6d28d9", bg: "#f5f3ff", border: "#ddd6fe", enFormulario: false },
  incidencia:   { label: "Incidencia General",     svg: ICONOS_CATEGORIA.AlertCircle,   color: "#9F4C04", bg: "#fffbeb", border: "#fde68a", enFormulario: false },
  brigada:      { label: "Solicitud Operativa",    svg: ICONOS_CATEGORIA.MapPin,        color: "#be185d", bg: "#fdf2f8", border: "#fbcfe8", enFormulario: false },
  propaganda:   { label: "Material / Lona",        svg: ICONOS_CATEGORIA.Megaphone,     color: "#0C3148", bg: "#eff4f7", border: "#b5cedc", enFormulario: false },
  lona_danada:  { label: "Material Dañado",        svg: ICONOS_CATEGORIA.Bandera,       color: "#144666", bg: "#eff4f7", border: "#b5cedc", enFormulario: false },
  mitin:        { label: "Evento",                 svg: ICONOS_CATEGORIA.Users,         color: "#1c6b4d", bg: "#f0fdf4", border: "#bbf7d0", enFormulario: false },
  sospechoso:   { label: "Actividad Sospechosa",   svg: ICONOS_CATEGORIA.Eye,           color: "#1f2937", bg: "#f8fafc", border: "#e2e8f0", enFormulario: false }
};

export const CLAVES_DEPARTAMENTO_BAM = ["diseno", "marketing", "multimedia", "programacion", "soporte_it"] as const;
export type DepartamentoBam = (typeof CLAVES_DEPARTAMENTO_BAM)[number];

export const DEPARTAMENTOS_BAM = CLAVES_DEPARTAMENTO_BAM.map((clave) => ({
  clave,
  ...CATEGORIAS_INCIDENCIA[clave]!
}));

/** Las mismas claves que admite `event_reports_category_check`. */
export const CLAVES_CATEGORIA = Object.keys(CATEGORIAS_INCIDENCIA);

export function esCategoriaValida(valor: unknown): valor is string {
  return typeof valor === "string" && Object.hasOwn(CATEGORIAS_INCIDENCIA, valor);
}

/** Las que acepta un pedido nuevo: las de los formularios (los 5 departamentos de BAM y «Otro»). */
export function esCategoriaDeAlta(valor: unknown): valor is string {
  return esCategoriaValida(valor) && CATEGORIAS_INCIDENCIA[valor]!.enFormulario === true;
}

/** Opciones para los desplegables de los formularios de alta. */
export const OPCIONES_CATEGORIA = Object.entries(CATEGORIAS_INCIDENCIA)
  .filter(([, c]) => c.enFormulario)
  .map(([value, c]) => ({ value, label: c.label, descripcion: c.descripcion }));

export const CATEGORIA_DESCONOCIDA: CategoriaIncidencia = {
  label: "Sin clasificar",
  svg: ICONOS_CATEGORIA.AlertCircle,
  color: "#526575",
  bg: "#f8fafc",
  border: "#e2e8f0",
  enFormulario: false
};

// --- Prioridades de ticket ---

export type PrioridadTicket = "baja" | "media" | "alta" | "urgente";

export type InfoPrioridad = {
  label: string;
  color: string;
  bg: string;
  border: string;
};

/** Prioridades con la energía de BAM NEXUS: lo urgente se ve en Rojo BAM y lo alto en Flama. */
export const PRIORIDADES_TICKET: Record<PrioridadTicket, InfoPrioridad> = {
  baja:    { label: "Baja",    color: "#55524A", bg: "#FFFFFF", border: "#C9C3B3" },
  media:   { label: "Media",   color: "#7A5300", bg: "#FEF0C7", border: "#F5D67B" },
  alta:    { label: "Alta",    color: "#071F2E", bg: "#F07F12", border: "#F07F12" },
  urgente: { label: "Urgente", color: "#FFFFFF", bg: "#D72828", border: "#D72828" }
};

export const CLAVES_PRIORIDAD = Object.keys(PRIORIDADES_TICKET) as PrioridadTicket[];

export function esPrioridadValida(valor: unknown): valor is PrioridadTicket {
  return typeof valor === "string" && Object.hasOwn(PRIORIDADES_TICKET, valor);
}
