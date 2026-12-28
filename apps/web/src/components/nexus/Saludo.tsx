import type { ReactNode } from "react";

/**
 * El saludo de inicio: una frase en Century Gothic con el nombre en dorado, sobre fotografía
 * (portal del cliente) o sobre el color de la marca (equipo).
 */
export function Saludo({
  id,
  saludo,
  nombre,
  texto,
  foto,
  extra,
  children
}: Readonly<{
  id: string;
  saludo: string;
  nombre: string;
  texto: string;
  /** Con fotografía la portada va a sangre; sin ella, queda el color de la marca. */
  foto?: string;
  extra?: ReactNode;
  children?: ReactNode;
}>) {
  return (
    <section className={foto ? "nx-saludo nx-saludo--foto" : "nx-saludo"} aria-labelledby={id}>
      {foto ? <img className="nx-saludo__foto" src={foto} alt="" /> : null}
      <div>
        <h1 id={id} className="nx-saludo__titulo">
          {saludo}, <span className="nx-saludo__nombre">{nombre}</span>
        </h1>
        <p className="nx-saludo__texto">{texto}</p>
        {extra}
      </div>
      {children ? <div className="nx-saludo__acciones">{children}</div> : null}
    </section>
  );
}
