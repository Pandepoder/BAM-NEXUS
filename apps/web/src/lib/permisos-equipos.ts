import { and, eq, ne } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { getDatabaseClient } from "@/lib/db-client";
import { type UserNetworkScope } from "@/lib/network-hierarchy";

/**
 * Quién crea y edita equipos, y con qué líder. Regla única para la pantalla y para la API.
 *
 * Desde la Fase 4 del plan de limpieza los gestiona administración y, si administración le enciende el
 * interruptor en «Usuarios y permisos», un PM (`permisos.editaEquipos`). Liderar un equipo ya no da
 * permiso sobre él: antes su líder sumaba y quitaba integrantes por su cuenta.
 *
 * - Crear, editar y cambiar el líder: administración o el PM con el permiso, sobre los equipos que ve.
 * - Borrar: solo administración. Borrar un equipo saca a sus integrantes de la estructura.
 * - Al frente de un equipo va una persona activa de BAM: nunca un cliente.
 *
 * Administración (etapa 6): el administrador maestro no tiene límite, salvo que el líder sea una cuenta
 * activa. Un administrador municipal gestiona los equipos de su municipio, con líderes de su municipio.
 */

export function gestionaEquipos(scope: UserNetworkScope): boolean {
  if (!scope.permisos.editaEquipos) return false;
  return Boolean(scope.isPm) || scope.isMaster || scope.adminMunicipalityId !== null;
}

export function puedeEditarEquipo(scope: UserNetworkScope, teamId: string): boolean {
  if (scope.isMaster) return true;
  // Para un administrador municipal, `commandTeamIds` son los equipos de su municipio; para el PM, todos.
  return gestionaEquipos(scope) && scope.commandTeamIds.includes(teamId);
}

export function puedeCambiarLider(scope: UserNetworkScope, teamId: string): boolean {
  return puedeEditarEquipo(scope, teamId);
}

/** Borrar un equipo: administración, sobre un equipo que gobierna. */
export function puedeBorrarEquipo(scope: UserNetworkScope, teamId: string): boolean {
  return scope.isAdmin && puedeEditarEquipo(scope, teamId);
}

/**
 * Personas que esta sesión puede poner al frente de un equipo, antes de descartar a los clientes (eso lo
 * hacen `puedeSerLider` y la lista de la pantalla). `null` = cualquier cuenta activa (el maestro). Un
 * administrador municipal, las personas activas de su municipio; el PM, las que ve. Quien no gestiona
 * equipos, nadie más que ella misma.
 */
export async function lideresPosibles(scope: UserNetworkScope): Promise<Set<string> | null> {
  if (scope.isMaster) return null;
  if (gestionaEquipos(scope)) return new Set(scope.allowedUserIds ?? [scope.userId]);
  return new Set([scope.userId]);
}

/** ¿Puede esta sesión poner a `leaderId` al frente de un equipo? Una persona activa que no sea cliente. */
export async function puedeSerLider(scope: UserNetworkScope, leaderId: string): Promise<boolean> {
  const posibles = await lideresPosibles(scope);
  if (posibles && !posibles.has(leaderId)) return false;
  const db = getDatabaseClient();
  const [cuenta] = await db
    .select({ id: schema.userProfiles.id })
    .from(schema.userProfiles)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.userProfiles.roleId))
    .where(and(eq(schema.userProfiles.id, leaderId), eq(schema.userProfiles.status, "active"), ne(schema.roles.key, "cliente")))
    .limit(1);
  return Boolean(cuenta);
}
