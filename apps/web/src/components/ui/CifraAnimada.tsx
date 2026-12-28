"use client";

import { useEffect, useLayoutEffect, useState } from "react";

/** Las cifras que ya contaron en esta carga de la aplicación: volver a la pantalla no las repite. */
const contadas = new Set<string>();

const DURACION = 600;
const escribir = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 1 });

/**
 * Cuenta de 0 al valor la primera vez que se ve. El lector de pantalla oye siempre el valor final, y
 * sin JavaScript o pidiendo menos movimiento se ve directamente.
 */
export function CifraAnimada({ valor, clave }: Readonly<{ valor: number; clave: string }>) {
  const [visible, setVisible] = useState(valor);

  // Antes de pintar, para que no se vea el valor final y después el cero.
  useLayoutEffect(() => {
    if (contadas.has(clave) || valor === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setVisible(0);
  }, [clave, valor]);

  useEffect(() => {
    if (contadas.has(clave) || valor === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(valor);
      return;
    }
    let cuadro = 0;
    let inicio: number | null = null;
    const paso = (ahora: number) => {
      inicio ??= ahora;
      const avance = Math.min(1, (ahora - inicio) / DURACION);
      // Cuenta por enteros y termina en el valor exacto, que puede llevar un decimal.
      setVisible(avance < 1 ? Math.round(valor * (1 - (1 - avance) ** 3)) : valor);
      if (avance < 1) cuadro = requestAnimationFrame(paso);
      else contadas.add(clave);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [clave, valor]);

  return (
    <>
      <span aria-hidden="true">{escribir(visible)}</span>
      <span className="sr-only">{escribir(valor)}</span>
    </>
  );
}
