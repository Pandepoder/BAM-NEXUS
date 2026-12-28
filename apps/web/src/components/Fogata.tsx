"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { Pause, Play } from "lucide-react";

/** Contorno exterior de la llama del logotipo (`bam-firma-fuego.svg`), relleno y con el pie alargado. */
const LLAMA =
  "M536.5 270.3C537.6 271.1 538.7 271.9 539.7 272.7C575.9 300.6 557.9 337.5 574.3 372.3C579.1 382.6 587 389.9 594.4 398.1C616.4 422.8 644.7 453.9 646.5 488.8C647.2 501.7 644.5 515.1 638 526.4C628 556 634 640 662 760L418 760C440 650 446 580 435.8 523.5C429.4 495.5 435.1 474 449 449.6C455.2 438.6 462.8 427.1 464.7 414.5C465.8 407.9 465 401.5 464.5 395C471.4 397.6 477 402.1 481.6 407.8C487.6 415.3 491.7 424.2 493.8 433.5C496.1 443.7 496.1 471.7 507.5 476.1C510.1 477.1 512.6 477 515 475.5C518.1 473.6 519.5 469.9 520 466.5C520.8 460.5 519.7 454.5 517.5 448.9C511.3 432.8 500.3 419 495.3 402.3C492.2 391.6 491.7 380.4 493.7 369.5C499.6 337.5 525.2 324 534.7 296.3C536.8 290 537.4 283.1 536.7 276.5Z";

/** El lienzo mide 1200 × 200: 200 es lo que hay libre bajo la frase, así que al centro nada pasa de ahí. */
const ANCHO = 1200;
const ALTO = 200;
const PROPORCION = 492 / 244;

type Lengua = Readonly<{ x: number; ancho: number; alto: number; ciclo: number; espejo?: boolean }>;

/** De atrás hacia delante. A los lados las lenguas suben más: enmarcan el lema sin quedar detrás. */
const CAPAS: readonly Readonly<{ color: string; lenguas: readonly Lengua[] }>[] = [
  {
    color: "rojo",
    lenguas: [
      { x: 60, ancho: 210, alto: 250, ciclo: 4.7 },
      { x: 190, ancho: 220, alto: 300, ciclo: 4.1, espejo: true },
      { x: 306, ancho: 200, alto: 226, ciclo: 4.9 },
      { x: 432, ancho: 170, alto: 186, ciclo: 4.3, espejo: true },
      { x: 536, ancho: 160, alto: 160, ciclo: 4.6 },
      { x: 652, ancho: 170, alto: 176, ciclo: 4.0, espejo: true },
      { x: 770, ancho: 180, alto: 204, ciclo: 4.8 },
      { x: 904, ancho: 210, alto: 246, ciclo: 4.4, espejo: true },
      { x: 1034, ancho: 210, alto: 298, ciclo: 5.0 },
      { x: 1146, ancho: 220, alto: 280, ciclo: 4.2, espejo: true }
    ]
  },
  {
    color: "naranja",
    lenguas: [
      { x: 120, ancho: 170, alto: 190, ciclo: 3.9 },
      { x: 256, ancho: 170, alto: 206, ciclo: 3.6 },
      { x: 376, ancho: 150, alto: 158, ciclo: 4.2, espejo: true },
      { x: 484, ancho: 130, alto: 116, ciclo: 3.7 },
      { x: 594, ancho: 140, alto: 128, ciclo: 4.0 },
      { x: 710, ancho: 130, alto: 120, ciclo: 3.5, espejo: true },
      { x: 828, ancho: 160, alto: 172, ciclo: 4.1 },
      { x: 954, ancho: 170, alto: 200, ciclo: 3.8, espejo: true },
      { x: 1084, ancho: 160, alto: 176, ciclo: 4.3 }
    ]
  },
  {
    color: "dorado",
    lenguas: [
      { x: 66, ancho: 120, alto: 96, ciclo: 3.4, espejo: true },
      { x: 196, ancho: 130, alto: 112, ciclo: 3.1 },
      { x: 318, ancho: 120, alto: 104, ciclo: 3.6, espejo: true },
      { x: 432, ancho: 110, alto: 74, ciclo: 3.2 },
      { x: 540, ancho: 110, alto: 66, ciclo: 3.5, espejo: true },
      { x: 652, ancho: 110, alto: 76, ciclo: 3.0 },
      { x: 768, ancho: 120, alto: 82, ciclo: 3.7 },
      { x: 892, ancho: 130, alto: 116, ciclo: 3.3, espejo: true },
      { x: 1016, ancho: 120, alto: 98, ciclo: 3.6 },
      { x: 1136, ancho: 130, alto: 108, ciclo: 3.2, espejo: true }
    ]
  }
];

