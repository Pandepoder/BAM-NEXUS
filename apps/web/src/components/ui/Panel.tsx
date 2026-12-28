import type { ReactNode } from "react";

/** Un bloque con título. `enlace` va arriba a la derecha y, en teléfono, al pie. */
export function Panel({ id, titulo, cuenta, enlace, children }: Readonly<{ id: string; titulo: string; cuenta?: ReactNode; enlace?: ReactNode; children: ReactNode }>) {
  return (
    <section className="nx-tarjeta nx-panel" aria-labelledby={id}>
      <header className="nx-panel__cabeza">
        <h2 id={id}>{titulo}</h2>
        {cuenta}
      </header>
      <div className="nx-panel__cuerpo">{children}</div>
      {enlace ? <div className="nx-panel__enlace">{enlace}</div> : null}
    </section>
  );
}
