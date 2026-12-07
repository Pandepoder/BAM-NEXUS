import { redirect } from "next/navigation";

import { eq } from "drizzle-orm";
import { cache } from "react";

import { schema } from "@tonala/shared/database";

import { ShellWrapper } from "@/components/ShellWrapper";
import { getDatabaseClient } from "@/lib/db-client";
import { actorFromSession } from "@/lib/api-helpers";
import { RUTA_SESION_INACTIVA } from "@/lib/authorization";
import { getServerSession } from "@/lib/session-server";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { contarProblemasNuevos, contarRespuestasNuevas } from "@/lib/problemas-servicio";
import { contarCitasPorConfirmar } from "@/lib/citas-servicio";
import { contarPorAceptar } from "@/lib/incidencias-consulta";
import { puedeAbrir, rolesDeAcceso } from "@tonala/ui";

/**
 * Nombre visible del rol. La barra lateral lo tomaba de la cookie, así que a quien le cambiaban
 * el rol le seguía diciendo el anterior aunque el menú ya fuera el nuevo.
 */
const nombreDelRol = cache(async (roleKey: string): Promise<string> => {
  if (!roleKey) return "";
  const [rol] = await getDatabaseClient()
    .select({ name: schema.roles.name })
    .from(schema.roles)
    .where(eq(schema.roles.key, roleKey))
    .limit(1);
  return rol?.name || "";
});

/** Foto de perfil (3.6): la barra lateral la enseña en lugar de las iniciales. */
const fotoDelUsuario = cache(async (userId: string): Promise<string | null> => {
  const [u] = await getDatabaseClient()
    .select({ foto: schema.userProfiles.photoUrl })
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.id, userId))
    .limit(1);
  return u?.foto ?? null;
});

const NOMBRE_POR_OMISION = process.env.NEXT_PUBLIC_APP_NAME || "BAM NEXUS";

export async function generateMetadata() {
  return { title: NOMBRE_POR_OMISION };
}

export default async function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession();
  if (!session.isLoggedIn) {
    redirect("/login");
  }
  if (!(await actorFromSession())) {
    redirect(RUTA_SESION_INACTIVA);
  }

  // El rol, por el mismo motivo. La cookie conserva el rol que tenía al entrar, mientras que las
  // guardas de cada pantalla lo resuelven contra la base: a quien le cambian el rol le quedaba un
  // menú que ya no le corresponde, con entradas que al pulsarlas la rebotaban a su inicio (o sin
  // las que sí puede abrir). resolveUserNetworkScope está memoizada con cache(), así que en las
  // pantallas que de todas formas la piden esto no cuesta una consulta extra.
  const alcance = session.userId ? await resolveUserNetworkScope(session.userId) : null;
  const rolVigente = alcance?.roleKey || session.roleKey;
  // El maestro es una cuenta de administración con su marca (0023): se dice lo que es.
  const etiquetaDelRol = alcance?.isMaster ? "Administrador maestro" : (await nombreDelRol(rolVigente)) || session.roleName;
  // La misma condición con la que la API deja levantar incidencias y registrar actividades
  // (`requireLiderParaIncidencias`, `/equipo`): incluye a quien lidera un equipo aunque su rol
  // no sea de mando. El botón de crear se decidía por una lista de roles y ofrecía «Evento o
  // actividad» a quien no podía crearla (C7).
  const puedeCoordinar = Boolean(alcance && (alcance.isAdmin || alcance.isLeader));
  const foto = session.userId ? await fotoDelUsuario(session.userId) : null;
  // Solo administración revisa reportes de problemas: al resto no se le consulta nada.
  const problemasNuevos = alcance?.isAdmin ? await contarProblemasNuevos(alcance).catch(() => 0) : 0;
  // A cualquiera: respuestas a sus reportes que no ha visto.
  const respuestasNuevas = session.userId ? await contarRespuestasNuevas(session.userId).catch(() => 0) : 0;
  // Quien abre Incidencias: lo que le espera «por aceptar» (también los avisos de su gente, D9).
  const abreIncidencias = Boolean(alcance && rolesDeAcceso(alcance.roleKey, alcance.isMaster).some((r) => puedeAbrir("/admin-incidencias", r)));
  const porAceptar = alcance && abreIncidencias ? await contarPorAceptar(alcance).catch(() => 0) : 0;
  // Quien abre Citas: las que piden los clientes y le toca confirmar.
  const abreCitas = Boolean(alcance && rolesDeAcceso(alcance.roleKey, alcance.isMaster).some((r) => puedeAbrir("/citas", r)));
  const citasPorConfirmar = alcance && abreCitas ? await contarCitasPorConfirmar(alcance).catch(() => 0) : 0;

  return (
    <ShellWrapper
      userId={session.userId}
      userDisplayName={session.displayName}
      userPhotoUrl={foto}
      userRoleLabel={etiquetaDelRol}
      userRoleKey={rolVigente}
      esMaestro={Boolean(alcance?.isMaster)}
      puedeCoordinar={puedeCoordinar}
      appName={NOMBRE_POR_OMISION}
      problemasNuevos={problemasNuevos}
      respuestasNuevas={respuestasNuevas}
      porAceptar={porAceptar}
      citasPorConfirmar={citasPorConfirmar}
    >
      {children}
    </ShellWrapper>
  );
}
