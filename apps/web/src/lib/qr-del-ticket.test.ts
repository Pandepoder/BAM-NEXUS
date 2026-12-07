import { toString } from "qrcode";
import { describe, expect, it } from "vitest";

import { enlaceDelTicket, matrizQr, trazoQr } from "./qr-del-ticket";

const ID = "3f2b8c1e-9a47-4d2b-8e6f-1c2d3e4f5a6b";
const ENLACE = `https://nexus.bam.mx/tickets/${ID}`;

/** Las casillas oscuras de nuestro trazo («M<col> <fila>h<n>v1h-<n>z»). */
function casillasDeNuestroTrazo(trazo: string): Set<string> {
  const casillas = new Set<string>();
  for (const [, col, fila, largo] of trazo.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(largo); i++) casillas.add(`${fila},${Number(col) + i}`);
  }
  return casillas;
}

/** Las casillas oscuras del SVG que dibuja la propia librería (`M x y+0.5`, `m dx 0`, `h n`). */
async function casillasDeLaLibreria(texto: string): Promise<Set<string>> {
  const svg = await toString(texto, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const d = /<path[^>]*stroke="#000000"[^>]*d="([^"]+)"/.exec(svg)?.[1] ?? "";
  const casillas = new Set<string>();
  let x = 0;
  let fila = 0;
  for (const [, cmd, a, b] of d.matchAll(/([Mmh])(-?[\d.]+)(?: (-?[\d.]+))?/g)) {
    if (cmd === "M") {
      x = Number(a);
      fila = Number(b) - 0.5;
    } else if (cmd === "m") x += Number(a);
    else {
      for (let i = 0; i < Number(a); i++) casillas.add(`${fila},${x + i}`);
      x += Number(a);
    }
  }
  return casillas;
}

describe("el enlace del QR", () => {
  it("lleva a la ficha del ticket en el mismo sitio, sin nada más", () => {
    expect(enlaceDelTicket("https://nexus.bam.mx", ID)).toBe(ENLACE);
    expect(enlaceDelTicket("https://nexus.bam.mx/tickets/otro?x=1#y", ID)).toBe(ENLACE);
    expect(enlaceDelTicket("http://localhost:3100", ID)).toBe(`http://localhost:3100/tickets/${ID}`);
  });

  it("no se arma con un id que no es de ticket ni con un origen raro", () => {
    expect(enlaceDelTicket("https://nexus.bam.mx", "BAM-0012")).toBeNull();
    expect(enlaceDelTicket("https://nexus.bam.mx", `${ID}/../../admin-usuarios`)).toBeNull();
    expect(enlaceDelTicket("javascript:alert(1)", ID)).toBeNull();
    expect(enlaceDelTicket("no es una dirección", ID)).toBeNull();
  });
});

describe("el dibujo del QR", () => {
  it("es el mismo que dibuja la librería, módulo por módulo y sin voltearse", async () => {
    const nuestras = casillasDeNuestroTrazo(trazoQr(matrizQr(ENLACE)));
    const suyas = await casillasDeLaLibreria(ENLACE);
    expect(suyas.size).toBeGreaterThan(100);
    expect([...nuestras].sort()).toEqual([...suyas].sort());
  });

  it("con el enlace de un ticket queda chico para una etiqueta", () => {
    const { tamano } = matrizQr(ENLACE);
    // Versión 1 = 21 módulos; cada versión suma 4. Un enlace así cabe en la 4 o la 5.
    expect((tamano - 17) % 4).toBe(0);
    expect(tamano).toBeLessThanOrEqual(41);
  });

  it("tiene los tres cuadros de las esquinas donde los busca la cámara", () => {
    const m = matrizQr(ENLACE);
    const n = m.tamano;
    const esCuadro = (f0: number, c0: number) => {
      for (let f = 0; f < 7; f++) {
        for (let c = 0; c < 7; c++) {
          const borde = f === 0 || f === 6 || c === 0 || c === 6;
          const centro = f >= 2 && f <= 4 && c >= 2 && c <= 4;
          if (m.oscuro(f0 + f, c0 + c) !== (borde || centro)) return false;
        }
      }
      return true;
    };
    expect(esCuadro(0, 0)).toBe(true);
    expect(esCuadro(0, n - 7)).toBe(true);
    expect(esCuadro(n - 7, 0)).toBe(true);
    expect(esCuadro(n - 7, n - 7)).toBe(false);
    // El módulo oscuro fijo de la norma: abajo a la izquierda, junto al cuadro.
    expect(m.oscuro(n - 8, 8)).toBe(true);
  });
});
