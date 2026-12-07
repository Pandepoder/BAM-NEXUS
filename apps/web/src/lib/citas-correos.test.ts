import { describe, expect, it } from "vitest";

import { correoDeCita, correosDeCita, destinatariosDelAviso, type CitaParaCorreo, type Persona } from "./citas-correos";

const cliente = { id: "c", nombre: "Carla Díaz", correo: "carla@cliente.mx", empresa: "Panadería Sol" };
const ana: Persona = { id: "a", nombre: "Ana Admin", correo: "ana@bam.mx" };
const pepe: Persona = { id: "p", nombre: "Pepe PM", correo: "pepe@bam.mx" };
const eli: Persona = { id: "e", nombre: "Eli Especialista", correo: "eli@bam.mx" };
const leo: Persona = { id: "l", nombre: "Leo Líder", correo: "leo@bam.mx" };

const cita = (cambios: Partial<CitaParaCorreo> = {}): CitaParaCorreo => ({
  id: "3f2b8c1e-9a47-4d2b-8e6f-1c2d3e4f5a6b",
  modalidad: "videollamada",
  motivo: "Revisar el sitio <b>nuevo</b> & los textos",
  solicitada: "2026-12-10T16:30:00.000Z",
  alternativa: "2026-12-11T18:00:00.000Z",
  duracion: 60,
  programada: null,
  lugar: null,
  nota: null,
  motivoCancelacion: null,
  canceladaPorCliente: false,
  cliente,
  atiende: null,
  pedido: { folio: "BAM-0042", titulo: "Sitio de la panadería" },
  ...cambios
});
const confirmada = (cambios: Partial<CitaParaCorreo> = {}) =>
  cita({ programada: "2026-12-11T18:00:00.000Z", lugar: "https://meet.google.com/abc-defg-hij", atiende: eli, nota: "Ten a la mano los textos", ...cambios });

const base = { equipo: [ana, pepe, eli], venElPedido: new Set(["a", "p", "e"]), atendiaAntes: null };
const a = (aviso: Parameters<typeof destinatariosDelAviso>[0], c: CitaParaCorreo, actorId: string, extra: Partial<Parameters<typeof destinatariosDelAviso>[1]> = {}) =>
  destinatariosDelAviso(aviso, { ...base, cita: c, actorId, ...extra }).map((d) => `${d.papel}:${d.id}`);

describe("a quién le llega cada cambio", () => {
  it("el cliente pide: su acuse y el equipo (administración, PM y quien trabaja el pedido)", () => {
    expect(a("pedida", cita(), "c")).toEqual(["cliente:c", "equipo:a", "equipo:p", "equipo:e"]);
  });

  it("BAM confirma: el cliente y quien la atiende; nadie se avisa a sí mismo", () => {
    expect(a("confirmada", confirmada(), "a")).toEqual(["cliente:c", "atiende:e"]);
    expect(a("confirmada", confirmada(), "e")).toEqual(["cliente:c"]);
  });

  it("BAM la cambia de responsable: también se entera quien la atendía", () => {
    expect(a("cambiada", confirmada({ atiende: leo }), "a", { atendiaAntes: eli })).toEqual(["cliente:c", "atiende:l", "atendia:e"]);
    expect(a("cambiada", confirmada(), "a", { atendiaAntes: eli })).toEqual(["cliente:c", "atiende:e"]);
  });

  it("no se puede: solo el cliente", () => {
    expect(a("rechazada", cita({ motivoCancelacion: "Sin agenda" }), "p")).toEqual(["cliente:c"]);
  });

  it("cancela el cliente: quien la atiende o, si nadie la confirmó, el equipo; cancela BAM: el cliente y quien atiende", () => {
    expect(a("cancelada", confirmada({ canceladaPorCliente: true }), "c")).toEqual(["atiende:e"]);
    expect(a("cancelada", cita({ canceladaPorCliente: true }), "c")).toEqual(["equipo:a", "equipo:p", "equipo:e"]);
    expect(a("cancelada", confirmada(), "a")).toEqual(["cliente:c", "atiende:e"]);
  });

  it("un correo por persona, sin cuentas dadas de baja", () => {
    const duplicado = { ...ana, id: "a2" };
    expect(a("pedida", cita(), "c", { equipo: [ana, ana, duplicado, pepe], inactivos: new Set(["p"]) })).toEqual(["cliente:c", "equipo:a"]);
  });
});

