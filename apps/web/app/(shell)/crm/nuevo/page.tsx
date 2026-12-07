import { getDatabaseClient } from "@/lib/db-client";
import { schema } from "@tonala/shared/database";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { and, inArray, eq } from "drizzle-orm";
import { getServerSession } from "@/lib/session-server";
import { requirePageAccess } from "@/lib/authorization";
import { ROLES_DEL_EQUIPO_BAM } from "@tonala/ui";
import NuevoContactoForm from "./NuevoContactoForm";

export default async function NuevoContactoPage() {
  // El alta de ciudadanos se cierra aquí y no en el layout de /crm, porque el
  // brigadista sí consulta el padrón pero no registra. Sin esta guarda entraba
  // por URL a un formulario que no le toca.
  await requirePageAccess("/crm/nuevo");
  const session = await getServerSession();

  const db = getDatabaseClient();
  const scope = await resolveUserNetworkScope(session.userId);

  // Quién tuvo el contacto: gente de BAM activa con un rol vigente (ni clientes ni roles retirados, que no
  // entran), de su alcance; con su rol al lado.
  const users = await db
    .select({
      id: schema.userProfiles.id,
      displayName: schema.userProfiles.displayName,
      rol: schema.roles.name
    })
    .from(schema.userProfiles)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.userProfiles.roleId))
    .where(
      and(
        eq(schema.userProfiles.status, "active"),
        inArray(schema.roles.key, [...ROLES_DEL_EQUIPO_BAM]),
        scope.isMaster ? undefined : inArray(schema.userProfiles.id, scope.teammateUserIds)
      )
    );

  const userOptions = users.map((u) => ({
    value: u.id,
    label: u.displayName,
    badge: u.rol
  }));

  return (
    <NuevoContactoForm
      userOptions={userOptions}
      currentUserId={session.userId || ""}
    />
  );
}
