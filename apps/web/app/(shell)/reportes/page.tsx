import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { schema } from "@tonala/shared/database";
import { getHomePathForRole } from "@tonala/ui";
import { condicionDeEquipos } from "@/lib/alcance-municipal";
import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { esAlcancePm } from "@/lib/incident-visibility";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";
import { listarClientesActivos } from "@/lib/tickets-detalle";

import ReportesClient from "./ReportesClient";

export const dynamic = "force-dynamic";

export default async function ReportesPage() {
  await requirePageAccess("/reportes");

  const db = getDatabaseClient();
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  // El rol abre la pantalla; al especialista, además, le hace falta el permiso «Abre pedidos» (el mismo que pide la API).
  if (!alcance.permisos.coordina) redirect(getHomePathForRole(alcance.roleKey));
  const esPm = esAlcancePm(alcance);

  const [usersRaw, teams, clientes] = await Promise.all([
    db
      .select({
        id: schema.userProfiles.id,
        displayName: schema.userProfiles.displayName,
        email: schema.userProfiles.email,
        rolKey: schema.roles.key
      })
      .from(schema.userProfiles)
      .innerJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
      .where(
        and(
          eq(schema.userProfiles.status, "active"),
          alcance.isMaster || esPm ? undefined : inArray(schema.userProfiles.id, alcance.teammateUserIds)
        )
      )
      .orderBy(asc(schema.userProfiles.displayName)),
    db
      .select({
        id: schema.teams.id,
        name: schema.teams.name,
        zone: schema.teams.zone,
        memberCount: sql<number>`(SELECT count(*)::int FROM team_members m WHERE m.team_id = ${schema.teams.id})`
      })
      .from(schema.teams)
      .where(alcance.isMaster || esPm ? undefined : condicionDeEquipos(alcance))
      .orderBy(asc(schema.teams.name)),
    listarClientesActivos()
  ]);

  const users = usersRaw
    .filter((u) => u.rolKey !== "cliente")
    .map(({ id, displayName, email }) => ({ id, displayName, email }));

  return (
    <ReportesClient
      users={users}
      teams={teams}
      clientes={clientes}
      usuarioActualId={session.userId}
      pedidosEsperan={!alcance.permisos.aceptaSusPedidos}
    />
  );
}
