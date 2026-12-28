import Link from "next/link";
import { CalendarCheck2, Flag, Video } from "lucide-react";
import type { ReactNode } from "react";

import { fechaProtagonista } from "@/lib/piezas";

import { Vacio } from "./EstadosDeBloque";

export type AsuntoDelDia = {
  id: string;
  tipo: "cita" | "vencimiento";
  titulo: string;
  /** «10:30», en la hora de BAM. Los vencimientos no llevan hora. */
  hora?: string | undefined;
  /** Con quién es la cita. */
  detalle?: string | undefined;
  href: string;
};

const TIPOS = {
  cita: { etiqueta: "Cita", icono: Video },
  vencimiento: { etiqueta: "Vence hoy", icono: Flag }
} as const;

/** El día de hoy, en grande, con las citas y los vencimientos que le tocan. */
export function TarjetaAgenda({
  ahora,
  asuntos,
  accion,
  aviso
}: Readonly<{
  ahora: Date;
  asuntos: readonly AsuntoDelDia[];
  accion?: ReactNode;
  /** En lugar de la lista, cuando no se pudo leer. */
  aviso?: ReactNode;
}>) {
  const fecha = fechaProtagonista(ahora);
  return (
    <section className="nx-tarjeta nx-agenda" aria-label="Agenda de hoy">
      <time className="nx-agenda__fecha" dateTime={fecha.iso}>
        <span className="nx-agenda__dia voz-cifra">{fecha.dia}</span>
        <span className="nx-agenda__mes">
          <strong>{fecha.semana}</strong>
          <span>de {fecha.mes}</span>
        </span>
      </time>
      {aviso ? (
        aviso
      ) : asuntos.length === 0 ? (
        <Vacio compacto icono={CalendarCheck2} titulo="Nada para hoy" texto="Sin citas ni fechas que venzan." accion={accion} />
      ) : (
        <ul className="nx-agenda__lista nx-escalonada">
          {asuntos.map((a) => {
            const { etiqueta, icono: Icono } = TIPOS[a.tipo];
            return (
              <li key={a.id}>
                <Link href={a.href} className="nx-agenda__asunto">
                  <span className={`nx-agenda__icono nx-agenda__icono--${a.tipo}`}>
                    <Icono size={16} aria-hidden="true" />
                  </span>
                  <span className="nx-agenda__titulo">{a.titulo}</span>
                  <span className="nx-agenda__hora">{[etiqueta, a.hora, a.detalle].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {(aviso || asuntos.length > 0) && accion ? <div className="nx-agenda__accion">{accion}</div> : null}
    </section>
  );
}
