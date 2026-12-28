import type { ReactNode } from "react";

/**
 * Next monta una plantilla nueva en cada pantalla del menú (un `layout` se queda puesto): eso hace que los
 * bloques de la pantalla entren escalonados al abrirla (`.nx-pantalla` en `scroll.css`), y no al
 * filtrar ni al cambiar de pestaña dentro de ella.
 */
export default function PlantillaDePantalla({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="nx-pantalla">{children}</div>;
}
