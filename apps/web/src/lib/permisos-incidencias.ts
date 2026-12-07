import { schema } from "@tonala/shared/database";
import { and, eq } from "drizzle-orm";

import { getDatabaseClient } from "@/lib/db-client";
import { esUuid } from "@/lib/ids";
import { resolveUserNetworkScope, type UserNetworkScope } from "@/lib/network-hierarchy";
import { esAlcanceCliente, esAlcancePm, incidentScopeCondition } from "@/lib/incident-visibility";

export { CLAVES_ESTADO as ESTADOS_INCIDENCIA, esEstadoValido } from "@/lib/estados-incidencia";

export type EstadoIncidencia = string;

export type Incidencia = {
  createdByUserId: string;
  /** Dueño cliente del pedido/ticket (migración 0031). */
  clientUserId?: string | null;
  ticketCode?: string | null;
  priority?: string | null;
  dueAt?: Date | null;
  status?: string | null;
  assignedToUserId: string | null;
  assignedTeamId: string | null;
  description: string;
  activityTypeId?: string | null;
};

export const MOTIVO_ES_ACTIVIDAD =
  "Es una actividad de la bitácora: se cierra, cancela o archiva desde la Agenda.";

export type ContextoIncidencia = {
  incidencia: Incidencia | null;
  esAdmin: boolean;
  esPm: boolean;
  esCliente: boolean;
  rolKey: string;
  equipos: string[];
  personas: string[];
  coordina: boolean;
  /** ¿Asigna y reasigna? Administración, PM y el especialista con «abre pedidos» (la regla del PATCH). */
  asigna: boolean;
};

const CONTEXTO_VACIO: ContextoIncidencia = {
  incidencia: null,
  esAdmin: false,
  esPm: false,
  esCliente: false,
  rolKey: "",
  equipos: [],
  personas: [],
  coordina: false,
  asigna: false
};

/**
 * Carga el ticket/incidencia solo si está dentro del alcance de `actorId`.
 * Un ticket ajeno (por ejemplo, de otro cliente) se trata como inexistente (404) para no filtrar
 * siquiera si el identificador existe.
 */
export async function cargarContextoIncidencia(id: string, actorId: string): Promise<ContextoIncidencia> {
  if (!esUuid(id)) return CONTEXTO_VACIO;
  const db = getDatabaseClient();
  const filas = await db
    .select({
      createdByUserId: schema.eventReports.createdByUserId,
      clientUserId: schema.eventReports.clientUserId,
      ticketCode: schema.eventReports.ticketCode,
      priority: schema.eventReports.priority,
      dueAt: schema.eventReports.dueAt,
      assignedToUserId: schema.eventReports.assignedToUserId,
      assignedTeamId: schema.eventReports.assignedTeamId,
      description: schema.eventReports.description,
      activityTypeId: schema.eventReports.activityTypeId,
      status: schema.eventReports.status
    })
    .from(schema.eventReports)
    .where(eq(schema.eventReports.id, id))
    .limit(1);

  const incidencia = filas[0] ?? null;
  if (!incidencia) return CONTEXTO_VACIO;

  const alcance = await resolveUserNetworkScope(actorId);
  if (!(await laVe(alcance, id))) return CONTEXTO_VACIO;
  const esPm = esAlcancePm(alcance);
  const esCliente = esAlcanceCliente(alcance);
  return {
    incidencia,
    esAdmin: alcance.isAdmin,
    esPm,
    esCliente,
    rolKey: alcance.roleKey,
    equipos: alcance.teamIds,
    personas: alcance.commandUserIds ?? [],
    // Quien abrió un pedido lo mueve sin esperar a BAM solo si puede aceptar los suyos; una actividad de la
    // Agenda, si coordina (Fase 4 del plan de limpieza: liderar un equipo ya no da ninguna de las dos).
    coordina: !esCliente && (incidencia.activityTypeId ? alcance.permisos.coordina : alcance.permisos.aceptaSusPedidos),
    asigna: !esCliente && alcance.permisos.coordina
  };
}

