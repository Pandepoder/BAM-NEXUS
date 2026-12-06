import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";
import { listarClientesActivos, obtenerDetalleTicket } from "@/lib/tickets-detalle";

import { TicketDetalleClient } from "./TicketDetalleClient";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAccess("/tickets");
  const session = await getServerSession();
  const { id } = await params;

  const detalle = await obtenerDetalleTicket(id, session.userId);
  if (!detalle) notFound();

  let personas: Array<{ id: string; nombre: string }> = [];
  let equipos: Array<{ id: string; nombre: string }> = [];
  let clientes: Array<{ id: string; nombre: string; empresa: string | null }> = [];

  if (detalle.permisos.puedeAsignar) {
    const alcance = await resolveUserNetworkScope(session.userId);
    const db = getDatabaseClient();
    const [listaPersonas, listaEquipos, listaClientes] = await Promise.all([
      db
        .select({ id: schema.userProfiles.id, nombre: schema.userProfiles.displayName, rolKey: schema.roles.key })
        .from(schema.userProfiles)
        .innerJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
        .where(
          and(
            eq(schema.userProfiles.status, "active"),
            alcance.isMaster || alcance.isPm
              ? undefined
              : inArray(schema.userProfiles.id, alcance.allowedUserIds?.length ? alcance.allowedUserIds : [alcance.userId])
          )
        )
        .orderBy(asc(schema.userProfiles.displayName)),
      alcance.isMaster || alcance.isPm || alcance.teamIds.length > 0
        ? db
            .select({ id: schema.teams.id, nombre: schema.teams.name })
            .from(schema.teams)
            .where(alcance.isMaster || alcance.isPm ? undefined : inArray(schema.teams.id, alcance.teamIds))
            .orderBy(asc(schema.teams.name))
        : Promise.resolve([]),
      listarClientesActivos()
    ]);

    personas = listaPersonas.filter((p) => p.rolKey !== "cliente").map(({ id: uid, nombre }) => ({ id: uid, nombre }));
    equipos = listaEquipos;
    clientes = listaClientes.map((c) => ({ id: c.id, nombre: c.nombre, empresa: c.empresa }));
  }

  return (
    <TicketDetalleClient
      inicial={detalle}
      personas={personas}
      equipos={equipos}
      clientes={clientes}
    />
  );
}
