import type { Config } from "tailwindcss";
import colores from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";

// El marcado de la app se escribió con utilidades de Tailwind v3 pero durante
// meses no hubo Tailwind instalado: un shim hecho a mano cubría ~39% de las
// clases y el resto no hacía nada. Este config restituye el generador real.
// `important` mantiene la prioridad que el shim conseguía con !important, para
// que las utilidades sigan ganando a las reglas de componente de globals.css.
//
// Los colores, radios, sombras y letras salen de app/tokens.css. `slate`/`gray` se tiñen de petróleo
// y papel para que el marcado existente hable la marca sin tocar pantalla por pantalla.
const canal = (nombre: string) => `rgb(var(--${nombre}) / <alpha-value>)`;

const papelYTinta = {
  50: canal("neutro-50"), 100: canal("neutro-100"), 200: canal("neutro-200"), 300: canal("neutro-300"),
  400: canal("neutro-400"), 500: canal("neutro-500"), 600: canal("neutro-600"), 700: canal("neutro-700"),
  800: canal("neutro-800"), 900: canal("bam-petroleo"), 950: canal("bam-noche")
};

const AZUL = { 50: "#EFF4F7", 100: "#D9E6ED", 200: "#B5CEDC", 300: "#85AEC4", 400: "#5387A4", 500: "#255D7D", 600: "#0C3148", 700: "#09273A", 800: "#071E2D", 900: "#051622", 950: "#030E16" };
const INDIGO = { 50: "#F4F6F8", 100: "#E1EBF0", 200: "#BDD2DD", 300: "#8FB2C5", 400: "#5E8DA7", 500: "#2C6382", 600: "#144666", 700: "#0E3650", 800: "#0A283C", 900: "#071F2E", 950: "#04131D" };

/* ── Modo oscuro ─────────────────────────────────────────────────────────────
   Un mismo nombre (`red-700`) sirve de texto, de fondo y de borde, y en oscuro cada uno va a un lado
   distinto: el texto se aclara y el fondo se apaga. Por eso las tres familias se separan en variables. */
type Paleta = Record<string, string>;
const PALETAS: Record<string, Paleta> = {
  amber: colores.amber, red: colores.red, rose: colores.rose, purple: colores.purple,
  emerald: { ...colores.emerald, 600: "#047857", 700: "#065f46" }, blue: AZUL, indigo: INDIGO
};
const PETROLEO = [14, 48, 70];
const partes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mezcla = (hex: string, parte: number) => partes(hex).map((v, i) => Math.round(v * parte + (PETROLEO[i] ?? 0) * (1 - parte))).join(" ");
const TEXTO_OSCURO: Paleta = { 500: "300", 600: "300", 700: "200", 800: "200", 900: "100", 950: "50" };
const FONDO_OSCURO: Record<string, number> = { 50: 0.2, 100: 0.3, 200: 0.4 };
const BORDE_OSCURO: Record<string, number> = { 50: 0.25, 100: 0.35, 200: 0.42, 300: 0.55 };

const claro: Paleta = {};
const oscuro: Paleta = {};
const familia = (uso: "tx" | "bg" | "bd") =>
  Object.fromEntries(Object.entries(PALETAS).map(([nombre, paleta]) => [nombre, Object.fromEntries(Object.keys(paleta).map((tono) => {
    const v = `${uso}-${nombre}-${tono}`;
    const hex = paleta[tono] ?? "#000000";
    const petroleo = nombre === "blue" || nombre === "indigo";
    claro[`--${v}`] = partes(hex).join(" ");
    const parte = (uso === "bg" ? FONDO_OSCURO : BORDE_OSCURO)[tono];
    if (uso === "tx" && TEXTO_OSCURO[tono]) oscuro[`--${v}`] = partes(paleta[petroleo ? "200" : TEXTO_OSCURO[tono]] ?? hex).join(" ");
    else if (uso !== "tx" && parte) oscuro[`--${v}`] = mezcla(paleta["400"] ?? hex, parte);
    else if (petroleo && Number(tono) >= 500) oscuro[`--${v}`] = `var(--${uso === "bd" ? "filo-petroleo" : tono === "700" ? "fondo-petroleo-claro" : "fondo-petroleo"})`;
    return [tono, canal(v)];
  }))]));

