"use client";

/**
 * Lado del navegador del aviso de «guardado»: quien guarda algo llama a `celebrar(...)` y la capa
 * (`CapaDeCelebracion`, montada una vez en el panel) enseña el aviso abajo y vibra. Como la capa vive en el
 * armazón del panel, el aviso sobrevive a la navegación que suele seguir a un alta.
 *
 * «Mi día», sus metas e insignias salieron en la Fase 2 del plan de limpieza (diciembre de 2026): medían
 * registros de ciudadanos. Queda solo la confirmación de que algo se guardó o se envió.
 */

export type TipoDeCelebracion = "registro" | "cierre" | "otro";

export type Celebracion = {
  tipo: TipoDeCelebracion;
  /** Lo que pasó, corto: «Contacto registrado». Nunca el nombre de una persona: la pantalla puede verse en público. */
  titulo: string;
};

export const EVENTO_CELEBRAR = "mi-dia:celebrar";

export function celebrar(celebracion: Celebracion): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Celebracion>(EVENTO_CELEBRAR, { detail: celebracion }));
}

// ── Lo que se guarda en el teléfono ─────────────────────────────────────────────────────────────────
// Con try/catch: en una ventana privada o con el almacenamiento bloqueado, todo funciona igual y solo se
// pierde la preferencia.

function leer(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribir(clave: string, valor: string): void {
  try {
    window.localStorage.setItem(clave, valor);
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

/** La tarjeta «Primeros pasos» se cierra una vez por persona y teléfono. */
export function primerosPasosCerrados(usuarioId: string): boolean {
  return leer(`primeros-pasos:${usuarioId}`) === "cerrado";
}

export function cerrarPrimerosPasos(usuarioId: string): void {
  escribir(`primeros-pasos:${usuarioId}`, "cerrado");
}

/** Vibración corta al guardar y doble al fallar, donde el teléfono la tiene. */
export function vibrar(patron: number | number[]): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(patron);
  } catch {
    /* algunos navegadores la bloquean sin gesto: no importa */
  }
}
