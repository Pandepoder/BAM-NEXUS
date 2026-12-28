import Link from "next/link";
import { AlertTriangle, ArrowUpRight, type LucideIcon } from "lucide-react";

import { puntosDeSparkline } from "@/lib/piezas";

import { CifraAnimada } from "./CifraAnimada";

const ANCHO = 120;
const ALTO = 32;

/**
 * Una cifra con su contexto. Con `href`, toda la tarjeta lleva a la lista que la explica; sin él, no
 * se comporta como botón. `serie` solo cuando hay historia real: con menos de dos datos no se dibuja.
 */
export function TarjetaKpi({
  etiqueta,
  valor,
  sufijo,
  contexto,
  icono: Icono,
  href,
  alerta = false,
  serie,
  serieEtiqueta = "Historial",
  elegida = false
}: Readonly<{
  etiqueta: string;
  /** `null`: no hay con qué calcularlo. Se ve una raya, nunca un cero. */
  valor: number | null;
  sufijo?: string;
  contexto?: string | undefined;
  icono?: LucideIcon;
  href?: string | null | undefined;
  alerta?: boolean;
  serie?: readonly number[] | undefined;
  /** Qué cuenta la línea, para quien no la ve. */
  serieEtiqueta?: string;
  elegida?: boolean;
}>) {
  const puntos = serie ? puntosDeSparkline(serie, ANCHO, ALTO) : null;
  const contenido = (
    <>
      <span className="nx-kpi__titulo">
        {Icono ? <Icono size={16} aria-hidden="true" /> : null}
        {etiqueta}
        {href ? <ArrowUpRight size={15} className="nx-kpi__ir" aria-hidden="true" /> : null}
      </span>
      <strong className="nx-kpi__valor voz-cifra">
        {valor === null ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Sin dato</span>
          </>
        ) : (
          <>
            <CifraAnimada valor={valor} clave={etiqueta} />
            {sufijo}
          </>
        )}
      </strong>
      {contexto ? (
        <span className={alerta ? "nx-kpi__nota nx-kpi__nota--alerta" : "nx-kpi__nota"}>
          {alerta ? <AlertTriangle size={13} aria-hidden="true" /> : null}
          {contexto}
        </span>
      ) : null}
      {puntos && serie ? (
        <svg className="nx-kpi__linea" viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" role="img" aria-label={`${serieEtiqueta}: ${serie.join(", ")}`}>
          <polyline points={puntos} fill="none" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
    </>
  );
  return href ? (
    <Link href={href} className="nx-kpi nx-kpi--enlace" aria-current={elegida ? "true" : undefined}>
      {contenido}
    </Link>
  ) : (
    <div className="nx-kpi">{contenido}</div>
  );
}
