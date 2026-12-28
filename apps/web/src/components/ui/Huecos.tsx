/** Los huecos que comparten las pantallas mientras llegan sus datos: miden lo mismo que lo que viene. */

export const Linea = ({ clase = "" }: Readonly<{ clase?: string }>) => <span className={`nx-esqueleto__linea ${clase}`} aria-hidden="true" />;

export function CifrasCargando({ etiqueta }: Readonly<{ etiqueta: string }>) {
  return (
    <section className="nx-kpis" aria-label={etiqueta} aria-busy="true">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="nx-kpi nx-hueco">
          <Linea clase="nx-esqueleto__linea--media" />
          <Linea clase="nx-hueco--cifra" />
          <Linea />
        </div>
      ))}
    </section>
  );
}
