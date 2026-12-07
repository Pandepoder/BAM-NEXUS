"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Printer, QrCode } from "lucide-react";

import { HojaInferior } from "@/components/HojaInferior";
import { avisar } from "@/lib/avisos";
import { enlaceDelTicket, matrizQr, trazoQr } from "@/lib/qr-del-ticket";

/**
 * «QR del ticket»: la etiqueta para pegar en el equipo o en la hoja de entrega (ver `qr-del-ticket.ts`).
 * Se imprime sola: mientras dura la impresión, el cuerpo de la página lleva `imprimiendo-etiqueta` y solo se
 * ve la copia de la etiqueta que vive directo en `<body>` (globals.css, «ETIQUETA DEL TICKET»).
 */

/** Margen blanco alrededor del QR, en módulos: la norma pide 4 para que la cámara lo separe del fondo. */
const MARGEN = 4;
const CLASE_IMPRIMIENDO = "imprimiendo-etiqueta";

type Dibujo = { lado: number; trazo: string };

function Etiqueta({ dibujo, folio, departamento }: { dibujo: Dibujo; folio: string; departamento: string }) {
  return (
    <div className="etiqueta-qr">
      <div className="etiqueta-qr__cabeza">
        <span className="etiqueta-qr__marca">BAM NEXUS</span>
        <span className="etiqueta-qr__depto">{departamento}</span>
      </div>
      <svg
        className="etiqueta-qr__codigo"
        viewBox={`0 0 ${dibujo.lado} ${dibujo.lado}`}
        role="img"
        aria-label={`Código QR del ticket ${folio}`}
        shapeRendering="crispEdges"
      >
        <rect width={dibujo.lado} height={dibujo.lado} fill="#FFFFFF" />
        <path d={dibujo.trazo} transform={`translate(${MARGEN} ${MARGEN})`} fill="#0C3148" />
      </svg>
      <strong className="etiqueta-qr__folio">{folio}</strong>
      <span className="etiqueta-qr__ayuda">Escanéalo para ver el avance o pedir soporte.</span>
    </div>
  );
}

export function QrDelTicket({ ticketId, folio, departamento }: { ticketId: string; folio: string | null; departamento: string }) {
  const [abierta, setAbierta] = useState(false);
  const [enlace, setEnlace] = useState<string | null>(null);
  const nombre = folio ?? "Ticket sin folio";

  const dibujo = useMemo<Dibujo | null>(() => {
    if (!enlace) return null;
    const matriz = matrizQr(enlace);
    return { lado: matriz.tamano + MARGEN * 2, trazo: trazoQr(matriz) };
  }, [enlace]);

  // Si la ventana se cierra a medio imprimir, que la página no se quede escondida.
  useEffect(() => {
    if (abierta) return;
    document.body.classList.remove(CLASE_IMPRIMIENDO);
  }, [abierta]);

  function abrir() {
    // El origen sale de donde se está viendo la página: así el QR sirve igual en pruebas y en producción.
    setEnlace(enlaceDelTicket(window.location.origin, ticketId));
    setAbierta(true);
  }

  function imprimir() {
    const quitar = () => {
      document.body.classList.remove(CLASE_IMPRIMIENDO);
      window.removeEventListener("afterprint", quitar);
    };
    document.body.classList.add(CLASE_IMPRIMIENDO);
    window.addEventListener("afterprint", quitar);
    window.print();
  }

  async function copiar() {
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      avisar("Enlace del ticket copiado.", "exito");
    } catch {
      avisar("No se pudo copiar el enlace. Comparte el folio o imprime la etiqueta.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="min-h-[44px] px-3 rounded-xl border border-bam-line bg-white hover:bg-bam-paper text-bam-petrol text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <QrCode size={16} aria-hidden="true" /> QR del ticket
      </button>

      <HojaInferior
        abierta={abierta}
        titulo="QR del ticket"
        subtitulo="Pégalo en el equipo o en la hoja de entrega."
        onCerrar={() => setAbierta(false)}
        pie={
          dibujo ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={imprimir}
                className="min-h-[44px] px-4 rounded-xl bg-bam-petrol hover:bg-bam-petrolMid text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer size={16} aria-hidden="true" /> Imprimir etiqueta
              </button>
              <button
                type="button"
                onClick={() => { void copiar(); }}
                className="min-h-[44px] px-4 rounded-xl border border-bam-line bg-white hover:bg-bam-paper text-bam-petrol text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy size={16} aria-hidden="true" /> Copiar enlace
              </button>
            </div>
          ) : undefined
        }
      >
        {dibujo ? (
          <>
            <div className="flex justify-center">
              <Etiqueta dibujo={dibujo} folio={nombre} departamento={departamento} />
            </div>
            <ul className="text-sm text-slate-700 space-y-1.5 list-disc pl-5">
              <li>Quien es del equipo de BAM lo escanea y abre este ticket para trabajarlo.</li>
              <li>El cliente ve en qué va y, si ya se cerró, pide soporte otra vez sobre lo mismo.</li>
              <li>Pide iniciar sesión, y a quien no le toca el ticket no le muestra nada. La etiqueta no lleva nombres ni el título.</li>
            </ul>
          </>
        ) : (
          <p className="text-sm text-slate-700">No se pudo armar el QR de este ticket. Comparte el folio.</p>
        )}
      </HojaInferior>

      {abierta && dibujo
        ? createPortal(
            <div className="etiqueta-impresion" aria-hidden="true">
              <Etiqueta dibujo={dibujo} folio={nombre} departamento={departamento} />
            </div>,
            document.body
          )
        : null}
    </>
  );
}
