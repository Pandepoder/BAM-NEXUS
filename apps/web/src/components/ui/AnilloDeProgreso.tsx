import { useId } from "react";

import { avanceDelAnillo } from "@/lib/piezas";

/**
 * Cuántos de cuántos, en un anillo. Se dibuja una vez, girando dos medias vueltas (solo `transform`);
 * pidiendo menos movimiento aparece ya puesto. El texto dice lo mismo para quien no ve el dibujo.
 */
export function AnilloDeProgreso({
  cumplidos,
  total,
  etiqueta,
  vacio = "Sin entregas esta semana"
}: Readonly<{ cumplidos: number; total: number; etiqueta: string; vacio?: string }>) {
  const id = useId();
  const { porcentaje, derecha, izquierda } = avanceDelAnillo(cumplidos, total);
  const texto = total > 0 ? `${etiqueta}: ${cumplidos} de ${total}` : `${etiqueta}: ${vacio.toLowerCase()}`;
  return (
    <figure className="nx-anillo">
      <div className="nx-anillo__dibujo">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <clipPath id={`${id}-d`}>
            <rect x="60" y="0" width="60" height="120" />
          </clipPath>
          <clipPath id={`${id}-i`}>
            <rect x="0" y="0" width="60" height="120" />
          </clipPath>
          <circle className="nx-anillo__fondo" cx="60" cy="60" r="52" />
          <g clipPath={`url(#${id}-d)`}>
            <path className="nx-anillo__media nx-anillo__media--derecha" d="M60 8 A52 52 0 0 1 60 112" style={{ transform: `rotate(${derecha}deg)` }} />
          </g>
          <g clipPath={`url(#${id}-i)`}>
            <path className="nx-anillo__media nx-anillo__media--izquierda" d="M60 112 A52 52 0 0 1 60 8" style={{ transform: `rotate(${izquierda}deg)` }} />
          </g>
        </svg>
        <span className="nx-anillo__cifra voz-cifra" aria-hidden="true">
          {total > 0 ? `${porcentaje}%` : "—"}
        </span>
      </div>
      <figcaption>
        <span aria-hidden="true">
          <strong>{etiqueta}</strong>
          <span>{total > 0 ? `${cumplidos} de ${total}` : vacio}</span>
        </span>
        <span className="sr-only">{texto}</span>
      </figcaption>
    </figure>
  );
}
