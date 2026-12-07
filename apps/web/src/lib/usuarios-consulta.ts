import { and, asc, count, eq, ne, or, sql, type SQL } from "drizzle-orm";

import { patronDeBusqueda, schema, sinAcentosSql } from "@tonala/shared/database";

import { condicionDeCuentasGobernadas } from "./alcance-municipal";
import { getDatabaseClient } from "./db-client";
import type { UserNetworkScope } from "./network-hierarchy";
import { POR_PAGINA_USUARIOS, type FiltrosDeUsuarios } from "./usuarios-filtros";

/**
 * La lista de «Usuarios y permisos»: una página de las cuentas que esta administración ve, con sus filtros. La
 * usan la pantalla (la primera página, los conteos y las solicitudes) y `POST /api/admin/usuarios/consulta` (el
 * buscador, los filtros y las páginas siguientes). Antes vivía en la pantalla y el buscador viajaba en la
 * dirección web (observación O2 del plan de auditoría de menús).
 */

export type FilaDeUsuario = {
  userId: string;
  displayName: string;
  email: string;
  status: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  esMaestro: boolean;
  /** Si esta sesión la gobierna (`gobierno-de-cuentas.ts`): solo entonces salen sus acciones. */
  gobernable: boolean;
  /** Los interruptores de permisos extra (0036), tal como están guardados; cada uno cuenta solo con su rol. */
  permisos: InterruptoresDeLaFila;
};

export type InterruptoresDeLaFila = { editaEquipos: boolean; abrePedidos: boolean; aceptaSusPedidos: boolean };

export type PaginaDeUsuarios = { filas: FilaDeUsuario[]; total: number; totalPaginas: number; pagina: number };

/**
 * Qué cuentas se ven: administración, todas (una sola sede, Fase 4 del plan de limpieza); nadie más. Lo que cada
 * administración puede hacer con ellas lo decide `condicionDeCuentasGobernadas`.
 */
export function cuentasVisibles(alcance: UserNetworkScope): SQL {
  return alcance.isAdmin ? sql`true` : sql`false`;
}

export async function consultarUsuarios(alcance: UserNetworkScope, f: FiltrosDeUsuarios): Promise<PaginaDeUsuarios> {
  const db = getDatabaseClient();
  const { userProfiles, roles } = schema;
  const visibles = cuentasVisibles(alcance);
  // La misma regla con la que actúan las acciones, para enseñar los botones solo donde valen.
  const gobernable = sql<boolean>`(${condicionDeCuentasGobernadas(alcance)})`;

  // Las solicitudes pendientes van aparte (y completas), fuera de la lista paginada.
  const filtros: SQL[] = [ne(userProfiles.status, "pending"), visibles];
  if (f.estado !== "todos") filtros.push(eq(userProfiles.status, f.estado));
  // Un rol que no existe se ignora, como antes.
  if (f.rol) {
    const [existe] = await db.select({ key: roles.key }).from(roles).where(eq(roles.key, f.rol)).limit(1);
    if (existe) filtros.push(eq(roles.key, f.rol));
  }
  if (f.q) {
    const patron = patronDeBusqueda(f.q);
    filtros.push(or(sql`${sinAcentosSql(userProfiles.displayName)} LIKE ${patron}`, sql`lower(${userProfiles.email}) LIKE ${patron}`)!);
  }
  const filtro = and(...filtros);

  const [encontrados] = await db.select({ total: count() }).from(userProfiles).innerJoin(roles, eq(roles.id, userProfiles.roleId)).where(filtro);
  const total = Number(encontrados?.total ?? 0);
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA_USUARIOS));
  const pagina = Math.min(f.pagina, totalPaginas);

  const filas = await db
    .select({
      userId: userProfiles.id,
      displayName: userProfiles.displayName,
      email: userProfiles.email,
      status: userProfiles.status,
      roleId: userProfiles.roleId,
      roleKey: roles.key,
      roleName: roles.name,
      esMaestro: userProfiles.isMasterAdmin,
      gobernable,
      canEditTeams: userProfiles.canEditTeams,
      canOpenOrders: userProfiles.canOpenOrders,
      canAcceptOwnOrders: userProfiles.canAcceptOwnOrders
    })
    .from(userProfiles)
    .innerJoin(roles, eq(roles.id, userProfiles.roleId))
    .where(filtro)
    .orderBy(asc(userProfiles.displayName), asc(userProfiles.id))
    .limit(POR_PAGINA_USUARIOS)
    .offset((pagina - 1) * POR_PAGINA_USUARIOS);

  return {
    filas: filas.map(({ canEditTeams, canOpenOrders, canAcceptOwnOrders, ...u }) => ({
      ...u,
      esMaestro: Boolean(u.esMaestro),
      gobernable: Boolean(u.gobernable),
      permisos: { editaEquipos: Boolean(canEditTeams), abrePedidos: Boolean(canOpenOrders), aceptaSusPedidos: Boolean(canAcceptOwnOrders) }
    })),
    total,
    totalPaginas,
    pagina
  };
}