/** ¿Está este ticket/incidencia dentro del alcance de visibilidad? */
export async function laVe(alcance: UserNetworkScope, id: string): Promise<boolean> {
  if (alcance.isMaster) return true;
  const [fila] = await getDatabaseClient()
    .select({ id: schema.eventReports.id })
    .from(schema.eventReports)
    .where(and(eq(schema.eventReports.id, id), incidentScopeCondition(alcance)))
    .limit(1);
  return Boolean(fila);
}

/** ¿Este ticket pertenece al cliente `actorId`? */
export function esTicketDelCliente(
  incidencia: Pick<Incidencia, "createdByUserId" | "clientUserId">,
  actorId: string
): boolean {
  if (incidencia.clientUserId) return incidencia.clientUserId === actorId;
  return incidencia.createdByUserId === actorId;
}

export function puedeSobreIncidencia(
  accion: "actualizar" | "borrar",
  incidencia: Incidencia,
  actorId: string,
  esAdmin: boolean,
  equiposDelActor: readonly string[],
  personasDelActor: readonly string[] = [],
  opciones: { esCliente?: boolean; esPm?: boolean } = {}
): boolean {
  if (esAdmin) return true;
  if (opciones.esCliente) {
    if (accion === "borrar") return false;
    return esTicketDelCliente(incidencia, actorId);
  }
  if (opciones.esPm) {
    if (accion === "borrar") return incidencia.createdByUserId === actorId;
    return true;
  }
  if (incidencia.createdByUserId === actorId) return true;
  if (accion === "borrar") return false;
  if (incidencia.assignedToUserId === actorId) return true;
  if (incidencia.assignedTeamId && equiposDelActor.includes(incidencia.assignedTeamId)) return true;
  return personasDelActor.includes(incidencia.createdByUserId)
    || Boolean(incidencia.assignedToUserId && personasDelActor.includes(incidencia.assignedToUserId));
}

export const MOTIVO_AVISO_POR_ACEPTAR = "Este pedido espera a que BAM lo acepte. Mientras tanto solo puedes retirarlo.";
export const MOTIVO_AVISO_REVISADO = "Tu pedido ya está siendo atendido por el equipo BAM: usa los comentarios si necesitas agregar indicaciones.";
export const MOTIVO_ESTADO_CLIENTE = "Solo puedes retirar un pedido pendiente, o aprobar / solicitar cambios cuando esté «En revisión».";
export const MOTIVO_CAMPOS_SOLO_BAM = "Solo el equipo de BAM puede cambiar la asignación, la prioridad o la fecha compromiso.";
export const MOTIVO_CONTENIDO_CERRADO =
  "Tu pedido ya está en manos de BAM: si necesitas cambiar algo de lo que pediste, escríbelo en los comentarios.";

export function esAvisoDeQuienNoCoordina(
  incidencia: Pick<Incidencia, "status" | "createdByUserId" | "assignedToUserId" | "assignedTeamId">,
  actorId: string,
  coordina: boolean,
  equiposDelActor: readonly string[] = []
): boolean {
  if (coordina || incidencia.createdByUserId !== actorId) return false;
  const asignadaAEl = incidencia.assignedToUserId === actorId || Boolean(incidencia.assignedTeamId && equiposDelActor.includes(incidencia.assignedTeamId));
  return !(asignadaAEl && incidencia.status !== "pendiente");
}
/** El motivo que queda cuando quien abrió un pedido pendiente lo retira. */
export const MOTIVO_RETIRADO = "Lo retiró quien avisó.";

/**
 * Reglas de cambio de estado para clientes externos:
 * - Si está `pendiente`, solo puede retirarlo (`rechazada`).
 * - Si está `en_revision`, solo puede aprobarlo (`resolved`) o pedir ajustes (`cambios_solicitados`).
 * - En cualquier otro estado, no puede forzar transiciones de flujo interno.
 */
