import { CifrasCargando, Linea } from "@/components/ui/Huecos";

/** Lo que se ve de cada bloque de Análisis mientras llegan sus datos. */

export const TITULO_SEMANAS = "Recibidos contra cerrados";
export const TITULO_CARGA = "Carga por departamento";
export const TITULO_REPARTO = "Reparto por cliente";

function PanelCargando({ titulo, children }: Readonly<{ titulo: string; children: React.ReactNode }>) {
  return (
    <section className="nx-tarjeta nx-panel" aria-label={titulo} aria-busy="true">
      <header className="nx-panel__cabeza">
        <h2>{titulo}</h2>
      </header>
      {children}
    </section>
  );
}

export function GraficaCargando() {
  return (
    <PanelCargando titulo={TITULO_SEMANAS}>
      <div className="nx-hueco nx-hueco--grafica"><Linea clase="nx-hueco--barras" /></div>
    </PanelCargando>
  );
}

function Filas({ cuantas }: Readonly<{ cuantas: number }>) {
  return Array.from({ length: cuantas }, (_, i) => (
    <div key={i} className="nx-hueco nx-hueco--fila">
      <Linea clase="nx-esqueleto__linea--corta" />
      <Linea />
      <Linea clase="nx-esqueleto__linea--media" />
    </div>
  ));
}

export function ListaDeCargaCargando() {
  return <PanelCargando titulo={TITULO_CARGA}><Filas cuantas={5} /></PanelCargando>;
}

export function ClientesCargando() {
  return (
    <div className="nx-analisis__clientes" aria-busy="true">
      <div className="nx-analisis__filtro"><Linea clase="nx-hueco--pestanas" /></div>
      <div className="nx-analisis__lista nx-clientes">
        {[1, 2, 3, 4].map((n) => <div key={n} className="nx-tarjeta nx-cliente"><Linea clase="nx-esqueleto__linea--corta" /><Linea /><Linea clase="nx-esqueleto__linea--media" /></div>)}
      </div>
      <div className="nx-analisis__reparto">
        <PanelCargando titulo={TITULO_REPARTO}>
          <div className="nx-dona"><Linea clase="nx-hueco--dona" /></div>
          <Filas cuantas={3} />
        </PanelCargando>
      </div>
    </div>
  );
}

export function ContactosCargando() {
  return <CifrasCargando etiqueta="Contactos en números" />;
}
