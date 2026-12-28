import type { ReactNode } from "react";

/**
 * La portada del día sobre rojo BAM: saludo, el resumen en una frase, una sola acción y, a un lado,
 * el anillo de entregas. Sobre rojo el texto va siempre en blanco. En teléfono la acción ocupa todo el
 * ancho, debajo del texto y el anillo.
 */
export function TarjetaHero({
  titulo,
  resumen,
  accion,
  lateral,
  nivel = 2
}: Readonly<{
  titulo: string;
  resumen: ReactNode;
  /** Una sola: un `BotonEnlace` o `Boton` con la variante `sobre-rojo`. */
  accion?: ReactNode;
  lateral?: ReactNode;
  /** 1 cuando la portada da nombre a la pantalla. */
  nivel?: 1 | 2;
}>) {
  const Titulo = `h${nivel}` as const;
  return (
    <section className="nx-hero">
      <div className="nx-hero__texto">
        <Titulo className="nx-hero__titulo">{titulo}</Titulo>
        <p className="nx-hero__resumen">{resumen}</p>
      </div>
      {accion ? <div className="nx-hero__accion">{accion}</div> : null}
      {lateral ? <div className="nx-hero__lateral">{lateral}</div> : null}
    </section>
  );
}
