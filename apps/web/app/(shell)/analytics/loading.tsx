import { CifrasCargando, Linea } from "@/components/ui/Huecos";

import { GraficaCargando, ListaDeCargaCargando } from "./AnalisisCargando";

export default function Loading() {
  return (
    <div className="nx-analisis" aria-busy="true">
      <div className="nx-analisis__mando"><Linea clase="nx-hueco--pestanas" /></div>
      <div className="nx-analisis__cifras"><CifrasCargando etiqueta="Pedidos del periodo" /></div>
      <div className="nx-analisis__semanas"><GraficaCargando /></div>
      <div className="nx-analisis__carga"><ListaDeCargaCargando /></div>
    </div>
  );
}
