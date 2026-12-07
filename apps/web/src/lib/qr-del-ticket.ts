import { create } from "qrcode";

import { esUuid } from "@/lib/ids";

/**
 * El QR de un ticket (diciembre de 2026): una etiqueta que se imprime y se pega en el equipo o en la hoja de
 * entrega. Quien la escanea llega a la ficha del ticket (`/tickets/<id>`):
 *
 * - el equipo de BAM lo abre para trabajarlo;
 * - el cliente ve en qué va y, si el pedido ya se cerró, pide soporte otra vez sobre lo mismo.
 *
 * El QR solo lleva el enlace con el id del ticket, ni nombres ni el título: la etiqueta queda a la vista de
 * cualquiera. Abrirlo pide iniciar sesión (el middleware regresa a la ficha después) y la ficha aplica el
 * alcance de siempre: a quien no le toca ese ticket le responde «no existe».
 *
 * Se arma en el teléfono o la computadora con la librería `qrcode`, sin servicios de fuera.
 */

/** El enlace que lleva el QR. `null` si el id o el origen no sirven. */
export function enlaceDelTicket(origen: string, ticketId: string): string | null {
  if (!esUuid(ticketId)) return null;
  let url: URL;
  try {
    url = new URL(origen);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return `${url.origin}/tickets/${ticketId}`;
}

export type MatrizQr = {
  /** Módulos por lado, sin el margen. */
  tamano: number;
  oscuro: (fila: number, columna: number) => boolean;
};

/** Corrección «M»: aguanta un rayón o un poco de suciedad en la etiqueta sin hacer el QR muy denso. */
export function matrizQr(texto: string): MatrizQr {
  const { modules } = create(texto, { errorCorrectionLevel: "M" });
  const { size, data } = modules;
  return { tamano: size, oscuro: (fila, columna) => Boolean(data[fila * size + columna]) };
}

/**
 * Un solo trazo SVG para los módulos oscuros, una tira por cada racha en una fila: `x` es la columna y `y` la
 * fila, en unidades de módulo. Se dibuja con React, sin meter HTML.
 */
export function trazoQr(matriz: MatrizQr): string {
  const partes: string[] = [];
  for (let fila = 0; fila < matriz.tamano; fila++) {
    let columna = 0;
    while (columna < matriz.tamano) {
      if (!matriz.oscuro(fila, columna)) {
        columna++;
        continue;
      }
      let fin = columna;
      while (fin < matriz.tamano && matriz.oscuro(fila, fin)) fin++;
      partes.push(`M${columna} ${fila}h${fin - columna}v1h-${fin - columna}z`);
      columna = fin;
    }
  }
  return partes.join("");
}
