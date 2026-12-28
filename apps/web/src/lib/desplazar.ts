/** Cómo desplazarse por código: suave, salvo que la persona pida menos movimiento. */
export function comoDesplazar(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}