/**
 * Dónde nace cada brasa (% del ancho visible), cuánto mide, cuánto se ladea y cuánto tarda en apagarse.
 * Las de los lados suben alto; las del centro se apagan antes de llegar a los textos.
 */
const BRASAS = [
  { x: 4, talla: 4, ladeo: 14, ciclo: 7.2, lado: true },
  { x: 49, talla: 3, ladeo: -14, ciclo: 5.6, lado: false },
  { x: 92, talla: 5, ladeo: -12, ciclo: 9.4, lado: true },
  { x: 32, talla: 3, ladeo: 16, ciclo: 5.8, lado: false },
  { x: 11, talla: 3, ladeo: -12, ciclo: 8.9, lado: true },
  { x: 66, talla: 4, ladeo: -16, ciclo: 6.4, lado: false },
  { x: 88, talla: 3, ladeo: 12, ciclo: 7.8, lado: true },
  { x: 41, talla: 4, ladeo: -12, ciclo: 6.1, lado: false },
  { x: 7, talla: 5, ladeo: 12, ciclo: 9.1, lado: true },
  { x: 74, talla: 3, ladeo: 14, ciclo: 5.4, lado: false },
  { x: 96, talla: 4, ladeo: -14, ciclo: 8.3, lado: true },
  { x: 57, talla: 3, ladeo: 12, ciclo: 6.7, lado: false }
] as const;

const pct = (n: number) => `${Number((n * 100).toFixed(2))}%`;

function estiloDeLengua({ x, ancho, alto, ciclo }: Lengua, i: number) {
  const altoTotal = ancho * PROPORCION;
  return {
    left: pct((x - ancho / 2) / ANCHO),
    width: pct(ancho / ANCHO),
    bottom: pct((alto - altoTotal) / ALTO),
    // Se mece desde el borde de abajo de la columna, no desde el pie, que queda escondido.
    transformOrigin: `50% ${pct(alto / altoTotal)}`,
    animationDuration: `${ciclo}s`,
    animationDelay: `-${((i * 1.37) % ciclo).toFixed(2)}s`
  } satisfies CSSProperties;
}

/**
 * La fogata de las pantallas de acceso: tres capas de lenguas con la forma de la llama de BAM y unas brasas
 * que se apagan antes de llegar a la firma. Es decoración. En el teléfono solo quedan las brasas, y suben una
 * vez; en escritorio no se detiene, así que lleva su botón de pausa (WCAG 2.2.2).
 */
export function Fogata() {
  const [enPausa, setEnPausa] = useState(false);
  return (
    <>
      <div className="fogata" data-pausa={enPausa} aria-hidden="true">
        <div className="fogata__lenguas">
          {CAPAS.map(({ color, lenguas }) => (
            <div key={color} className={`fogata__capa fogata__capa--${color}`}>
              {lenguas.map((lengua, i) => (
                <svg key={lengua.x} viewBox="418 268 244 492" className="fogata__lengua" style={estiloDeLengua(lengua, i)}>
                  <path d={LLAMA} transform={lengua.espejo ? "matrix(-1 0 0 1 1080 0)" : undefined} />
                </svg>
              ))}
            </div>
          ))}
        </div>
        {BRASAS.map(({ x, talla, ladeo, ciclo, lado }, i) => (
          <span
            key={x}
            className={lado ? "fogata__brasa fogata__brasa--lado" : "fogata__brasa"}
            style={{ left: `${x}%`, width: talla, height: talla, "--ladeo": `${ladeo}px`, "--ciclo": `${ciclo}s`, "--turno": i } as CSSProperties}
          />
        ))}
      </div>
      <button
        type="button"
        className="fogata-pausa"
        onClick={() => setEnPausa((v) => !v)}
        aria-label={enPausa ? "Reanudar la animación del fuego" : "Pausar la animación del fuego"}
      >
        {enPausa ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
      </button>
    </>
  );
}
