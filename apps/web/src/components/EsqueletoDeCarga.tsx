import { Esqueleto, type FormaDeEsqueleto } from "./ui/EstadosDeBloque";

/**
 * Esqueleto mientras una pantalla pesada se prepara en el servidor.
 *
 * Sin un `loading.tsx`, Next deja la pantalla anterior congelada hasta que la nueva termina de
 * prepararse en el servidor. Medido en esta aplicación: `/admin-usuarios` tarda más de cinco
 * segundos y `/logistica` cuatro. En un teléfono en la calle eso se lee como "no respondió el
 * toque" y la gente vuelve a tocar, que es justo lo que duplica registros.
 *
 * Solo cubre la espera del servidor. Las pantallas que traen sus datos desde el navegador —el
 * mapa pide ciudadanos e incidencias después de abrir— necesitan su propio indicador.
 *
 * Es un componente de servidor a propósito: no lleva estado ni JavaScript al cliente.
 */
export function EsqueletoDeCarga({
  titulo,
  filas = 5,
  forma = "filas"
}: Readonly<{ titulo: string; filas?: number; forma?: FormaDeEsqueleto }>) {
  return (
    <div className="px-4 py-6 sm:px-6" aria-busy="true" aria-live="polite">
      <p className="text-sm font-bold text-bam-muted">{titulo}</p>

      <div className="mt-4 space-y-3">
        {forma === "cifras" ? <Esqueleto forma="cifras" /> : null}
        <Esqueleto forma={forma === "cifras" ? "filas" : forma} cuantas={filas} />
      </div>
    </div>
  );
}
