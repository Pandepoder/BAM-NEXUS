import { and, eq, inArray } from "drizzle-orm";
import Link from "next/link";

import { schema } from "@tonala/shared/database";
import { ROLES_DEL_EQUIPO_BAM } from "@tonala/ui";

import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { contextoDeImportacion } from "@/lib/importar-ciudadanos-servicio";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";

import ImportarClient from "./ImportarClient";

/**
 * Importar contactos desde un Excel. Solo administración; una sola sede, así que nadie elige municipio. La
 * lógica está en `lib/importar-ciudadanos-servicio.ts`; aquí, lo que la pantalla necesita para empezar: la gente
 * de BAM que puede atenderlos: administración, PM y especialistas activos (nunca un cliente ni una cuenta con un rol
 * retirado, que ya no entra).
 */
export default async function ImportarPage() {
  await requirePageAccess("/crm/importar");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  const abierto = await contextoDeImportacion(alcance);

  if (!abierto.ok) {
    return (
      <div className="max-w-xl mx-auto p-4 md:p-8 space-y-4">
        <h1 className="text-2xl font-black text-slate-900">Importar desde Excel</h1>
        <p className="text-sm text-slate-600">{abierto.message}</p>
        <Link href="/crm/contacts" className="inline-flex min-h-11 items-center font-bold text-blue-700">
          Volver al Directorio
        </Link>
      </div>
    );
  }

  const u = schema.userProfiles;
  const personas = await getDatabaseClient()
    .select({ id: u.id, nombre: u.displayName, rol: schema.roles.name })
    .from(u)
    .innerJoin(schema.roles, eq(schema.roles.id, u.roleId))
    .where(and(eq(u.status, "active"), inArray(schema.roles.key, [...ROLES_DEL_EQUIPO_BAM])))
    .orderBy(u.displayName);

  return <ImportarClient personas={personas} />;
}