const TEXTO = {
  ...familia("tx"),
  slate: { 900: canal("tinta"), 950: canal("tinta") },
  gray: { 900: canal("tinta"), 950: canal("tinta") },
  bam: { petrol: canal("tinta"), night: canal("tinta"), muted: canal("tinta-suave"), crimson: canal("tinta-roja"), crimsonDark: canal("tinta-roja"), flameDark: canal("tinta-flama") }
};
const FONDO = {
  ...familia("bg"),
  white: canal("superficie"),
  luz: canal("bam-blanco"),
  realce: canal("realce"),
  slate: { 900: canal("fondo-petroleo") },
  gray: { 900: canal("fondo-petroleo") },
  bam: { petrol: canal("fondo-petroleo"), night: canal("fondo-petroleo"), petrolMid: canal("fondo-petroleo-claro"), paper: canal("neutro-50") }
};
const BORDE = {
  ...familia("bd"),
  slate: { 900: canal("filo-petroleo") },
  bam: { petrol: canal("filo-petroleo"), night: canal("filo-petroleo") }
};

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
    "../../packages/ui/*.{ts,tsx}"
  ],
  important: true,
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-bam)", '"Century Gothic"', '"Segoe UI"', "Roboto", "Arial", "sans-serif"],
        mono: ["ui-monospace", '"Cascadia Mono"', "Consolas", '"Courier New"', "monospace"]
      },
      // Century Gothic solo tiene dos pesos: normal para leer y negrita para lo que manda.
      fontWeight: { medium: "400", semibold: "400", bold: "700", extrabold: "700", black: "700" },
      // Escala 36, 24, 18, 15, 14 y 12 px; 30 y 20 son solo de títulos y los pone nexus.css.
      fontSize: {
        xs: ["var(--text-12)", { lineHeight: "1.35" }],
        sm: ["var(--text-14)", { lineHeight: "1.45" }],
        base: ["var(--text-15)", { lineHeight: "1.5" }],
        lg: ["var(--text-18)", { lineHeight: "1.4" }],
        xl: ["var(--text-18)", { lineHeight: "1.4" }],
        "2xl": ["var(--text-24)", { lineHeight: "1.25" }],
        "3xl": ["var(--text-24)", { lineHeight: "1.25" }],
        "4xl": ["var(--text-36)", { lineHeight: "1.1" }],
        "5xl": ["var(--text-36)", { lineHeight: "1.1" }]
      },
      // 12 px en controles, 20 px en tarjetas; las píldoras usan `rounded-full`.
      borderRadius: {
        md: "var(--radius-control)",
        lg: "var(--radius-control)",
        xl: "var(--radius-control)",
        "2xl": "var(--radius-card)",
        "3xl": "var(--radius-card)"
      },
      boxShadow: {
        sm: "var(--shadow-1)",
        DEFAULT: "var(--shadow-1)",
        md: "var(--shadow-2)",
        lg: "var(--shadow-3)",
        xl: "var(--shadow-3)",
        "2xl": "var(--shadow-3)"
      },
      textColor: TEXTO,
      backgroundColor: FONDO,
      gradientColorStops: FONDO,
      borderColor: BORDE,
      divideColor: BORDE,
      ringColor: BORDE,
      colors: {
        white: canal("bam-blanco"),
        // El verde de «confirmar» y WhatsApp: el 600 de fábrica daba 3.7:1 con texto blanco.
        emerald: { 600: "#047857", 700: "#065f46" },
        slate: papelYTinta,
        gray: papelYTinta,
        bam: {
          petrol: canal("bam-petroleo"),
          petrolDark: canal("bam-noche"),
          petrolMid: canal("bam-petroleo-claro"),
          crimson: canal("bam-rojo"),
          crimsonDark: canal("bam-rojo-hondo"),
          flame: canal("bam-flama"),
          flameDark: canal("bam-flama-honda"),
          gold: canal("bam-dorado"),
          sand: canal("bam-arena"),
          paper: canal("bam-papel"),
          line: canal("neutro-200"),
          night: canal("bam-petroleo"),
          green: canal("bam-verde"),
          sky: "#5E8DA7",
          muted: canal("bam-petroleo-suave")
        },
        blue: AZUL,
        indigo: INDIGO
      }
    }
  },
  plugins: [plugin((api) => { api.addBase({ ":root": claro, ':root:has(.shell[data-tema="oscuro"])': oscuro }); })]
};

export default config;
