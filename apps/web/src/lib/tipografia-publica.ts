import localFont from "next/font/local";

/**
 * Tipografía oficial BAM (Century Gothic) servida de forma local:
 * cero dependencias externas de red en compilación ni en producción.
 * En BAM NEXUS es la letra de los titulares (`--font-bam`).
 */
export const tipografiaBam = localFont({
  src: [
    { path: "../fonts/century-gothic-regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/century-gothic-bold.ttf", weight: "700", style: "normal" }
  ],
  variable: "--font-bam",
  display: "swap",
  fallback: ["Century Gothic", "Segoe UI", "Roboto", "Arial", "sans-serif"]
});

/**
 * Letra de la interfaz de BAM NEXUS (Figtree, licencia OFL en `fonts/figtree-LICENSE.txt`):
 * más legible que Century Gothic en tamaños chicos, tablas y formularios. También local.
 */
export const tipografiaInterfaz = localFont({
  src: [{ path: "../fonts/figtree-latin-wght-normal.woff2", weight: "300 900", style: "normal" }],
  variable: "--font-ui",
  display: "swap",
  fallback: ["Segoe UI", "Roboto", "Arial", "sans-serif"]
});
