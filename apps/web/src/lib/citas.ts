/**
 * Citas con clientes (diciembre de 2026): nombres, límites y la hora de México. Sin base de datos: lo usan
 * las pantallas, las rutas y `citas-servicio.ts`, y se prueba en `citas.test.ts`.
 *
 * El cliente pide una reunión con una fecha preferida (y otra opcional); BAM la confirma con fecha,
 * responsable y enlace o lugar, o la rechaza. El enlace de Meet, Zoom o Teams lo pega BAM: no hay cuenta de
 * Google conectada para crearlo solo.
 */

export const MODALIDADES_CITA = {
  videollamada: { etiqueta: "Videollamada", ayuda: "Meet, Zoom o Teams: BAM te manda el enlace al confirmar." },
  presencial: { etiqueta: "En persona", ayuda: "En las oficinas de BAM o donde acuerden." },
  llamada: { etiqueta: "Llamada", ayuda: "BAM te llama al teléfono de tu perfil." }
} as const;

export type ModalidadCita = keyof typeof MODALIDADES_CITA;
export const CLAVES_MODALIDAD = Object.keys(MODALIDADES_CITA) as ModalidadCita[];

export function esModalidadCita(valor: unknown): valor is ModalidadCita {
  return typeof valor === "string" && Object.hasOwn(MODALIDADES_CITA, valor);
}

/** Colores de la paleta de estados de los tickets (`estados-incidencia.ts`), con contraste AA. */
export const ESTADOS_CITA = {
  solicitada: { etiqueta: "Por confirmar", color: "#7A5300", bg: "#FEF0C7", border: "#F5D67B" },
  confirmada: { etiqueta: "Confirmada", color: "#0F5E45", bg: "#DDF3EA", border: "#9FD9C1" },
  cancelada: { etiqueta: "Cancelada", color: "#55524A", bg: "#EEEDEA", border: "#D6D3CB" },
  rechazada: { etiqueta: "No se pudo agendar", color: "#A11B1B", bg: "#FBE0E0", border: "#F2B3B3" }
} as const;

export type EstadoCita = keyof typeof ESTADOS_CITA;

export const DURACIONES_CITA = [30, 60, 90] as const;
export type DuracionCita = (typeof DURACIONES_CITA)[number];

export function esDuracionCita(valor: unknown): valor is DuracionCita {
  return typeof valor === "number" && (DURACIONES_CITA as readonly number[]).includes(valor);
}

export const etiquetaDuracion = (minutos: number) => (minutos === 30 ? "30 min" : minutos === 60 ? "1 hora" : minutos === 90 ? "1 h 30 min" : `${minutos} min`);

export const LARGO_MOTIVO_CITA = { minimo: 10, maximo: 1000 } as const;
export const LARGO_LUGAR_CITA = 500;
export const LARGO_NOTA_CITA = 500;
export const LARGO_MOTIVO_CANCELACION = 300;
/** Un cliente no tiene más de 5 citas por confirmar o por venir: evita que se llene la lista de BAM. */
export const MAXIMO_CITAS_ABIERTAS = 5;
/** Con al menos media hora de aviso y no más allá de 6 meses. */
export const AVISO_MINIMO_MS = 30 * 60_000;
export const HORIZONTE_MAXIMO_MS = 180 * 24 * 60 * 60_000;

// ── Hora de México ───────────────────────────────────────────────────────────────────────────────
// BAM trabaja en la hora del centro de México, que no cambia de horario desde 2022 (UTC−6). Las citas se
// piden y se muestran en esa hora, sin importar dónde esté el teléfono de quien las ve.

export const ZONA_HORARIA_CITAS = "America/Mexico_City";
const DESFASE_MEXICO = "-06:00";

