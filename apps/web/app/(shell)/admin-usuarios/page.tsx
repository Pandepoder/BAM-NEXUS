import { and, asc, count, eq, sql } from "drizzle-orm";
import { Users, UserCheck, Clock, UserX } from "lucide-react";

import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { schema } from "@tonala/shared/database";
import { condicionDeCuentasGobernadas } from "@/lib/alcance-municipal";
import { rolesQuePuedeDar } from "@/lib/gobierno-de-cuentas";
import { listarInvitacionesPendientes } from "@/lib/invitaciones";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";
import { consultarUsuarios, cuentasVisibles } from "@/lib/usuarios-consulta";
import { leerFiltrosDeUsuarios } from "@/lib/usuarios-filtros";
import { CreateUserModal } from "./CreateUserModal";
import { InvitacionesPendientesCard } from "./InvitacionesPendientesCard";
import { InviteUserModal } from "./InviteUserModal";
import { PendingUsersCard } from "./PendingUsersCard";
import { TablaDeUsuarios } from "./TablaDeUsuarios";
import { TarjetaKpi } from "@/components/ui/TarjetaKpi";

/**
 * Control de Usuarios.
 *
 * Antes cargaba a todas las cuentas de una vez, cada fila con su selector de roles y su menú de
 * acciones: 2 MB de HTML y 5,3 s con 177 usuarios (C11). Es la pantalla desde la que el
 * administrador maestro gobernará todos los municipios, así que ahora se busca y se pagina en la
 * base: 25 filas por página, con búsqueda por nombre o correo y filtros de rol y estado. Las
 * solicitudes pendientes van aparte y completas: son pocas y hay que atenderlas todas.
 *
 * Una sola sede (Fase 4 del plan de limpieza): toda cuenta de administración ve todas las cuentas, sin filtro de
 * municipio. Las acciones solo salen en las cuentas que esa sesión gobierna (`gobierno-de-cuentas.ts`): nadie se
 * gobierna a sí mismo y la cuenta del maestro se gobierna desde el servidor.
 *
 * La tabla (`TablaDeUsuarios.tsx`) busca con `POST /api/admin/usuarios/consulta`: el texto buscado ya no va en
 * la dirección web (observación O2 del plan de auditoría de menús). La primera página sale de aquí. Ver
 * `lib/usuarios-consulta.ts`.
 */
export default async function AdminUsuariosPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageAccess("/admin-usuarios");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);

  const pedidos = leerFiltrosDeUsuarios(await searchParams);
  const visibles = cuentasVisibles(alcance);
  const filtros = pedidos;

  const db = getDatabaseClient();
  const { userProfiles, roles } = schema;
  const gobernable = sql<boolean>`(${condicionDeCuentasGobernadas(alcance)})`;

  const [allRoles, opciones, porEstado, pendientes, inicial, invitaciones] = await Promise.all([
    db.select({ id: roles.id, key: roles.key, name: roles.name }).from(roles).orderBy(asc(roles.name)),
    rolesQuePuedeDar(alcance),
    db.select({ status: userProfiles.status, total: count() }).from(userProfiles).where(visibles).groupBy(userProfiles.status),
    db
      .select({
        userId: userProfiles.id,
        displayName: userProfiles.displayName,
        email: userProfiles.email,
        createdAt: userProfiles.createdAt,
        homeAddress: userProfiles.homeAddress,
        homeColony: userProfiles.homeColony,
        homeMunicipality: userProfiles.homeMunicipality,
        phone: userProfiles.phone
      })
      .from(userProfiles)
      .where(and(eq(userProfiles.status, "pending"), visibles, gobernable))
      .orderBy(asc(userProfiles.createdAt)),
    consultarUsuarios(alcance, filtros),
    listarInvitacionesPendientes(alcance)
  ]);
  const roleOptions = opciones.map((r) => ({ id: r.id, key: r.key, name: r.name }));

  const conteo = (s: string) => Number(porEstado.find((e) => e.status === s)?.total ?? 0);
  const totalRegistrados = porEstado.reduce((suma, e) => suma + Number(e.total), 0);
  const pendingUsers = pendientes.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }));

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="sr-only">Usuarios y permisos</h1>
          <p className="nx-encabezado__texto">
            Las cuentas del equipo de BAM y de sus clientes. Aquí das roles y, persona por persona, los permisos extra.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <InviteUserModal roles={roleOptions} />
          <CreateUserModal roles={roleOptions} />
        </div>
      </div>

      {/* Cifras de las cuentas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <TarjetaKpi etiqueta="Total registrados" valor={totalRegistrados} icono={Users} />
        <TarjetaKpi etiqueta="Usuarios activos" valor={conteo("active")} icono={UserCheck} />
        <TarjetaKpi etiqueta="Solicitudes pendientes" valor={conteo("pending")} icono={Clock} />
        <TarjetaKpi etiqueta="De baja o rechazados" valor={conteo("inactive") + conteo("rejected")} icono={UserX} />
      </div>

      {/* Pending Invitations Section */}
      <InvitacionesPendientesCard invitaciones={invitaciones} />

      {/* Pending Requests Section */}
      <PendingUsersCard pendingUsers={pendingUsers} roles={roleOptions} />

      {/* Main Users Table */}
      <TablaDeUsuarios
        inicial={inicial}
        filtrosIniciales={filtros}
        roles={allRoles.map((r) => ({ key: r.key, name: r.name }))}
        roleOptions={roleOptions}
        esMaestro={alcance.isMaster}
      />
    </div>
  );
}
