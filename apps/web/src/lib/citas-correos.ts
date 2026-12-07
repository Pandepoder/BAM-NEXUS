import { archivoIcs, enlaceDeReunion, etiquetaDuracion, fechaHoraDeCita, MODALIDADES_CITA, partesEnMexico, type ModalidadCita } from "@/lib/citas";
import type { Correo } from "@/lib/correo";

/**
 * Los correos de las citas con clientes: a quién le llega cada cambio y qué dice. Sin base de datos ni envío
 * (eso está en `citas-servicio.ts` y `correo.ts`): se prueba en `citas-correos.test.ts`.
 *
 * | Cambio | Le llega a |
 * | --- | --- |
 * | El cliente pide una cita | el cliente (acuse) y el equipo: administración, PM y quien trabaja el pedido |
 * | BAM la confirma | el cliente y quien la atiende (con el `.ics`) |
 * | BAM la cambia | el cliente, quien la atiende ahora (con el `.ics`) y quien la atendía antes |
 * | BAM dice que no se puede | el cliente |
 * | El cliente la cancela | quien la atiende o, si no la había confirmado nadie, el equipo |
 * | BAM la cancela | el cliente y quien la atiende |
 *
 * Quien hace el cambio no se avisa a sí mismo (salvo el acuse del cliente que pide). El folio y el título del
 * pedido solo van a quien ve el pedido, como en la pantalla.
 */

export type AvisoDeCita = "pedida" | "confirmada" | "cambiada" | "rechazada" | "cancelada";
export type Persona = { id: string; nombre: string; correo: string };
export type Papel = "cliente" | "equipo" | "atiende" | "atendia";
export type Destinatario = Persona & { papel: Papel; vePedido: boolean };

export type CitaParaCorreo = {
  id: string;
  modalidad: ModalidadCita;
  motivo: string;
  solicitada: string;
  alternativa: string | null;
  duracion: number;
  programada: string | null;
  lugar: string | null;
  nota: string | null;
  motivoCancelacion: string | null;
  canceladaPorCliente: boolean;
  cliente: Persona & { empresa: string | null };
  atiende: Persona | null;
  pedido: { folio: string | null; titulo: string } | null;
};

export function destinatariosDelAviso(
  aviso: AvisoDeCita,
  entrada: {
    actorId: string;
    cita: CitaParaCorreo;
    atendiaAntes: Persona | null;
    equipo: readonly Persona[];
    venElPedido: ReadonlySet<string>;
    /** Cuentas dadas de baja: no se les escribe. */
    inactivos?: ReadonlySet<string>;
  }
): Destinatario[] {
  const { cita, equipo, venElPedido } = entrada;
  const lista: Destinatario[] = [];
  const agregar = (p: Persona | null, papel: Papel) => {
    if (p) lista.push({ ...p, papel, vePedido: papel === "cliente" || venElPedido.has(p.id) });
  };
  switch (aviso) {
    case "pedida":
      agregar(cita.cliente, "cliente");
      for (const p of equipo) agregar(p, "equipo");
      break;
    case "confirmada":
      agregar(cita.cliente, "cliente");
      agregar(cita.atiende, "atiende");
      break;
    case "cambiada":
      agregar(cita.cliente, "cliente");
      agregar(cita.atiende, "atiende");
      if (entrada.atendiaAntes && entrada.atendiaAntes.id !== cita.atiende?.id) agregar(entrada.atendiaAntes, "atendia");
      break;
    case "rechazada":
      agregar(cita.cliente, "cliente");
      break;
    case "cancelada":
      if (cita.canceladaPorCliente) {
        if (cita.atiende) agregar(cita.atiende, "atiende");
        else for (const p of equipo) agregar(p, "equipo");
      } else {
        agregar(cita.cliente, "cliente");
        agregar(cita.atiende, "atiende");
      }
      break;
  }
  const vistos = new Set<string>();
  return lista.filter((d) => {
    if (d.id === entrada.actorId && !(aviso === "pedida" && d.papel === "cliente")) return false;
    if (entrada.inactivos?.has(d.id)) return false;
    const correo = d.correo.trim().toLowerCase();
    if (!correo.includes("@") || vistos.has(d.id) || vistos.has(correo)) return false;
    vistos.add(d.id);
    vistos.add(correo);
    return true;
  });
}

