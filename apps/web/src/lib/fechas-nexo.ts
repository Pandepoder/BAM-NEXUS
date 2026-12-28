/**
 * Fechas de BAM NEXUS sin base de datos: sirven en el servidor y en el navegador.
 */

/** Zona horaria de la operación de BAM (sin horario de verano desde 2022). */
export const ZONA = "America/Mexico_City";

/** Medianoche de hoy en la zona de BAM, como instante UTC. */
export function inicioDelDia(ahora: Date): Date {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
  const desfase = desfaseDeZona(ahora);
  return new Date(`${partes}T00:00:00${desfase}`);
}

function desfaseDeZona(fecha: Date): string {
  const texto = new Intl.DateTimeFormat("en-US", { timeZone: ZONA, timeZoneName: "longOffset" }).format(fecha);
  const encontrado = /GMT([+-]\d{2}:\d{2})/.exec(texto);
  return encontrado?.[1] ?? "-06:00";
}

const DIA = 24 * 60 * 60 * 1000;

/**
 * Los bordes del día y de la semana de BAM (de lunes a domingo). Cada tramo incluye su inicio y no su
 * final: `[hoy, manana)`, `[lunes, proximoLunes)`.
 */
export function limitesDelCalendario(ahora: Date): { hoy: Date; manana: Date; lunes: Date; proximoLunes: Date } {
  const hoy = inicioDelDia(ahora);
  // A mediodía de Ciudad de México, la fecha en UTC es la misma: así sale el día de la semana correcto.
  const desdeElLunes = (new Date(hoy.getTime() + DIA / 2).getUTCDay() + 6) % 7;
  const lunes = new Date(hoy.getTime() - desdeElLunes * DIA);
  return { hoy, manana: new Date(hoy.getTime() + DIA), lunes, proximoLunes: new Date(lunes.getTime() + 7 * DIA) };
}

/** «Buenos días / tardes / noches» según la hora de BAM. */
export function saludoPorHora(ahora: Date): string {
  const hora = Number(new Intl.DateTimeFormat("en-US", { timeZone: ZONA, hour: "numeric", hourCycle: "h23" }).format(ahora));
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Cómo leer una fecha compromiso de un vistazo: «Vencido hace 2 días», «Vence hoy», «Vence mañana», «Vence el 12 dic». */
export function cuandoVence(fechaIso: string | null, ahora: Date): { texto: string; tono: "vencido" | "pronto" | "normal" } | null {
  if (!fechaIso) return null;
  const fecha = new Date(fechaIso);
  const dia = (d: Date) => inicioDelDia(d).getTime();
  const dias = Math.round((dia(fecha) - dia(ahora)) / (24 * 60 * 60 * 1000));
  // Lo que vence hoy sigue a tiempo hasta que termina el día, aunque ya haya pasado la hora.
  if (dias < 0) return { texto: dias === -1 ? "Vencido desde ayer" : `Vencido hace ${-dias} días`, tono: "vencido" };
  if (dias === 0) return { texto: "Vence hoy", tono: "pronto" };
  if (dias === 1) return { texto: "Vence mañana", tono: "pronto" };
  const etiqueta = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "numeric", month: "short" }).format(fecha).replace(".", "");
  return { texto: `Vence el ${etiqueta}`, tono: dias <= 7 ? "pronto" : "normal" };
}
