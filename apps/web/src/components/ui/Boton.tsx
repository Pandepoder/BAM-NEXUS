import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * El botón del panel. `primario` es la única acción roja de cada zona; `claro` va sobre petróleo y
 * `sobre-rojo` sobre el hero. Estados: normal, al pasar, con foco, presionado, deshabilitado y cargando.
 */
export type VarianteDeBoton = "primario" | "secundario" | "contorno" | "fantasma" | "peligro" | "claro" | "sobre-rojo";

export function claseDeBoton(variante: VarianteDeBoton = "primario", extra?: string): string {
  return ["nx-boton", `nx-boton--${variante}`, extra].filter(Boolean).join(" ");
}

export function Boton({
  variante = "primario",
  icono,
  cargando = false,
  disabled,
  className,
  type = "button",
  children,
  ...resto
}: Readonly<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variante?: VarianteDeBoton;
    icono?: ReactNode;
    /** Mientras se guarda o se pide: gira, no admite otro toque y lo anuncia. */
    cargando?: boolean;
  }
>) {
  return (
    <button {...resto} type={type} className={claseDeBoton(variante, className)} disabled={disabled || cargando} aria-busy={cargando || undefined}>
      {cargando ? <Loader2 size={16} className="nx-gira" aria-hidden="true" /> : icono}
      {children}
    </button>
  );
}

export function BotonEnlace({
  href,
  variante = "primario",
  icono,
  className,
  children
}: Readonly<{ href: string; variante?: VarianteDeBoton; icono?: ReactNode; className?: string; children: ReactNode }>) {
  return (
    <Link href={href} className={claseDeBoton(variante, className)}>
      {icono}
      {children}
    </Link>
  );
}
