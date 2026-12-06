import type { Config } from "tailwindcss";

// El marcado de la app se escribió con utilidades de Tailwind v3 pero durante
// meses no hubo Tailwind instalado: un shim hecho a mano cubría ~39% de las
// clases y el resto no hacía nada. Este config restituye el generador real.
// `important` mantiene la prioridad que el shim conseguía con !important, para
// que las utilidades sigan ganando a las reglas de componente de globals.css.
//
// Paleta BAM oficial (ROUGH LOGO LEMA HEX.pdf):
//   Petróleo #0C3148 · Rojo #D72828 · Naranja #F07F12 · Dorado #FBBF48 · Arena #EAE2B7
// `blue` e `indigo` se remapean a rampas tonales de Petróleo BAM para unificar
// el sistema sin romper la legibilidad WCAG 2.1 AA/AAA ni degradados existentes.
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
        sans: ["var(--font-ui)", '"Segoe UI"', "Roboto", "Arial", "sans-serif"],
        display: ["var(--font-bam)", '"Century Gothic"', '"Segoe UI"', "Arial", "sans-serif"],
        mono: ["ui-monospace", '"Cascadia Mono"', "Consolas", '"Courier New"', "monospace"]
      },
      colors: {
        bam: {
          petrol: "#0C3148",
          petrolDark: "#071F2E",
          petrolMid: "#144666",
          crimson: "#D72828",
          crimsonDark: "#B31E1E",
          flame: "#F07F12",
          flameDark: "#9F4C04",
          gold: "#FBBF48",
          sand: "#EAE2B7",
          paper: "#F7F5EF",
          line: "#E6E1D3",
          night: "#071F2E",
          green: "#157F5F",
          sky: "#5E8DA7",
          muted: "#4A5B67"
        },
        blue: {
          50: "#EFF4F7",
          100: "#D9E6ED",
          200: "#B5CEDC",
          300: "#85AEC4",
          400: "#5387A4",
          500: "#255D7D",
          600: "#0C3148",
          700: "#09273A",
          800: "#071E2D",
          900: "#051622",
          950: "#030E16"
        },
        indigo: {
          50: "#F4F6F8",
          100: "#E1EBF0",
          200: "#BDD2DD",
          300: "#8FB2C5",
          400: "#5E8DA7",
          500: "#2C6382",
          600: "#144666",
          700: "#0E3650",
          800: "#0A283C",
          900: "#071F2E",
          950: "#04131D"
        }
      }
    }
  },
  plugins: []
};

export default config;
