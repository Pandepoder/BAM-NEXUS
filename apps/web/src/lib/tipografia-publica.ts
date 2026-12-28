import localFont from "next/font/local";

/**
 * La letra de BAM NEXUS, servida de forma local (cero dependencias de red). Es la única: la jerarquía
 * la hacen el tamaño y sus dos pesos, normal y negrita.
 */
export const tipografiaBam = localFont({
  src: [
    { path: "../fonts/century-gothic-regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/century-gothic-bold.ttf", weight: "700", style: "normal" },
    { path: "../fonts/century-gothic-bold-italic.ttf", weight: "700", style: "italic" }
  ],
  variable: "--font-bam",
  display: "swap",
  fallback: ["Century Gothic", "Segoe UI", "Roboto", "Arial", "sans-serif"]
});
