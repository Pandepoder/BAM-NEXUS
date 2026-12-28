"use client";

import { useEffect, useRef, useState } from "react";

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Ventanas abiertas, de abajo arriba: solo la última atiende el teclado. */
const abiertas: HTMLElement[] = [];

function enfocables(caja: HTMLElement): HTMLElement[] {
  return Array.from(caja.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((e) => e.tabIndex >= 0 && e.checkVisibility({ checkVisibilityCSS: true }));
}

/**
 * El teclado de una ventana. Va como primer hijo de la caja con `role="dialog"` y vive lo que ella:
 *
 * - al abrirse, el foco entra en la caja (o se queda en el campo que lo haya pedido);
 * - Tab y Mayús+Tab dan la vuelta dentro, sin salir a lo que hay detrás;
 * - Escape llama a `alCerrar`, salvo que algo de dentro (una lista abierta) ya lo haya usado;
 * - al cerrarse, el foco vuelve a donde estaba o, si ese botón ya no existe, a lo más cercano.
 */
export function GuardaFoco({ alCerrar }: Readonly<{ alCerrar?: () => void }>) {
  const marca = useRef<HTMLSpanElement>(null);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  // Se lee al dibujar y no en el efecto: si la abrió la opción de un menú, para entonces ya no existe.
  const [origen] = useState<Element[]>(() => {
    const camino: Element[] = [];
    if (typeof document === "undefined") return camino;
    for (let e = document.activeElement; e && e !== document.body; e = e.parentElement) camino.push(e);
    return camino;
  });

  useEffect(() => {
    const caja = marca.current?.parentElement;
    if (!caja) return;
    abiertas.push(caja);
    if (!caja.hasAttribute("tabindex")) caja.tabIndex = -1;
    if (!caja.contains(document.activeElement)) caja.focus({ preventScroll: true });

    const alTeclear = (e: KeyboardEvent) => {
      if (abiertas.at(-1) !== caja) return;
      if (e.key === "Escape") {
        if (e.defaultPrevented || !cerrar.current) return;
        e.preventDefault();
        cerrar.current();
        return;
      }
      if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
      const lista = enfocables(caja);
      const primero = lista[0];
      const ultimo = lista.at(-1);
      if (!primero || !ultimo) {
        e.preventDefault();
        return;
      }
      const ahora = document.activeElement;
      const fuera = !caja.contains(ahora);
      if (e.shiftKey ? ahora === primero || ahora === caja || fuera : ahora === ultimo || fuera) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primero).focus();
      }
    };
    document.addEventListener("keydown", alTeclear);

    return () => {
      document.removeEventListener("keydown", alTeclear);
      abiertas.splice(abiertas.indexOf(caja), 1);
      const [antes, ...alrededor] = origen;
      if (antes instanceof HTMLElement && antes.isConnected) {
        antes.focus({ preventScroll: true });
        return;
      }
      const cerca = alrededor.find((e): e is HTMLElement => e instanceof HTMLElement && e.isConnected);
      if (cerca) enfocables(cerca)[0]?.focus({ preventScroll: true });
    };
  }, [origen]);

  return <span ref={marca} hidden />;
}
