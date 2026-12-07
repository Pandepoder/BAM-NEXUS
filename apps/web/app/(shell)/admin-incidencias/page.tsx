import { and, asc, eq, inArray } from "drizzle-orm";

import { puedeAbrir } from "@tonala/ui";
import { schema } from "@tonala/shared/database";

import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { consultarIncidencias } from "@/lib/incidencias-consulta";
import { leerFiltrosDeIncidencias } from "@/lib/incidencias-filtros";
import { esAlcancePm } from "@/lib/incident-visibility";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";
import { listarClientesActivos } from "@/lib/tickets-detalle";

import IncidenciasClient from "./IncidenciasClient";

export const dynamic = "force-dynamic";

export default async function AdminIncidenciasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageAccess("/admin-incidencias");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  const filtros = { ...leerFiltrosDeIncidencias(await searchParams), q: "" };
  const esPm = esAlcancePm(alcance);
  const puedeVerClientes = alcance.isAdmin || esPm;

  const db = getDatabaseClient();
  const [inicial, personasRaw, equipos, clientes] = await Promise.all([
    consultarIncidencias(alcance, filtros),
    db
      .select({ id: schema.userProfiles.id, nombre: schema.userProfiles.displayName, rolKey: schema.roles.key })
      .from(schema.userProfiles)
      .innerJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
      .where(
        and(
          eq(schema.userProfiles.status, "active"),
          alcance.isMaster || esPm
            ? undefined
            : inArray(schema.userProfiles.id, alcance.allowedUserIds?.length ? alcance.allowedUserIds : [alcance.userId])
        )
      )
      .orderBy(asc(schema.userProfiles.displayName)),
    alcance.isMaster || esPm || alcance.teamIds.length > 0
      ? db
          .select({ id: schema.teams.id, nombre: schema.teams.name })
          .from(schema.teams)
          .where(alcance.isMaster || esPm ? undefined : inArray(schema.teams.id, alcance.teamIds))
          .orderBy(asc(schema.teams.name))
      : Promise.resolve([] as Array<{ id: string; nombre: string }>),
    puedeVerClientes ? listarClientesActivos() : Promise.resolve([])
  ]);

  const personas = personasRaw.filter((p) => p.rolKey !== "cliente").map(({ id, nombre }) => ({ id, nombre }));

  return (
    <IncidenciasClient
      inicial={inicial}
      filtrosIniciales={filtros}
      personas={personas}
      equipos={equipos}
      clientes={clientes.map((c) => ({ id: c.id, nombre: c.nombre, empresa: c.empresa }))}
      puedeAsignar={alcance.permisos.coordina}
      puedeCrearTicket={puedeAbrir("/reportes", alcance.roleKey) && alcance.permisos.coordina}
    />
  );
}
