import {
  Archive,
  Ban,
  Check,
  ChevronsUp,
  CircleCheck,
  CircleHelp,
  CirclePlay,
  CircleX,
  Equal,
  Eye,
  Inbox,
  RotateCcw,
  ArrowDown,
  Zap,
  type LucideIcon
} from "lucide-react";

import { CATEGORIAS_INCIDENCIA, CATEGORIA_DESCONOCIDA, PRIORIDADES_TICKET, type PrioridadTicket } from "@/lib/categorias-incidencia";
import { ESTADO_DESCONOCIDO, ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";

/**
 * Las pastillas de BAM NEXUS para el estado, la prioridad y el área de un pedido. Los colores salen
 * del catálogo único (`estados-incidencia.ts`, `categorias-incidencia.ts`); el estado y la prioridad
 * llevan además su icono, para que no dependan solo del color.
 */
export const ICONO_DE_ESTADO: Record<string, LucideIcon> = {
  pendiente: Inbox,
  active: Check,
  in_progress: CirclePlay,
  en_revision: Eye,
  cambios_solicitados: RotateCcw,
  resolved: CircleCheck,
  archived: Archive,
  rechazada: CircleX,
  cancelada: Ban
};

export const ICONO_DE_PRIORIDAD: Record<PrioridadTicket, LucideIcon> = {
  urgente: Zap,
  alta: ChevronsUp,
  media: Equal,
  baja: ArrowDown
};

export function ChipEstado({ estado, etiqueta }: { estado: string; etiqueta?: string }) {
  const info = ESTADOS_INCIDENCIA[estado] ?? ESTADO_DESCONOCIDO;
  const Icono = ICONO_DE_ESTADO[estado] ?? CircleHelp;
  return (
    <span className="nx-chip" style={{ background: info.bg, color: info.color }} title={info.ayuda}>
      <Icono size={12} strokeWidth={2.4} aria-hidden="true" />
      {etiqueta ?? info.label}
    </span>
  );
}

export function ChipPrioridad({ prioridad }: { prioridad: string }) {
  const clave = (Object.hasOwn(PRIORIDADES_TICKET, prioridad) ? prioridad : "media") as PrioridadTicket;
  const info = PRIORIDADES_TICKET[clave];
  const Icono = ICONO_DE_PRIORIDAD[clave];
  return (
    <span className={`nx-chip ${clave === "urgente" || clave === "alta" ? "nx-chip--manda" : ""}`} style={{ background: info.bg, color: info.color, boxShadow: `inset 0 0 0 1px ${info.border}` }}>
      <Icono size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">Prioridad </span>
      {info.label}
    </span>
  );
}

export function ChipCategoria({ categoria }: { categoria: string }) {
  const info = CATEGORIAS_INCIDENCIA[categoria] ?? CATEGORIA_DESCONOCIDA;
  return (
    <span className="nx-chip" style={{ background: info.bg, color: info.color, boxShadow: `inset 0 0 0 1px ${info.border}` }}>
      {info.label}
    </span>
  );
}
