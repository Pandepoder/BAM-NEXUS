import { ZONA } from "./fechas-nexo";

/** Las cuentas de las piezas de datos. Sin base de datos: valen en el servidor y en el navegador. */

/**
 * Los puntos de una minigráfica, de izquierda a derecha, dentro de `ancho` × `alto` con un margen de
 * 2 para que el trazo no se corte. Con menos de dos datos no hay historia que dibujar: `null`.
 */
export function puntosDeSparkline(serie: readonly number[], ancho: number, alto: number): string | null {
  if (serie.length < 2 || serie.some((v) => !Number.isFinite(v))) return null;
  const margen = 2;
  const minimo = Math.min(...serie);
  const rango = Math.max(...serie) - minimo;
  return serie
    .map((valor, i) => {
      const x = margen + (i * (ancho - margen * 2)) / (serie.length - 1);
      // Una serie plana va al centro: ni arriba ni abajo significaría algo.
      const y = rango === 0 ? alto / 2 : alto - margen - ((valor - minimo) / rango) * (alto - margen * 2);
      return `${redondear(x)},${redondear(y)}`;
    })
    .join(" ");
}

/**
 * El anillo de avance en dos medias vueltas. Se dibuja girando cada mitad (`transform`), así que los
 * grados van de -180 (no se ve) a 0 (media vuelta completa).
 */
export function avanceDelAnillo(cumplidos: number, total: number): { porcentaje: number; derecha: number; izquierda: number } {
  const fraccion = total > 0 ? Math.min(1, Math.max(0, cumplidos / total)) : 0;
  return {
    porcentaje: Math.round(fraccion * 100),
    derecha: redondear(Math.min(fraccion, 0.5) * 360 - 180),
    izquierda: redondear(Math.max(fraccion - 0.5, 0) * 360 - 180)
  };
}

/** El día como protagonista: número grande, día de la semana y mes, en la hora de BAM. */
export function fechaProtagonista(ahora: Date): { dia: string; semana: string; mes: string; iso: string } {
  const parte = (opciones: Intl.DateTimeFormatOptions, idioma = "es-MX") =>
    new Intl.DateTimeFormat(idioma, { timeZone: ZONA, ...opciones }).format(ahora);
  const semana = parte({ weekday: "long" });
  return {
    dia: parte({ day: "numeric" }),
    semana: semana.charAt(0).toUpperCase() + semana.slice(1),
    mes: parte({ month: "long" }),
    iso: parte({ year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA")
  };
}

/** «12 dic», en la hora de BAM. */
export function diaCorto(fechaIso: string): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "numeric", month: "short" }).format(new Date(fechaIso)).replace(".", "");
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}
