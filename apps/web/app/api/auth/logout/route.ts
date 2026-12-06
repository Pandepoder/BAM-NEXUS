import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { schema } from "@tonala/shared/database";
import { getDatabaseClient } from "@/lib/db-client";
import { registrarError } from "@/lib/registro";
import { destroyServerSession, getServerSession } from "@/lib/session-server";

/**
 * Cerrar sesión invalida la cookie también en el servidor: la sesión no guarda estado, así que se
 * sube la versión de sesión de la cuenta (0023). Una copia de la cookie deja de servir en el acto
 * (antes seguía viva hasta 7 días). Efecto: se cierran las sesiones de esa cuenta en todos sus
 * dispositivos.
 */
export async function POST() {
  const session = await getServerSession();
  if (session.isLoggedIn && session.userId) {
    try {
      await getDatabaseClient()
        .update(schema.userProfiles)
        .set({ sessionVersion: sql`${schema.userProfiles.sessionVersion} + 1` })
        // Solo una sesión vigente sube la versión: una cookie ya invalidada no puede seguir
        // cerrando las sesiones de la cuenta.
        .where(and(eq(schema.userProfiles.id, session.userId), eq(schema.userProfiles.sessionVersion, session.sessionVersion)));
    } catch (error: unknown) {
      // Aun si la base no responde, la cookie de este navegador se borra.
      registrarError("Logout: no se pudo subir la versión de sesión", error);
    }
  }
  await destroyServerSession();
  redirect("/login");
}
