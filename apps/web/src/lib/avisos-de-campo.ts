/**
 * Avisos rápidos (roles operativos heredados) alineados a los 5 departamentos BAM.
 */

export const MOTIVO_RETIRADO = "Lo retiró quien avisó.";

export const TIPOS_DE_AVISO = [
  { categoria: "diseno", nombre: "Diseño", titulo: "Solicitud de Diseño", emoji: "🎨" },
  { categoria: "marketing", nombre: "Marketing", titulo: "Solicitud de Marketing", emoji: "📣" },
  { categoria: "multimedia", nombre: "Multimedia", titulo: "Solicitud de Multimedia", emoji: "🎬" },
  { categoria: "programacion", nombre: "Programación", titulo: "Solicitud de Programación", emoji: "💻" },
  { categoria: "soporte_it", nombre: "Soporte IT", titulo: "Solicitud de Soporte IT", emoji: "🛠️" },
  { categoria: "otro", nombre: "Otro servicio", titulo: "Solicitud general", emoji: "📌" }
] as const;

export type CategoriaDeAviso = (typeof TIPOS_DE_AVISO)[number]["categoria"];

export function tituloDeAviso(categoria: string, referencia?: string | null): string {
  const tipo = TIPOS_DE_AVISO.find((t) => t.categoria === categoria) ?? TIPOS_DE_AVISO[TIPOS_DE_AVISO.length - 1]!;
  const donde = (referencia ?? "").trim();
  return (donde ? `${tipo.titulo} · ${donde}` : tipo.titulo).slice(0, 150);
}

export type EstadoDeAviso = { texto: string; tono: "espera" | "bien" | "neutro" };

export function estadoDeAviso(estado: string, motivo: string | null): EstadoDeAviso {
  switch (estado) {
    case "pendiente":
      return { texto: "Por revisar", tono: "espera" };
    case "active":
      return { texto: "Aceptado", tono: "bien" };
    case "in_progress":
      return { texto: "En proceso", tono: "bien" };
    case "en_revision":
      return { texto: "En revisión", tono: "espera" };
    case "cambios_solicitados":
      return { texto: "Cambios solicitados", tono: "espera" };
    case "resolved":
    case "archived":
      return { texto: "Entregado", tono: "bien" };
    case "rechazada":
      return { texto: motivo === MOTIVO_RETIRADO ? "Lo retiraste" : "Revisado y descartado", tono: "neutro" };
    default:
      return { texto: estado, tono: "neutro" };
  }
}

export type MiAviso = {
  id: string;
  titulo: string;
  categoria: string;
  estado: string;
  motivo: string | null;
  creado: string;
};
