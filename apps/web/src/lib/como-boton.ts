import type { KeyboardEvent } from "react";

/**
 * Lo que necesita una miniatura o una zona de soltar archivos para usarse como un botón también con el
 * teclado: se enfoca con Tab y responde a Enter y a la barra espaciadora.
 */
export function comoBoton(alActivar: () => void, activo = true) {
  return {
    role: "button" as const,
    tabIndex: activo ? 0 : -1,
    "aria-disabled": !activo,
    onClick: () => { if (activo) alActivar(); },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      if (activo) alActivar();
    }
  };
}