/** «2026-12-10» y «10:30» en hora de México → ISO en UTC. `null` si no es una fecha y hora reales. */
export function isoDeHoraMexico(fecha: string, hora: string): string | null {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const h = /^(\d{2}):(\d{2})$/.exec(hora);
  if (!f || !h) return null;
  const [mes, dia] = [Number(f[2]), Number(f[3])];
  const [horas, minutos] = [Number(h[1]), Number(h[2])];
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || horas > 23 || minutos > 59) return null;
  const d = new Date(`${fecha}T${hora}:00${DESFASE_MEXICO}`);
  if (Number.isNaN(d.getTime())) return null;
  // «31 de febrero» lo acepta Date (se pasa a marzo): se descarta si el día no sobrevive.
  if (partesEnMexico(d.toISOString()).fecha !== fecha) return null;
  return d.toISOString();
}

/** Una fecha ISO → fecha y hora de México, para llenar los campos `date` y `time`. */
export function partesEnMexico(iso: string): { fecha: string; hora: string } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_CITAS,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(iso));
  const v = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  return { fecha: `${v("year")}-${v("month")}-${v("day")}`, hora: `${v("hour")}:${v("minute")}` };
}

/** «Jueves 10 de diciembre, 10:30», en 24 horas como la agenda: igual en el servidor y en el teléfono. */
export function fechaHoraDeCita(iso: string): string {
  const texto = new Date(iso).toLocaleString("es-MX", {
    timeZone: ZONA_HORARIA_CITAS,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Por qué no sirve un horario; `null` si sirve. */
export function motivoSiHorarioInvalido(iso: string | null, ahora: Date = new Date()): string | null {
  if (!iso) return "La fecha o la hora no es válida.";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "La fecha o la hora no es válida.";
  if (t < ahora.getTime() + AVISO_MINIMO_MS) return "Elige un horario a futuro, con al menos media hora de aviso.";
  if (t > ahora.getTime() + HORIZONTE_MAXIMO_MS) return "Elige una fecha dentro de los próximos 6 meses.";
  return null;
}

/** El enlace de una videollamada: solo `https://` con un sitio. `null` si no es un enlace así. */
export function enlaceDeReunion(texto: string | null | undefined): string | null {
  const limpio = texto?.trim() ?? "";
  if (!limpio || limpio.length > LARGO_LUGAR_CITA || /\s/.test(limpio)) return null;
  try {
    const url = new URL(limpio);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

// ── Calendario (.ics) ────────────────────────────────────────────────────────────────────────────
// «Agregar a mi calendario»: un archivo que abren Google Calendar, Outlook y el calendario del teléfono.
// Se arma en el navegador: no pasa por ningún servicio.

export type CitaParaCalendario = {
  id: string;
  inicio: string;
  duracionMinutos: number;
  titulo: string;
  descripcion: string;
  lugar: string | null;
};

const enUtcIcs = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function textoIcs(valor: string): string {
  return valor.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Las líneas de un .ics no pasan de 75 bytes: las largas siguen en la de abajo, tras un espacio. */
function doblarLinea(linea: string): string {
  const codificador = new TextEncoder();
  const trozos: string[] = [];
  let actual = "";
  let bytes = 0;
  for (const caracter of linea) {
    const largo = codificador.encode(caracter).length;
    const limite = trozos.length === 0 ? 75 : 74;
    if (bytes + largo > limite) {
      trozos.push(actual);
      actual = "";
      bytes = 0;
    }
    actual += caracter;
    bytes += largo;
  }
  trozos.push(actual);
  return trozos.join("\r\n ");
}

export function archivoIcs(cita: CitaParaCalendario, ahora: Date = new Date()): string {
  const inicio = new Date(cita.inicio);
  const fin = new Date(inicio.getTime() + cita.duracionMinutos * 60_000);
  const enlace = enlaceDeReunion(cita.lugar);
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BAM NEXUS//Citas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:cita-${cita.id}@bam-nexus`,
    `DTSTAMP:${enUtcIcs(ahora)}`,
    `DTSTART:${enUtcIcs(inicio)}`,
    `DTEND:${enUtcIcs(fin)}`,
    `SUMMARY:${textoIcs(cita.titulo)}`,
    `DESCRIPTION:${textoIcs(cita.descripcion)}`,
    ...(cita.lugar ? [`LOCATION:${textoIcs(cita.lugar)}`] : []),
    ...(enlace ? [`URL:${enlace}`] : []),
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return lineas.map(doblarLinea).join("\r\n") + "\r\n";
}
