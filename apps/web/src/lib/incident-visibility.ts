import { and, eq, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { schema } from "@tonala/shared/database";

import { CLAVES_DEPARTAMENTO_BAM } from "./categorias-incidencia";
import { genteDelMunicipio, type UserNetworkScope } from "./network-hierarchy";

export const esAlcanceCliente = (scope: UserNetworkScope): boolean =>
  scope.isClient === true || scope.roleKey === "cliente";

export const esAlcancePm = (scope: UserNetworkScope): boolean =>
  scope.isPm === true || scope.roleKey === "pm";

/**
 * Qué tickets / incidencias (y actividades de la bitácora) ve cada quien.
 *
 * - **Cliente (`cliente`):** AISLAMIENTO ESTRICTO. Únicamente los tickets donde `client_user_id = userId`
 *   o (en registros sin `client_user_id`) `created_by_user_id = userId`, y jamás actividades de agenda.
 *   Un cliente nunca ve tickets ni adjuntos de otro cliente.
 * - **Administrador maestro (`isMaster`):** todos los tickets del sistema.
 * - **Project Manager (`pm`):** todos los tickets de clientes (`client_user_id IS NOT NULL`), todos los
 *   tickets de departamentos BAM, más lo de su alcance/equipos.
 * - **Administrador (`isAdmin`):** todos los tickets de clientes y de departamentos BAM (como un PM),
 *   más su ámbito municipal heredado.
 * - **Especialista (`especialista`) y roles internos:** los tickets que levantó, tiene asignados o
 *   están asignados a alguno de sus equipos/departamentos.
 */
export function incidentScopeCondition(scope: UserNetworkScope): SQL | undefined {
  if (scope.isMaster) return undefined;
  const t = schema.eventReports;

  if (esAlcanceCliente(scope)) {
    return and(
      isNull(t.activityTypeId),
      or(
        eq(t.clientUserId, scope.userId),
        and(isNull(t.clientUserId), eq(t.createdByUserId, scope.userId))
      )
    );
  }

  if (esAlcancePm(scope)) {
    const personas = scope.allowedUserIds ?? [scope.userId];
    return or(
      and(isNull(t.activityTypeId), isNotNull(t.clientUserId)),
      and(isNull(t.activityTypeId), inArray(t.category, [...CLAVES_DEPARTAMENTO_BAM])),
      personas.length > 0 ? inArray(t.createdByUserId, personas) : undefined,
      personas.length > 0 ? inArray(t.assignedToUserId, personas) : undefined,
      scope.teamIds.length > 0 ? inArray(t.assignedTeamId, scope.teamIds) : undefined
    );
  }

  if (scope.isAdmin) {
    // En BAM la administración es Dirección: ve, como mínimo, lo mismo que un PM (todos los pedidos de
    // clientes y de los departamentos BAM). Antes su alcance era solo municipal y, como los clientes
    // están en «General», un administrador que no era el maestro tenía la bandeja vacía.
    const deBam = or(
      and(isNull(t.activityTypeId), isNotNull(t.clientUserId)),
      and(isNull(t.activityTypeId), inArray(t.category, [...CLAVES_DEPARTAMENTO_BAM]))
    );
    const municipio = scope.adminMunicipalityId;
    if (!municipio) return or(deBam, eq(t.createdByUserId, scope.userId), eq(t.assignedToUserId, scope.userId));
    const gente = genteDelMunicipio(municipio);
    return or(
      deBam,
      eq(t.municipalityId, municipio),
      sql`${t.createdByUserId} IN (${gente})`,
      sql`${t.clientUserId} IN (${gente})`,
      sql`${t.assignedToUserId} IN (${gente})`,
      sql`${t.assignedTeamId} IN (SELECT teq.id FROM teams teq WHERE teq.municipality_id = ${municipio})`
    );
  }

  const personas = scope.allowedUserIds ?? [];
  if (personas.length === 0) return sql`false`;

  return or(
    inArray(t.createdByUserId, personas),
    inArray(t.assignedToUserId, personas),
    scope.teamIds.length > 0 ? inArray(t.assignedTeamId, scope.teamIds) : undefined
  );
}

/**
 * Qué tickets puede MODIFICAR un alcance (en SQL, para la bandeja y acciones en bloque).
 * Los clientes solo actúan sobre sus propios pedidos (con transiciones restringidas en `permisos-incidencias`).
 */
export function incidenciasQuePuedeTrabajar(scope: UserNetworkScope): SQL | undefined {
  if (scope.isAdmin || esAlcancePm(scope)) return incidentScopeCondition(scope);
  if (esAlcanceCliente(scope)) return incidentScopeCondition(scope);
  const t = schema.eventReports;
  const mando = scope.commandUserIds ?? [];
  if (mando.length === 0) return sql`false`;
  return or(
    inArray(t.createdByUserId, mando),
    inArray(t.assignedToUserId, mando),
    scope.teamIds.length > 0 ? inArray(t.assignedTeamId, scope.teamIds) : undefined
  );
}

/**
 * Los pedidos «por aceptar» que esta persona puede aceptar: administración y PM, todos los que ve; el especialista
 * con «Acepta sus propios pedidos», los suyos. Nadie más: liderar un equipo ya no da el poder de aceptar (Fase 4
 * del plan de limpieza), y el diálogo de permisos le dice a administración que esos pedidos esperan a BAM. Es la
 * misma regla que aplica `motivoSiNoPuedeAceptar` al guardar, y la que cuentan el número junto a «Pedidos» y el
 * filtro «Por revisar».
 */
export function pedidosQuePuedeAceptar(scope: UserNetworkScope): SQL | undefined {
  if (scope.isAdmin || esAlcancePm(scope)) return incidentScopeCondition(scope);
  if (esAlcanceCliente(scope) || !scope.permisos.aceptaSusPedidos) return sql`false`;
  return eq(schema.eventReports.createdByUserId, scope.userId);
}
