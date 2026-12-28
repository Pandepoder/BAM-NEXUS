import Link from "next/link";
import { UserRound, UserX } from "lucide-react";

import { ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";

import { FechaDeEntrega } from "./FechaDeEntrega";

export type DatosDeFila = {
  id: string;
  folio: string | null;
  titulo: string;
  estado: string;
  prioridad: string;
  categoria?: string | null;
  cliente?: string | null;
  /** `null`: nadie lo atiende, y se dice. Sin la propiedad: no aplica en esta lista. */
  responsable?: string | null;
  fechaCompromiso: string | null;
  /** Un dato más al final de la línea, propio de cada lista. */
  nota?: string;
};

/** Un pedido en una línea de lista: folio, prioridad, estado, título, de quién es, quién lo atiende y para cuándo. */
export function FilaDePedido({
  pedido,
  ahora,
  elegida = false
}: Readonly<{ pedido: DatosDeFila; ahora: Date; elegida?: boolean }>) {
  const cerrado = ESTADOS_INCIDENCIA[pedido.estado]?.cerrada ?? false;
  return (
    <Link href={`/tickets/${pedido.id}`} className="nx-movimiento" aria-current={elegida ? "true" : undefined}>
      <span className="nx-movimiento__cabeza">
        <span className="nx-folio">{pedido.folio ?? "Sin folio"}</span>
        <ChipPrioridad prioridad={pedido.prioridad} />
        <ChipEstado estado={pedido.estado} />
      </span>
      <span className="nx-movimiento__titulo">{pedido.titulo}</span>
      <span className="nx-movimiento__datos">
        {pedido.categoria ? <span className="nx-movimiento__area">{pedido.categoria}</span> : null}
        {pedido.cliente ? <span>{pedido.cliente}</span> : null}
        {pedido.responsable === undefined ? null : pedido.responsable === null ? (
          <span className="nx-movimiento__sin">
            <UserX size={13} aria-hidden="true" /> Sin responsable
          </span>
        ) : (
          <span>
            <UserRound size={13} aria-hidden="true" /> {pedido.responsable}
          </span>
        )}
        <FechaDeEntrega fecha={pedido.fechaCompromiso} ahora={ahora} cerrado={cerrado} />
        {pedido.nota ? <span>{pedido.nota}</span> : null}
      </span>
    </Link>
  );
}
