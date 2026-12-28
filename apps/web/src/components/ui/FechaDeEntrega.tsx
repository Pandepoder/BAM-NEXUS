import { AlertTriangle, CalendarDays, Clock } from "lucide-react";

import { cuandoVence } from "@/lib/fechas-nexo";
import { diaCorto } from "@/lib/piezas";

/**
 * La fecha comprometida, leída de un vistazo. Vencida o por vencer se dice con palabras y con icono,
 * no solo con color. En un pedido cerrado ya no «vence»: solo se enseña la fecha.
 */
export function FechaDeEntrega({ fecha, ahora, cerrado = false }: Readonly<{ fecha: string | null; ahora: Date; cerrado?: boolean }>) {
  if (!fecha) return null;
  const vence = cerrado ? null : cuandoVence(fecha, ahora);
  const tono = vence?.tono ?? "normal";
  const Icono = tono === "vencido" ? AlertTriangle : tono === "pronto" ? Clock : CalendarDays;
  return (
    <span className={`nx-vence nx-vence--${tono}`}>
      <Icono size={13} aria-hidden="true" />
      {vence?.texto ?? `Compromiso ${diaCorto(fecha)}`}
    </span>
  );
}
