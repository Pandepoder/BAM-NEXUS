import type { TipoDeEntrada } from "@/lib/entrada";
import { MARCA } from "@/lib/marca";

/** `sube` y `aparece` son del acceso; `sigue` y `abre`, del panel. */
export type FaseDeEntrada = "sube" | "aparece" | "sigue" | "abre";

/** La noche con la firma encendida y, encima, el muro de llamas que sube y baja (`entrada.css`). */
export function EscenaDeEntrada({ fase, tipo, anuncia = false }: Readonly<{ fase: FaseDeEntrada; tipo: TipoDeEntrada; anuncia?: boolean }>) {
  return (
    <div className="entrada" data-fase={fase} data-tipo={tipo} role={anuncia ? "status" : undefined} aria-hidden={anuncia ? undefined : true}>
      <div className="entrada__noche">
        <span className="entrada__firma">
          <img src={MARCA.firmaEnCapas.fuego} alt="" width={430} height={541} decoding="sync" className="entrada__fuego" />
          <img src={MARCA.firmaEnCapas.letras} alt="" width={430} height={541} decoding="sync" className="entrada__letras" />
        </span>
        <p>Preparando BAM NEXUS</p>
      </div>
      <div className="entrada__muro" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
