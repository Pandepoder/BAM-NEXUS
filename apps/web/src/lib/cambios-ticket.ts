import { PRIORIDADES_TICKET, esPrioridadValida } from "./categorias-incidencia";

/**
 * Qué cambió en un ticket con un PATCH, para dejar huella en el historial y en `audit_logs`.
 *
 * Antes solo los cambios de estado quedaban registrados: un cliente podía subir su ticket a
 * «urgente», reescribirlo o quitarle adjuntos sin rastro, y las reasignaciones de BAM no llegaban a
 * la auditoría. Sin dependencias de base de datos: lo prueba `cambios-ticket.test.ts`.
 */

export const CAMPOS_RASTREADOS = [
  "status",
  "priority",
  "assignedToUserId",
  "assignedTeamId",
  "clientUserId",
  "dueAt",
  "title",
  "description",
  "category",
  "mediaUrls"
] as const;

export type CampoRastreado = (typeof CAMPOS_RASTREADOS)[number];

export type CambioDeTicket = { campo: CampoRastreado; antes: unknown; despues: unknown };

function normalizar(valor: unknown): unknown {
  if (valor instanceof Date) return valor.toISOString();
  if (valor === undefined || valor === "") return null;
  return valor;
}

function iguales(a: unknown, b: unknown): boolean {
  const x = normalizar(a);
  const y = normalizar(b);
  if (Array.isArray(x) && Array.isArray(y)) return x.length === y.length && x.every((v, i) => v === y[i]);
  return x === y;
}

/** Compara lo guardado con lo que se va a escribir; solo cuenta lo que de verdad cambia. */
export function cambiosDelTicket(
  antes: Partial<Record<CampoRastreado, unknown>>,
  nuevo: Record<string, unknown>
): CambioDeTicket[] {
  const cambios: CambioDeTicket[] = [];
  for (const campo of CAMPOS_RASTREADOS) {
    if (!(campo in nuevo)) continue;
    if (iguales(antes[campo], nuevo[campo])) continue;
    cambios.push({ campo, antes: normalizar(antes[campo]), despues: normalizar(nuevo[campo]) });
  }
  return cambios;
}

const NOMBRES: Record<CampoRastreado, string> = {
  status: "estado",
  priority: "prioridad",
  assignedToUserId: "persona asignada",
  assignedTeamId: "equipo asignado",
  clientUserId: "cliente vinculado",
  dueAt: "fecha compromiso",
  title: "título",
  description: "descripción",
  category: "tipo de trabajo",
  mediaUrls: "archivos"
};

function etiquetaPrioridad(valor: unknown): string {
  return esPrioridadValida(valor) ? PRIORIDADES_TICKET[valor].label : "sin prioridad";
}

function fecha(valor: unknown): string {
  if (typeof valor !== "string") return "sin fecha";
  const d = new Date(valor);
  return Number.isNaN(d.getTime())
    ? "sin fecha"
    : d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" });
}

function lista(partes: string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/**
 * El texto para el historial del ticket.
 * - Lo que corrige el cliente lo ve también el cliente (nota pública).
 * - Los archivos que agrega o cambia BAM se anuncian al cliente (nota pública), sin más detalle.
 * - Prioridad, asignación, fechas y vínculos de BAM quedan como nota interna.
 * El estado no entra aquí: ya tiene su propia nota.
 */
export function notasDeCambios(cambios: CambioDeTicket[], esCliente: boolean): { publica: string | null; interna: string | null } {
  const sinEstado = cambios.filter((c) => c.campo !== "status");
  if (sinEstado.length === 0) return { publica: null, interna: null };

  if (esCliente) {
    return { publica: `El cliente actualizó su pedido: ${lista(sinEstado.map((c) => NOMBRES[c.campo]))}.`, interna: null };
  }

  const publica = sinEstado.some((c) => c.campo === "mediaUrls") ? "BAM actualizó los archivos del pedido." : null;
  const internas = sinEstado
    .filter((c) => c.campo !== "mediaUrls")
    .map((c) => {
      if (c.campo === "priority") return `prioridad ${etiquetaPrioridad(c.antes)} → ${etiquetaPrioridad(c.despues)}`;
      if (c.campo === "dueAt") return `fecha compromiso (${fecha(c.antes)} → ${fecha(c.despues)})`;
      return NOMBRES[c.campo];
    });
  const interna = internas.length > 0 ? `Cambios de BAM: ${lista(internas)}.` : null;
  return { publica, interna };
}

export type AccionDeAuditoria = { action: string; antes: Record<string, unknown>; despues: Record<string, unknown> };

/** Los cambios de gobierno del ticket que van a `audit_logs` (ver `auditoria-acciones.ts`). */
export function accionesDeAuditoria(cambios: CambioDeTicket[]): AccionDeAuditoria[] {
  const de = (campo: CampoRastreado) => cambios.find((c) => c.campo === campo);
  const acciones: AccionDeAuditoria[] = [];

  const estado = de("status");
  if (estado) acciones.push({ action: "tickets.status_change", antes: { status: estado.antes }, despues: { status: estado.despues } });

  const persona = de("assignedToUserId");
  const equipo = de("assignedTeamId");
  if (persona || equipo) {
    acciones.push({
      action: "tickets.assign",
      antes: { ...(persona ? { assignedToUserId: persona.antes } : {}), ...(equipo ? { assignedTeamId: equipo.antes } : {}) },
      despues: { ...(persona ? { assignedToUserId: persona.despues } : {}), ...(equipo ? { assignedTeamId: equipo.despues } : {}) }
    });
  }

  const prioridad = de("priority");
  if (prioridad) acciones.push({ action: "tickets.priority_change", antes: { priority: prioridad.antes }, despues: { priority: prioridad.despues } });

  const compromiso = de("dueAt");
  if (compromiso) acciones.push({ action: "tickets.due_change", antes: { dueAt: compromiso.antes }, despues: { dueAt: compromiso.despues } });

  const cliente = de("clientUserId");
  if (cliente) acciones.push({ action: "tickets.client_link", antes: { clientUserId: cliente.antes }, despues: { clientUserId: cliente.despues } });

  return acciones;
}
