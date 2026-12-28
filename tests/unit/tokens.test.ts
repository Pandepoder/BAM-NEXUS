import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Los tokens del panel (`apps/web/app/tokens.css`): los pares de texto y fondo se leen (WCAG AA,
 * 4.5:1) también en el peor caso detrás del vidrio, y las hojas del panel no vuelven a escribir
 * colores sueltos.
 */
const hoja = (nombre: string) => readFileSync(resolve(process.cwd(), "apps/web/app", nombre), "utf8");
const hojaDeTokens = hoja("tokens.css");
// El modo oscuro es un bloque aparte que redefine una parte de los tokens.
const inicioOscuro = hojaDeTokens.indexOf(':root:has(.shell[data-tema="oscuro"]) {');
const finOscuro = hojaDeTokens.indexOf("\n}", inicioOscuro);
const tokens = hojaDeTokens.slice(0, inicioOscuro);
const tokensOscuros = hojaDeTokens.slice(inicioOscuro, finOscuro);

type Color = [number, number, number];

function primitivo(nombre: string, donde = tokens): Color {
  const m = new RegExp(`--${nombre}:\\s*(?:rgb\\()?(\\d+) (\\d+) (\\d+)\\)?;`).exec(donde);
  if (!m) throw new Error(`No existe el primitivo --${nombre}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

type Mancha = { nombre: string; color: Color; rx: number; ry: number; x: number; y: number; centro: number; medio: number; corte: number };

/** Las tres capas de la malla, tal como están escritas en `--malla-*`. */
function capasDeMalla(donde = tokens): Mancha[][] {
  const forma = /radial-gradient\(([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%, rgb\(var\(--([\w-]+)\) \/ ([\d.]+)\), rgb\(var\(--[\w-]+\) \/ ([\d.]+)\) ([\d.]+)%, transparent\)/g;
  return [...donde.matchAll(/--malla-(?:fondo|medio|frente):\r?\n([\s\S]*?);/g)].map((capa) =>
    [...(capa[1] ?? "").matchAll(forma)].map((m) => {
      const n = (i: number) => Number(m[i]);
      return { nombre: m[5] ?? "", color: primitivo(m[5] ?? ""), rx: n(1), ry: n(2), x: n(3), y: n(4), centro: n(6), medio: n(7), corte: n(8) };
    })
  );
}

/** Color de la página en un punto (0 a 1) con el scroll en `avance`: las manchas se suman y se traslapan. */
function malla(px: number, py: number, avance: number, donde = tokens, base = primitivo("bam-papel")): Color {
  const subida = [6, 15, 26]; // vh que sube cada capa (`scroll.css`)
  let color = base;
  capasDeMalla(donde).forEach((capa, i) => {
    // Cada capa sobresale 12 % a los lados y 30 % arriba y abajo (`.nx-malla > span`).
    const x = ((px + 0.12) / 1.24) * 100;
    const y = ((py + 0.3 + ((subida[i] ?? 0) / 100) * avance) / 1.6) * 100;
    for (const m of [...capa].reverse()) {
      const d = Math.hypot((x - m.x) / m.rx, (y - m.y) / m.ry) * 100;
      const alfa = d <= m.corte ? m.centro + ((m.medio - m.centro) * d) / m.corte : d < 100 ? (m.medio * (100 - d)) / (100 - m.corte) : 0;
      color = sobre(m.color, color, alfa);
    }
  });
  return color;
}

/** Opacidad declarada de una superficie de vidrio, p. ej. `rgb(var(--bam-noche) / 0.85)`. */
function opacidad(nombre: string, donde = tokens): number {
  const m = new RegExp(`--${nombre}:\\s*rgb\\(var\\(--[\\w-]+\\) / ([\\d.]+)\\)`).exec(donde);
  if (!m) throw new Error(`No existe --${nombre} con opacidad`);
  return Number(m[1]);
}

const sobre = (frente: Color, fondo: Color, a: number): Color =>
  [0, 1, 2].map((i) => Math.round((frente[i] ?? 0) * a + (fondo[i] ?? 0) * (1 - a))) as Color;

function luminancia(c: Color): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Color;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: Color, b: Color): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (claro + 0.05) / (oscuro + 0.05);
}

const blanco = primitivo("bam-blanco");
const papel = primitivo("bam-papel");
const petroleo = primitivo("bam-petroleo");
const suave = primitivo("bam-petroleo-suave");
const noche = primitivo("bam-noche");
const arena = primitivo("bam-arena");
const dorado = primitivo("bam-dorado");

// Peor caso: detrás de la barra lateral puede pasar algo blanco; detrás de las barras de papel, algo oscuro.
const vidrioMenu = sobre(noche, blanco, opacidad("glass-nav-bg"));
const vidrioBarra = sobre(papel, noche, opacidad("glass-bar-bg"));

describe("tokens: contraste AA", () => {
  const pares: [string, Color, Color][] = [
    ["texto sobre tarjeta", petroleo, blanco],
    ["texto sobre papel", petroleo, papel],
    ["texto secundario sobre tarjeta", suave, blanco],
    ["texto secundario sobre papel", suave, papel],
    ["blanco sobre rojo", blanco, primitivo("bam-rojo")],
    ["rojo hondo sobre su superficie", primitivo("bam-rojo-hondo"), [251, 232, 232]],
    ["flama honda sobre su superficie", primitivo("bam-flama-honda"), [254, 243, 225]],
    ["verde hondo sobre su superficie", primitivo("bam-verde-hondo"), [221, 243, 234]],
    ["petróleo sobre flama", petroleo, primitivo("bam-flama")],
    ["arena sobre el menú de vidrio", arena, vidrioMenu],
    ["dorado sobre el menú de vidrio", dorado, vidrioMenu],
    ["texto sobre la barra de vidrio", petroleo, vidrioBarra],
    ["texto secundario sobre la barra de vidrio", suave, vidrioBarra]
  ];

  it.each(pares)("%s", (_nombre, frente, fondo) => {
    expect(contraste(frente, fondo)).toBeGreaterThanOrEqual(4.5);
  });

  it("el aro de foco se distingue sobre claro y sobre oscuro (3:1)", () => {
    expect(contraste(primitivo("bam-flama-honda"), papel)).toBeGreaterThanOrEqual(3);
    expect(contraste(dorado, noche)).toBeGreaterThanOrEqual(3);
  });
});

describe("tokens: la malla de color y las tarjetas de vidrio", () => {
  const textos = ["bam-petroleo", "bam-petroleo-suave", "neutro-400", "neutro-500", "bam-flama-honda", "bam-rojo-hondo", "bam-verde-hondo"];

  it("la malla usa los cinco colores de BAM en tres capas", () => {
    const capas = capasDeMalla();
    expect(capas).toHaveLength(3);
    expect(new Set(capas.flat().map((m) => m.nombre))).toEqual(new Set(["bam-arena", "bam-petroleo", "bam-petroleo-claro", "bam-flama", "bam-dorado", "bam-rojo"]));
  });

  it.each([0, 0.5, 1])("en el punto más oscuro de la mezcla el texto se lee, suelto y sobre vidrio (scroll %d)", (avance) => {
    const puntos: Color[] = [];
    for (let x = 0; x <= 40; x++) for (let y = 0; y <= 40; y++) puntos.push(malla(x / 40, y / 40, avance));
    const pagina = puntos.reduce((peor, c) => (luminancia(c) < luminancia(peor) ? c : peor));
    const tarjeta = sobre(blanco, pagina, opacidad("card-bg"));
    for (const texto of textos) {
      expect(contraste(primitivo(texto), pagina), `${texto} sobre la página`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(primitivo(texto), tarjeta), `${texto} sobre la tarjeta`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("tokens: modo oscuro", () => {
  const pagina = primitivo("surface-page", tokensOscuros);
  const puntos = (avance: number) => Array.from({ length: 41 * 41 }, (_, i) => malla((i % 41) / 40, Math.floor(i / 41) / 40, avance, tokensOscuros, pagina));

  it("en la malla destaca #0C3148: es el color más cercano en la mayor parte de la pantalla", () => {
    const rivales = ["bam-petroleo", "bam-flama", "bam-dorado", "bam-rojo", "bam-arena"].map((n) => primitivo(n)).concat([pagina]);
    const lejos = (a: Color, b: Color) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const p = puntos(0);
    const deEl = p.filter((c) => rivales.every((r) => lejos(c, petroleo) <= lejos(c, r)));
    expect(deEl.length / p.length).toBeGreaterThan(0.6);
  });

  it.each([0, 0.5, 1])("en el punto más claro de la mezcla el texto se lee, suelto y sobre vidrio (scroll %d)", (avance) => {
    const clara = puntos(avance).reduce((peor, c) => (luminancia(c) > luminancia(peor) ? c : peor));
    const tarjeta = sobre(blanco, clara, opacidad("card-bg", tokensOscuros));
    for (const texto of ["tinta", "tinta-suave", "neutro-400", "tinta-roja", "tinta-flama", "tinta-verde"]) {
      const color = primitivo(texto, tokensOscuros);
      expect(contraste(color, clara), `${texto} sobre la página`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(color, tarjeta), `${texto} sobre la tarjeta`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(color, primitivo("superficie", tokensOscuros)), `${texto} sobre una ventana`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los botones y los avisos se leen", () => {
    expect(contraste(blanco, primitivo("fondo-petroleo", tokensOscuros))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(blanco, primitivo("fondo-petroleo-claro", tokensOscuros))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(primitivo("tinta-roja", tokensOscuros), primitivo("status-danger-surface", tokensOscuros))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(primitivo("tinta-flama", tokensOscuros), primitivo("status-warning-surface", tokensOscuros))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(primitivo("tinta-verde", tokensOscuros), primitivo("status-success-surface", tokensOscuros))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("tokens: fuente única", () => {
  it.each(["globals.css", "workspace-design.css", "nexus.css", "piezas.css", "botones.css", "scroll.css", "entrada.css"])("%s no escribe colores sueltos", (nombre) => {
    const sinComentarios = hoja(nombre).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(sinComentarios.match(/#[0-9a-f]{3,8}\b(?![\w-])|rgba?\(\s*\d[^)]*\)/gi) ?? []).toEqual([]);
  });
});