// ── Texto ────────────────────────────────────────────────────────────────────────────────────────

const UNA_MODALIDAD: Record<ModalidadCita, string> = {
  videollamada: "una videollamada",
  llamada: "una llamada",
  presencial: "una reunión en persona"
};

const escapar = (texto: string) =>
  texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const conSaltos = (texto: string) => escapar(texto).replace(/\r?\n/g, "<br>");
/** Un asunto en una sola línea: un salto en un nombre abriría una cabecera nueva. */
const enUnaLinea = (texto: string) => texto.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;
const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);
const conEmpresa = (c: CitaParaCorreo["cliente"]) => (c.empresa ? `${c.nombre} (${c.empresa})` : c.nombre);

type Fila = { etiqueta: string; texto: string; html?: string };
type Boton = { texto: string; ruta: string };

function cuando(cita: CitaParaCorreo): string {
  return `${fechaHoraDeCita(cita.programada ?? cita.solicitada)} (hora del centro de México)`;
}

function filasDeCita(cita: CitaParaCorreo, d: Destinatario, opciones: { pedido: boolean; lugar: boolean; motivo: boolean }): Fila[] {
  const esCliente = d.papel === "cliente";
  const filas: Fila[] = [];
  if (cita.programada) {
    filas.push({ etiqueta: "Cuándo", texto: cuando(cita) });
  } else {
    filas.push({ etiqueta: esCliente ? "Pediste" : "Pidió", texto: cuando(cita) });
    if (cita.alternativa) filas.push({ etiqueta: "Otra opción", texto: fechaHoraDeCita(cita.alternativa) });
  }
  filas.push({ etiqueta: "Cómo", texto: `${MODALIDADES_CITA[cita.modalidad].etiqueta} · ${etiquetaDuracion(cita.duracion)}` });
  if (opciones.lugar && cita.programada) {
    if (cita.modalidad === "videollamada") {
      // Solo un enlace https de verdad; cualquier otra cosa no se enseña.
      const enlace = enlaceDeReunion(cita.lugar);
      if (enlace) filas.push({ etiqueta: "Enlace", texto: enlace, html: `<a href="${escapar(enlace)}" style="color:#0C3148;font-weight:bold;">${escapar(enlace)}</a>` });
    } else if (cita.modalidad === "llamada") {
      filas.push({ etiqueta: "Llamada", texto: [esCliente ? "BAM te llama a la hora de la cita." : "Le llaman al cliente a la hora de la cita.", cita.lugar].filter(Boolean).join(" ") });
    } else if (cita.lugar) {
      filas.push({ etiqueta: "Dónde", texto: cita.lugar });
    }
    if (cita.atiende) filas.push({ etiqueta: esCliente ? "Te atiende" : "Atiende", texto: cita.atiende.nombre });
  }
  if (!esCliente) {
    filas.push({
      etiqueta: "Cliente",
      texto: `${conEmpresa(cita.cliente)} · ${cita.cliente.correo}`,
      html: `${escapar(conEmpresa(cita.cliente))} · <a href="mailto:${escapar(cita.cliente.correo)}" style="color:#0C3148;">${escapar(cita.cliente.correo)}</a>`
    });
  }
  if (opciones.pedido && cita.pedido && d.vePedido) {
    filas.push({ etiqueta: "Pedido", texto: [cita.pedido.folio, cita.pedido.titulo].filter(Boolean).join(" · ") });
  }
  if (opciones.motivo) filas.push({ etiqueta: "De qué", texto: cita.motivo });
  if (opciones.lugar && cita.nota) filas.push({ etiqueta: esCliente ? "Nota de BAM" : "Nota al cliente", texto: cita.nota });
  return filas;
}

