import { Zap } from "lucide-react";

import { PRIORIDADES_TICKET, type PrioridadTicket } from "@/lib/categorias-incidencia";
import { ESTADO_DESCONOCIDO, ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";

/**
 * Las pastillas de BAM NEXUS para el estado y la prioridad de un pedido. Los colores salen del
 * catálogo único (`estados-incidencia.ts`, `categorias-incidencia.ts`); aquí solo se dibujan.
 */
export function ChipEstado({ estado, etiqueta }: { estado: string; etiqueta?: string }) {
  const info = ESTADOS_INCIDENCIA[estado] ?? ESTADO_DESCONOCIDO;
  return (
    <span className="nx-chip" style={{ background: info.bg, color: info.color }} title={info.ayuda}>
      <span className="nx-chip__punto" style={{ background: info.punto }} aria-hidden="true" />
      {etiqueta ?? info.label}
    </span>
  );
}

export function ChipPrioridad({ prioridad }: { prioridad: string }) {
  const clave = (Object.hasOwn(PRIORIDADES_TICKET, prioridad) ? prioridad : "media") as PrioridadTicket;
  const info = PRIORIDADES_TICKET[clave];
  return (
    <span className="nx-chip" style={{ background: info.bg, color: info.color, boxShadow: `inset 0 0 0 1px ${info.border}` }}>
      {clave === "urgente" ? <Zap size={12} strokeWidth={2.6} aria-hidden="true" /> : null}
      {info.label}
    </span>
  );
}
