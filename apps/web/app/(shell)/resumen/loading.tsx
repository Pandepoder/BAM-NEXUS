import { CifrasCargando } from "@/components/ui/Huecos";

import { AgendaCargando, ListaCargando, PortadaCargando } from "./InicioCargando";

export default function Loading() {
  return (
    <div className="nx-inicio" aria-busy="true">
      <div className="nx-inicio__portada"><PortadaCargando /></div>
      <div className="nx-inicio__siguiente"><ListaCargando titulo="Tu siguiente movimiento" cuantas={3} /></div>
      <div className="nx-inicio__cifras"><CifrasCargando etiqueta="Pedidos de un vistazo" /></div>
      <div className="nx-inicio__agenda"><AgendaCargando /></div>
      <div className="nx-inicio__pulso"><ListaCargando titulo="Pulso del equipo" cuantas={2} /></div>
    </div>
  );
}