type Contenido = { asunto: string; titulo: string; intro: string[]; filas: Fila[]; ics: boolean; boton: Boton; enlaceReunion: string | null };

function contenido(aviso: AvisoDeCita, cita: CitaParaCorreo, d: Destinatario): Contenido {
  const fecha = minuscula(fechaHoraDeCita(cita.programada ?? cita.solicitada));
  const cliente = cita.cliente.nombre;
  const motivoDeCierre = cita.motivoCancelacion ? `Motivo: ${cita.motivoCancelacion}` : null;
  const todo = { pedido: true, lugar: true, motivo: true };
  const enlace = (aviso === "confirmada" || aviso === "cambiada") && cita.modalidad === "videollamada" ? enlaceDeReunion(cita.lugar) : null;
  const misCitas: Boton = { texto: "Ver mis citas", ruta: "/mis-citas" };
  const otraFecha: Boton = { texto: "Pedir otra fecha", ruta: "/mis-citas/nueva" };
  const citasBam: Boton = { texto: "Abrir Citas con clientes", ruta: "/citas" };
  const base = { ics: false, enlaceReunion: null, intro: [] as string[] };

  if (d.papel === "cliente") {
    switch (aviso) {
      case "pedida":
        return { ...base, asunto: "Recibimos tu solicitud de cita", titulo: "Recibimos tu solicitud", intro: ["El equipo de BAM la revisa y te confirma el horario, quién te atiende y el enlace o el lugar."], filas: filasDeCita(cita, d, todo), boton: misCitas };
      case "confirmada":
        return { ...base, asunto: `Tu cita con BAM está confirmada: ${fecha}`, titulo: "Tu cita está confirmada", filas: filasDeCita(cita, d, todo), ics: true, enlaceReunion: enlace, boton: misCitas };
      case "cambiada":
        return { ...base, asunto: `Cambió tu cita con BAM: ${fecha}`, titulo: "Cambió tu cita", intro: ["BAM cambió los datos de tu cita. Así queda:"], filas: filasDeCita(cita, d, todo), ics: true, enlaceReunion: enlace, boton: misCitas };
      case "rechazada":
        return {
          ...base,
          asunto: "No se pudo agendar tu cita",
          titulo: "No se pudo agendar tu cita",
          intro: [cita.motivoCancelacion ? `BAM no pudo en el horario que pediste. ${motivoDeCierre}` : "BAM no pudo en el horario que pediste.", "Puedes pedir otra fecha cuando quieras."],
          filas: filasDeCita(cita, d, { pedido: true, lugar: false, motivo: true }),
          boton: otraFecha
        };
      case "cancelada":
        return {
          ...base,
          asunto: `BAM canceló tu cita del ${fecha}`,
          titulo: "BAM canceló tu cita",
          intro: [...(motivoDeCierre ? [motivoDeCierre] : []), "Si todavía la necesitas, pide otra fecha."],
          filas: filasDeCita(cita, d, { pedido: true, lugar: false, motivo: true }),
          boton: otraFecha
        };
    }
  }

  switch (aviso) {
    case "pedida":
      return {
        ...base,
        asunto: `Nueva cita por confirmar: ${cliente}`,
        titulo: "Una cita por confirmar",
        intro: [`${conEmpresa(cita.cliente)} pidió ${UNA_MODALIDAD[cita.modalidad]} de ${etiquetaDuracion(cita.duracion)}. Confírmala con fecha, responsable y enlace o lugar, o dile que no se puede.`],
        filas: filasDeCita(cita, d, todo),
        boton: citasBam
      };
    case "confirmada":
      return { ...base, asunto: `Atiendes una cita con ${cliente}: ${fecha}`, titulo: "Atiendes una cita", filas: filasDeCita(cita, d, todo), ics: true, enlaceReunion: enlace, boton: citasBam };
    case "cambiada":
      if (d.papel === "atendia") {
        return {
          ...base,
          asunto: `Ya no atiendes la cita con ${cliente}`,
          titulo: "Ya no atiendes esta cita",
          intro: cita.atiende ? [`Ahora la atiende ${cita.atiende.nombre}.`] : [],
          filas: filasDeCita(cita, d, { pedido: true, lugar: false, motivo: false }),
          boton: citasBam
        };
      }
      return { ...base, asunto: `Cambió la cita con ${cliente}: ${fecha}`, titulo: "Cambió una cita que atiendes", intro: ["Así queda:"], filas: filasDeCita(cita, d, todo), ics: true, enlaceReunion: enlace, boton: citasBam };
    case "rechazada":
      // El cliente es el único destinatario; esto no se usa, pero el tipo lo pide.
      return { ...base, asunto: `No se pudo agendar la cita con ${cliente}`, titulo: "No se pudo agendar", filas: filasDeCita(cita, d, todo), boton: citasBam };
    case "cancelada":
      return cita.canceladaPorCliente
        ? {
            ...base,
            asunto: `${cliente} canceló su cita del ${fecha}`,
            titulo: "El cliente canceló la cita",
            intro: motivoDeCierre ? [motivoDeCierre] : [],
            filas: filasDeCita(cita, d, { pedido: true, lugar: false, motivo: true }),
            boton: citasBam
          }
        : {
            ...base,
            asunto: `Se canceló la cita con ${cliente} del ${fecha}`,
            titulo: "Se canceló una cita que atiendes",
            intro: motivoDeCierre ? [motivoDeCierre] : [],
            filas: filasDeCita(cita, d, { pedido: true, lugar: false, motivo: true }),
            boton: citasBam
          };
  }
}

