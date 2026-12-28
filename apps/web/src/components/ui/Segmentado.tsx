"use client";

import { AlertTriangle } from "lucide-react";
import { useRef, type KeyboardEvent, type ReactNode } from "react";

export type OpcionSegmentada<T extends string> = {
  clave: T;
  texto: ReactNode;
  icono?: ReactNode;
  cuenta?: number;
  /** La cuenta pide atención (p. ej. vencidas): lleva icono además del color. */
  alerta?: boolean;
  deshabilitada?: boolean;
};

/**
 * Elegir una entre pocas. Como filtro (`aria-pressed`) o como pestañas (`pestanas`), que además se
 * recorren con las flechas. Nunca encoge un texto: si no caben, se desliza de lado.
 */
export function Segmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  pestanas = false,
  ancho = false,
  className
}: Readonly<{
  etiqueta: string;
  opciones: readonly OpcionSegmentada<T>[];
  /** `null`: ninguna elegida (p. ej. hay un rango de fechas puesto a mano). */
  valor: T | null;
  onCambio: (clave: T) => void;
  pestanas?: boolean;
  /** Ocupa todo el renglón y reparte el espacio en partes iguales. */
  ancho?: boolean;
  className?: string;
}>) {
  const caja = useRef<HTMLDivElement>(null);
  const libres = opciones.filter((o) => !o.deshabilitada);
  const conFoco = libres.some((o) => o.clave === valor) ? valor : libres[0]?.clave;

  const conTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!pestanas) return;
    const botones = [...(caja.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)') ?? [])];
    const actual = botones.indexOf(document.activeElement as HTMLButtonElement);
    if (actual < 0) return;
    const destino =
      e.key === "ArrowRight" ? (actual + 1) % botones.length
      : e.key === "ArrowLeft" ? (actual - 1 + botones.length) % botones.length
      : e.key === "Home" ? 0
      : e.key === "End" ? botones.length - 1
      : null;
    if (destino === null) return;
    e.preventDefault();
    botones[destino]?.focus();
    botones[destino]?.click();
  };

  return (
    <div
      ref={caja}
      role={pestanas ? "tablist" : "group"}
      aria-label={etiqueta}
      onKeyDown={conTeclado}
      className={["nx-segmento", ancho ? "nx-segmento--ancho" : null, className].filter(Boolean).join(" ")}
    >
      {opciones.map((o) => {
        const elegida = o.clave === valor;
        return (
          <button
            key={o.clave}
            type="button"
            disabled={o.deshabilitada}
            onClick={(e) => {
              onCambio(o.clave);
              // Si la fila no cabe y se desliza, la elegida queda entera a la vista.
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
            {...(pestanas
              ? { role: "tab", "aria-selected": elegida, tabIndex: o.clave === conFoco ? 0 : -1 }
              : { "aria-pressed": elegida })}
          >
            {o.icono}
            {o.texto}
            {o.cuenta === undefined ? null : (
              <span className={o.alerta && o.cuenta > 0 ? "nx-segmento__cuenta nx-segmento__cuenta--alerta" : "nx-segmento__cuenta"}>
                {o.alerta && o.cuenta > 0 ? <AlertTriangle size={11} aria-hidden="true" /> : null}
                {o.cuenta.toLocaleString("es-MX")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
