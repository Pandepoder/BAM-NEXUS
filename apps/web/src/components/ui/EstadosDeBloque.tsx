import { AlertTriangle, RotateCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Boton } from "./Boton";

/**
 * Lo que enseña un bloque de datos cuando todavía no hay datos: cargando (con la forma de lo que
 * viene), vacío (con el siguiente paso) y error (con reintento).
 */
export type FormaDeEsqueleto = "filas" | "cifras" | "tabla" | "tarjetas";

export function Esqueleto({ forma = "filas", cuantas = 4 }: Readonly<{ forma?: FormaDeEsqueleto; cuantas?: number }>) {
  return (
    <div className={`nx-esqueleto nx-esqueleto--${forma}`} aria-hidden="true">
      {Array.from({ length: cuantas }, (_, i) => (
        <div key={i} className="nx-esqueleto__pieza">
          <span className="nx-esqueleto__linea nx-esqueleto__linea--corta" />
          <span className="nx-esqueleto__linea" />
          {forma === "tabla" ? null : <span className="nx-esqueleto__linea nx-esqueleto__linea--media" />}
        </div>
      ))}
    </div>
  );
}

export function Vacio({
  icono: Icono,
  titulo,
  texto,
  accion,
  compacto = false
}: Readonly<{
  icono?: LucideIcon;
  titulo: string;
  texto?: ReactNode;
  /** El siguiente paso: un `Boton` o un `BotonEnlace`. Si no hay ninguno posible, se omite. */
  accion?: ReactNode;
  compacto?: boolean;
}>) {
  return (
    <div className={compacto ? "nx-vacio nx-vacio--compacto" : "nx-vacio nx-tarjeta"}>
      {Icono ? <Icono size={compacto ? 20 : 28} className="nx-vacio__icono" aria-hidden="true" /> : null}
      <p className="nx-vacio__titulo">{titulo}</p>
      {texto ? <p className="nx-vacio__texto">{texto}</p> : null}
      {accion ? <div className="nx-vacio__accion">{accion}</div> : null}
    </div>
  );
}

export function ErrorDeBloque({
  mensaje,
  onReintentar,
  reintentando = false
}: Readonly<{ mensaje: string; onReintentar: () => void; reintentando?: boolean }>) {
  return (
    <div role="alert" className="nx-error">
      <AlertTriangle size={20} className="nx-error__icono" aria-hidden="true" />
      <p className="nx-error__mensaje">{mensaje}</p>
      <Boton variante="contorno" cargando={reintentando} onClick={onReintentar} icono={<RotateCw size={16} aria-hidden="true" />}>
        Reintentar
      </Boton>
    </div>
  );
}