function adjuntoIcs(cita: CitaParaCorreo, d: Destinatario, ahora: Date) {
  if (!cita.programada) return [];
  const lineas = [cita.motivo];
  if (cita.pedido && d.vePedido) lineas.push(`Pedido: ${[cita.pedido.folio, cita.pedido.titulo].filter(Boolean).join(" · ")}`);
  if (d.papel !== "cliente") lineas.push(`Cliente: ${conEmpresa(cita.cliente)} · ${cita.cliente.correo}`);
  if (cita.atiende) lineas.push(`Atiende: ${cita.atiende.nombre}`);
  if (cita.nota) lineas.push(`Nota de BAM: ${cita.nota}`);
  const ics = archivoIcs(
    {
      id: cita.id,
      inicio: cita.programada,
      duracionMinutos: cita.duracion,
      titulo: d.papel === "cliente" ? `Cita con BAM (${MODALIDADES_CITA[cita.modalidad].etiqueta.toLowerCase()})` : `Cita con ${cita.cliente.nombre}`,
      descripcion: lineas.join("\n"),
      lugar: cita.lugar ?? (cita.modalidad === "llamada" ? "Llamada telefónica" : null)
    },
    ahora
  );
  return [{ nombre: `cita-bam-${partesEnMexico(cita.programada).fecha}.ics`, tipo: "text/calendar; charset=utf-8; method=PUBLISH", contenido: ics }];
}

