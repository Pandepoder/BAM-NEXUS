import { eq } from "drizzle-orm";

import { MODULOS_DEL_NEXO, puedeAbrir, rolesDeAcceso, type ModuloDelNexo } from "@tonala/ui";
import { schema } from "@tonala/shared/database";

import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { saludoPorHora } from "@/lib/fechas-nexo";
import { datosDelInicio } from "@/lib/inicio-nexo";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";

import { InicioNexo } from "./InicioNexo";

export const dynamic = "force-dynamic";

/**
 * «Inicio» de BAM NEXUS para quien coordina (administración, PM y dirección): lo que pide el
 * siguiente movimiento, la carga del equipo y los módulos que este rol abre. Todo acotado al
 * alcance de quien mira.
 */
export default async function InicioPage() {
  await requirePageAccess("/resumen");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  const ahora = new Date();

  const [persona, datos] = await Promise.all([
    getDatabaseClient()
      .select({ nombre: schema.userProfiles.displayName })
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.id, session.userId))
      .limit(1),
    datosDelInicio(alcance, ahora)
  ]);

  const roles = rolesDeAcceso(alcance.roleKey, alcance.isMaster);
  const abre = (href: Parameters<typeof puedeAbrir>[0]) => roles.some((rol) => puedeAbrir(href, rol));
  const modulos: ModuloDelNexo[] = MODULOS_DEL_NEXO.filter((m) => m.enInicio)
    .map((m) => ({ ...m, pantallas: m.pantallas.filter((p) => abre(p.href)) }))
    .filter((m) => m.pantallas.length > 0);

  const nombreCompleto = persona[0]?.nombre || session.displayName || "equipo";
  const nombre = nombreCompleto.split(/\s+/)[0] ?? nombreCompleto;

  return (
    <InicioNexo
      saludo={saludoPorHora(ahora)}
      nombre={nombre}
      ahora={ahora.toISOString()}
      datos={datos}
      modulos={modulos}
      puedeAbrirBandeja={abre("/admin-incidencias")}
      puedeAbrirAgenda={abre("/equipo")}
    />
  );
}