export function motivoCambioEstadoCliente(
  incidencia: Pick<Incidencia, "status">,
  esCliente: boolean,
  nuevoEstado: string | undefined
): string | null {
  if (!esCliente) return null;
  if (nuevoEstado === undefined || nuevoEstado === incidencia.status) return null;
  if (incidencia.status === "pendiente" && nuevoEstado === "rechazada") return null;
  if (incidencia.status === "en_revision" && (nuevoEstado === "resolved" || nuevoEstado === "cambios_solicitados")) {
    return null;
  }
  return MOTIVO_ESTADO_CLIENTE;
}

export function motivoSiAvisoPorAceptar(
  incidencia: Pick<Incidencia, "status" | "createdByUserId" | "assignedToUserId" | "assignedTeamId">,
  actorId: string,
  coordina: boolean,
  nuevoEstado: string | undefined,
  equiposDelActor: readonly string[] = [],
  esCliente = false
): string | null {
  if (esCliente) return motivoCambioEstadoCliente(incidencia, true, nuevoEstado);
  if (nuevoEstado === undefined || nuevoEstado === incidencia.status) return null;
  if (!esAvisoDeQuienNoCoordina(incidencia, actorId, coordina, equiposDelActor)) return null;
  if (incidencia.status === "pendiente" && nuevoEstado === "rechazada") return null;
  return incidencia.status === "pendiente" ? MOTIVO_AVISO_POR_ACEPTAR : MOTIVO_AVISO_REVISADO;
}

export const MOTIVO_ACEPTAR = "Un pedido por aceptar lo aceptan administración o un PM.";

/**
 * Sacar un pedido de «por aceptar» es de administración y de PM (Fase 4 del plan de limpieza): liderar un equipo
 * ya no lo da, aunque el pedido sea de alguien de su equipo. Quien abrió el pedido sigue con su propia regla
 * (`motivoSiAvisoPorAceptar`: lo retira, o lo acepta si tiene «Acepta sus propios pedidos»), y el cliente, con la
 * suya. La misma regla cuenta lo que cada quien tiene «por revisar» (`pedidosQuePuedeAceptar`).
 */
export function motivoSiNoPuedeAceptar(
  incidencia: Pick<Incidencia, "status" | "createdByUserId">,
  actorId: string,
  quien: { esAdmin: boolean; esPm: boolean; esCliente: boolean },
  nuevoEstado: string | undefined
): string | null {
  if (quien.esAdmin || quien.esPm || quien.esCliente) return null;
  if (incidencia.status !== "pendiente" || nuevoEstado === undefined || nuevoEstado === "pendiente") return null;
  if (incidencia.createdByUserId === actorId) return null;
  return MOTIVO_ACEPTAR;
}

export const MOTIVO_BORRAR_AVISO = "Un pedido no se elimina: puedes retirarlo mientras está pendiente y queda registrado como cancelado/rechazado.";
export const MOTIVO_ACTUALIZAR =
  "No puedes modificar un ticket que no es tuyo ni está asignado a ti o a tu equipo.";
export const MOTIVO_BORRAR =
  "Solo quien creó el ticket o la administración pueden eliminarlo.";

export function motivoAsignacionFueraDeAlcance(
  alcance: UserNetworkScope,
  destino: { assignedToUserId?: unknown; assignedTeamId?: unknown }
): string | null {
  if (alcance.isMaster || esAlcancePm(alcance)) return null;

  const persona = typeof destino.assignedToUserId === "string" ? destino.assignedToUserId : "";
  const equipo = typeof destino.assignedTeamId === "string" ? destino.assignedTeamId : "";

  if (persona && !(alcance.allowedUserIds ?? []).includes(persona)) {
    return "Solo puedes asignar el pedido a alguien de tu equipo.";
  }
  if (equipo && !alcance.teamIds.includes(equipo)) {
    return "Solo puedes asignar el ticket a uno de tus equipos.";
  }
  return null;
}