function html(c: Contenido, saludo: string, url: string | null, pie: string, asunto: string): string {
  const parrafo = (t: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;">${conSaltos(t)}</p>`;
  const filas = c.filas
    .map(
      (f) =>
        `<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid #E2DDD0;font-size:13px;color:#526575;width:96px;vertical-align:top;">${escapar(f.etiqueta)}</td>` +
        `<td style="padding:10px 0;border-bottom:1px solid #E2DDD0;font-size:15px;line-height:1.45;color:#0C3148;">${f.html ?? conSaltos(f.texto)}</td></tr>`
    )
    .join("");
  const boton = (texto: string, href: string, fondo: string) =>
    `<a href="${escapar(href)}" style="display:inline-block;margin:0 8px 8px 0;background:${fondo};color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 20px;border-radius:10px;">${escapar(texto)}</a>`;
  const botones = [c.enlaceReunion ? boton("Entrar a la videollamada", c.enlaceReunion, "#0C3148") : "", url ? boton(c.boton.texto, `${url}${c.boton.ruta}`, "#D72828") : ""].join("");
  return [
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(asunto)}</title></head>`,
    `<body style="margin:0;padding:0;background:#F4F1E8;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1E8;padding:24px 12px;"><tr><td align="center">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#0C3148;">`,
    `<tr><td style="background:#0C3148;padding:18px 24px;color:#FFFFFF;font-size:18px;font-weight:bold;letter-spacing:1px;">BAM <span style="color:#FBBF48;">NEXUS</span></td></tr>`,
    `<tr><td style="padding:24px;">`,
    `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0C3148;">${escapar(c.titulo)}</h1>`,
    parrafo(saludo),
    ...c.intro.map(parrafo),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;border-top:1px solid #E2DDD0;">${filas}</table>`,
    botones ? `<div>${botones}</div>` : "",
    c.ics ? parrafo("Va adjunto el archivo para agregarla a tu calendario.") : "",
    `</td></tr>`,
    `<tr><td style="padding:16px 24px;background:#FAF7EE;font-size:12px;line-height:1.5;color:#526575;">${conSaltos(pie)}</td></tr>`,
    `</table></td></tr></table></body></html>`
  ].join("");
}

function texto(c: Contenido, saludo: string, url: string | null, pie: string): string {
  return [
    c.titulo,
    "",
    saludo,
    "",
    ...c.intro.flatMap((p) => [p, ""]),
    ...c.filas.map((f) => `${f.etiqueta}: ${f.texto}`),
    "",
    ...(c.enlaceReunion ? [`Entrar a la videollamada: ${c.enlaceReunion}`] : []),
    url ? `${c.boton.texto}: ${url}${c.boton.ruta}` : "",
    ...(c.ics ? ["Va adjunto el archivo para agregarla a tu calendario."] : []),
    "",
    "—",
    pie
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** El correo de un aviso para un destinatario. */
export function correoDeCita(aviso: AvisoDeCita, cita: CitaParaCorreo, d: Destinatario, url: string | null, ahora: Date = new Date()): Correo {
  const c = contenido(aviso, cita, d);
  const saludo = `Hola, ${primerNombre(d.nombre)}:`;
  const dondeSeVe = d.papel === "cliente" ? "«Mis citas»" : "«Citas con clientes»";
  const pie =
    (d.papel === "cliente"
      ? "Te escribimos porque cambió una cita que pediste a BAM."
      : "Te escribimos porque cambió una cita con un cliente de BAM.") +
    (url ? ` Todo está en ${dondeSeVe} de BAM NEXUS.` : ` Entra a BAM NEXUS, en ${dondeSeVe}, para verla.`);
  const asunto = enUnaLinea(c.asunto);
  const adjuntos = c.ics ? adjuntoIcs(cita, d, ahora) : [];
  return {
    para: d.correo,
    asunto,
    texto: texto(c, saludo, url, pie),
    html: html(c, saludo, url, pie, asunto),
    ...(adjuntos.length ? { adjuntos } : {})
  };
}

/** Todos los correos de un aviso: uno por destinatario. */
export function correosDeCita(
  aviso: AvisoDeCita,
  entrada: Parameters<typeof destinatariosDelAviso>[1] & { url: string | null; ahora?: Date }
): Correo[] {
  return destinatariosDelAviso(aviso, entrada).map((d) => correoDeCita(aviso, entrada.cita, d, entrada.url, entrada.ahora));
}