describe("lo que dice el correo", () => {
  const paraCliente = { ...cliente, papel: "cliente" as const, vePedido: true };

  it("confirmada al cliente: horario de México, enlace, quién atiende, nota y el .ics", () => {
    const c = correoDeCita("confirmada", confirmada(), paraCliente, "https://nexus.bam.mx", new Date("2026-12-06T18:00:00.000Z"));
    expect(c.para).toBe("carla@cliente.mx");
    expect(c.asunto).toBe("Tu cita con BAM está confirmada: viernes, 11 de diciembre, 12:00");
    expect(c.texto).toContain("Cuándo: Viernes, 11 de diciembre, 12:00 (hora del centro de México)");
    expect(c.texto).toContain("Te atiende: Eli Especialista");
    expect(c.texto).toContain("Nota de BAM: Ten a la mano los textos");
    expect(c.texto).toContain("Entrar a la videollamada: https://meet.google.com/abc-defg-hij");
    expect(c.texto).toContain("Ver mis citas: https://nexus.bam.mx/mis-citas");
    expect(c.html).toContain('href="https://meet.google.com/abc-defg-hij"');
    expect(c.adjuntos).toHaveLength(1);
    expect(c.adjuntos![0]!.nombre).toBe("cita-bam-2026-12-11.ics");
    expect(c.adjuntos![0]!.contenido).toContain("DTSTART:20261211T180000Z");
    expect(c.adjuntos![0]!.contenido).toContain("SUMMARY:Cita con BAM (videollamada)");
  });

  it("escapa lo que escribe la gente y no deja saltos de línea en el asunto", () => {
    const c = correoDeCita("pedida", cita({ cliente: { ...cliente, nombre: "Carla\r\nBcc: x@y.z" } }), { ...ana, papel: "equipo", vePedido: true }, null);
    expect(c.asunto).toBe("Nueva cita por confirmar: Carla Bcc: x@y.z");
    expect(c.html).toContain("Revisar el sitio &lt;b&gt;nuevo&lt;/b&gt; &amp; los textos");
    expect(c.html).not.toContain("<b>nuevo</b>");
    // Sin dirección pública no hay botón: se dice dónde entrar.
    expect(c.html).not.toContain("/citas\"");
    expect(c.texto).toContain("Entra a BAM NEXUS, en «Citas con clientes», para verla.");
  });

  it("al equipo le dice quién pidió y su correo; el pedido solo a quien lo ve", () => {
    const veLo = correoDeCita("pedida", cita(), { ...ana, papel: "equipo", vePedido: true }, "https://nexus.bam.mx");
    expect(veLo.texto).toContain("Carla Díaz (Panadería Sol) pidió una videollamada de 1 hora.");
    expect(veLo.texto).toContain("Cliente: Carla Díaz (Panadería Sol) · carla@cliente.mx");
    expect(veLo.texto).toContain("Pedido: BAM-0042 · Sitio de la panadería");
    expect(veLo.texto).toContain("Abrir Citas con clientes: https://nexus.bam.mx/citas");
    const noLoVe = correoDeCita("confirmada", confirmada({ atiende: leo }), { ...leo, papel: "atiende", vePedido: false }, null);
    expect(noLoVe.texto).not.toContain("BAM-0042");
    expect(noLoVe.adjuntos![0]!.contenido).not.toContain("BAM-0042");
  });

  it("al cliente no le llega el correo del cliente ni un enlace que no sea https", () => {
    const c = correoDeCita("confirmada", confirmada({ lugar: "javascript:alert(1)" }), paraCliente, null);
    expect(c.texto).not.toContain("carla@cliente.mx");
    expect(c.html).not.toContain("javascript:");
    expect(c.texto).not.toContain("Entrar a la videollamada");
  });

  it("no se puede y cancelada: el motivo y pedir otra fecha", () => {
    const r = correoDeCita("rechazada", cita({ motivoCancelacion: "Esa semana no hay agenda" }), paraCliente, "https://nexus.bam.mx");
    expect(r.asunto).toBe("No se pudo agendar tu cita");
    expect(r.texto).toContain("Motivo: Esa semana no hay agenda");
    expect(r.texto).toContain("Pedir otra fecha: https://nexus.bam.mx/mis-citas/nueva");
    expect(r.adjuntos).toBeUndefined();
    const porCliente = correoDeCita("cancelada", confirmada({ canceladaPorCliente: true, motivoCancelacion: "Se resolvió" }), { ...eli, papel: "atiende", vePedido: true }, null);
    expect(porCliente.asunto).toBe("Carla Díaz canceló su cita del viernes, 11 de diciembre, 12:00");
    const quienAtendia = correoDeCita("cambiada", confirmada({ atiende: leo }), { ...eli, papel: "atendia", vePedido: true }, null);
    expect(quienAtendia.asunto).toBe("Ya no atiendes la cita con Carla Díaz");
    expect(quienAtendia.texto).toContain("Ahora la atiende Leo Líder.");
    expect(quienAtendia.adjuntos).toBeUndefined();
  });

  it("todos los correos de un aviso, uno por destinatario", () => {
    const correos = correosDeCita("confirmada", { ...base, cita: confirmada(), actorId: "a", url: null });
    expect(correos.map((c) => c.para)).toEqual(["carla@cliente.mx", "eli@bam.mx"]);
  });
});
