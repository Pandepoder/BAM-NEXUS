import Link from "next/link";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronRight } from "lucide-react";

import { diaCorto } from "@/lib/piezas";

export type DatosDeCliente = {
  nombre: string;
  abiertos: number;
  vencidos: number;
  /** ISO de la entrega comprometida más próxima; `null` si no hay ninguna puesta. */
  proximaEntrega: string | null;
};

/** Un cliente de un vistazo: cuánto tiene abierto, qué se le venció y qué sigue. */
export function TarjetaCliente({
  cliente,
  href,
  elegida = false,
  medida
}: Readonly<{
  cliente: DatosDeCliente;
  href?: string | undefined;
  elegida?: boolean;
  /** En una lista de más a menos: lo que se compara y qué parte es del mayor (de 0 a 1). */
  medida?: { texto: string; parte: number };
}>) {
  const contenido = (
    <>
      <span className="nx-cliente__cabeza">
        <strong className="nx-cliente__nombre">{cliente.nombre}</strong>
        {medida ? <span className="nx-cliente__medida">{medida.texto}</span> : null}
        {href ? <ChevronRight size={16} aria-hidden="true" /> : null}
      </span>
      {medida ? (
        <span className="nx-barra" aria-hidden="true">
          <span style={{ transform: `scaleX(${medida.parte})` }} />
        </span>
      ) : null}
      <span className="nx-cliente__cifras">
        <span>
          {cliente.abiertos.toLocaleString("es-MX")} {cliente.abiertos === 1 ? "abierto" : "abiertos"}
        </span>
        <span className={cliente.vencidos > 0 ? "nx-vence nx-vence--vencido" : "nx-vence nx-vence--normal"}>
          {cliente.vencidos > 0 ? <AlertTriangle size={13} aria-hidden="true" /> : <CheckCircle2 size={13} aria-hidden="true" />}
          {cliente.vencidos > 0 ? `${cliente.vencidos} ${cliente.vencidos === 1 ? "vencido" : "vencidos"}` : "Nada vencido"}
        </span>
      </span>
      <span className="nx-cliente__proxima">
        <CalendarDays size={13} aria-hidden="true" />
        {cliente.proximaEntrega ? `Próxima entrega: ${diaCorto(cliente.proximaEntrega)}` : "Sin entrega con fecha"}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="nx-tarjeta nx-cliente nx-cliente--enlace" aria-current={elegida ? "true" : undefined}>
      {contenido}
    </Link>
  ) : (
    <div className="nx-tarjeta nx-cliente">{contenido}</div>
  );
}
