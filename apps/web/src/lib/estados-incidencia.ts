/**
 * Catálogo único de estados de un ticket / incidencia en CRM-BAM.
 *
 * Recorrido estándar de un ticket digital:
 *   pendiente (Nuevo) → active (Aceptado) → in_progress (En proceso)
 *     → en_revision (En revisión del cliente) → resolved (Entregado / Resuelto) → archived
 *        └→ cambios_solicitados (Cambios solicitados) → in_progress
 *   pendiente → rechazada (Rechazado / Retirado)
 *
 * Todas las claves coinciden con `event_reports_status_check` (migración 0031).
 */
export type EstadoIncidencia = {
  label: string;
  /** Frase corta para explicar qué significa, en las pantallas de gestión y portal cliente. */
  ayuda: string;
  color: string;
  bg: string;
  border: string;
  /** Color del punto de estado (BAM NEXUS): Flama en curso, Dorado en revisión, Verde nexo entregado. */
  punto: string;
  /** Si cuenta como trabajo cerrado: va al historial, no a la bandeja activa. */
  cerrada: boolean;
};

export const ESTADOS_INCIDENCIA: Record<string, EstadoIncidencia> = {
  pendiente:           { label: "Por revisar",         ayuda: "Recién creado; espera revisión y aceptación de BAM.", color: "#2E4656", bg: "#E6EDF2", border: "#B9CCD8", punto: "#5E8DA7", cerrada: false },
  active:              { label: "Aceptado",            ayuda: "Aceptado y listo para asignación o inicio.",          color: "#0C3148", bg: "#E6EDF2", border: "#B9CCD8", punto: "#0C3148", cerrada: false },
  in_progress:         { label: "En proceso",          ayuda: "Un especialista de BAM lo está trabajando.",          color: "#8A4300", bg: "#FDE6CF", border: "#F6C28E", punto: "#F07F12", cerrada: false },
  en_revision:         { label: "En revisión",         ayuda: "Entregable listo; espera aprobación del cliente.",    color: "#7A5300", bg: "#FEF0C7", border: "#F5D67B", punto: "#E0A21C", cerrada: false },
  cambios_solicitados: { label: "Cambios solicitados", ayuda: "El cliente solicitó ajustes antes de cerrar.",        color: "#A11B1B", bg: "#FBE0E0", border: "#F2B3B3", punto: "#D72828", cerrada: false },
  resolved:            { label: "Entregado",           ayuda: "Aprobado, atendido y cerrado.",                       color: "#0F5E45", bg: "#DDF3EA", border: "#9FD9C1", punto: "#157F5F", cerrada: true },
  archived:            { label: "Archivado",           ayuda: "Guardado en el historial.",                           color: "#55524A", bg: "#EEEDEA", border: "#D6D3CB", punto: "#8D897E", cerrada: true },
  rechazada:           { label: "Rechazado",           ayuda: "Descartado o retirado por quien lo solicitó.",        color: "#55524A", bg: "#EEEDEA", border: "#D6D3CB", punto: "#8D897E", cerrada: true },
  // Solo para actividades de la agenda: se cancela con motivo desde allí.
  cancelada:           { label: "Cancelada",           ayuda: "Se canceló y ya no se realizará.",                    color: "#55524A", bg: "#EEEDEA", border: "#D6D3CB", punto: "#8D897E", cerrada: true }
};

export const CLAVES_ESTADO = Object.keys(ESTADOS_INCIDENCIA);

export function esEstadoValido(valor: unknown): valor is string {
  return typeof valor === "string" && Object.hasOwn(ESTADOS_INCIDENCIA, valor);
}

/** Estados que siguen requiriendo trabajo: los de la bandeja activa. */
export const ESTADOS_ABIERTOS = CLAVES_ESTADO.filter((k) => !ESTADOS_INCIDENCIA[k]!.cerrada);

/** Estados ya cerrados: los del historial. */
export const ESTADOS_CERRADOS = CLAVES_ESTADO.filter((k) => ESTADOS_INCIDENCIA[k]!.cerrada);

export const ESTADO_DESCONOCIDO: EstadoIncidencia = {
  label: "Sin estado",
  ayuda: "Estado no reconocido.",
  color: "#64748b",
  bg: "#f8fafc",
  border: "#e2e8f0",
  punto: "#8D897E",
  cerrada: false
};
