import { Linea } from "@/components/ui/Huecos";
import { TarjetaHero } from "@/components/ui/TarjetaHero";

/** Lo que se ve de cada bloque de Inicio mientras llegan sus datos: el mismo hueco que va a ocupar. */

export function PortadaCargando({ titulo }: Readonly<{ titulo?: string }>) {
  return (
    <TarjetaHero
      nivel={1}
      titulo={titulo ?? "Preparando tu inicio…"}
      resumen={<Linea clase="nx-hueco--frase" />}
      accion={<Linea clase="nx-hueco--boton" />}
      lateral={<Linea clase="nx-hueco--anillo" />}
    />
  );
}

export function ListaCargando({ titulo, cuantas }: Readonly<{ titulo: string; cuantas: number }>) {
  return (
    <section className="nx-tarjeta nx-panel" aria-label={titulo} aria-busy="true">
      <header className="nx-panel__cabeza">
        <h2>{titulo}</h2>
      </header>
      <div className="nx-movimientos">
        {Array.from({ length: cuantas }, (_, i) => (
          <div key={i} className="nx-hueco nx-hueco--fila">
            <Linea clase="nx-esqueleto__linea--corta" />
            <Linea clase="nx-esqueleto__linea--media" />
            <Linea />
          </div>
        ))}
      </div>
    </section>
  );
}

export function AgendaCargando() {
  return (
    <section className="nx-tarjeta nx-agenda nx-hueco" aria-label="Agenda de hoy" aria-busy="true">
      <Linea clase="nx-hueco--cifra" />
      <Linea />
      <Linea clase="nx-esqueleto__linea--media" />
    </section>
  );
}
