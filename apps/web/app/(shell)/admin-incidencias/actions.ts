"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { actorFromSession } from "@/lib/api-helpers";
import { getDatabaseClient } from "@/lib/db-client";
import { ESTADOS_INCIDENCIA, esEstadoValido } from "@/lib/estados-incidencia";
import { incidenciasQuePuedeTrabajar } from "@/lib/incident-visibility";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { cargarContextoIncidencia, motivoSiAvisoPorAceptar, motivoSiNoPuedeAceptar } from "@/lib/permisos-incidencias";

const ROLES_DE_GESTION = ["admin", "pm", "especialista"];

export async function updateReportStatusAction(reportId: string, newStatus: string) {
  const actor = await actorFromSession();
  const isAllowed = actor && actor.roles.some((r) => ROLES_DE_GESTION.includes(r));
  if (!actor || !isAllowed) {
    return { error: "No tienes permisos para modificar tickets." };
  }

  if (!esEstadoValido(newStatus)) {
    return { error: `El estado "${newStatus}" no existe.` };
  }

  // Las mismas reglas de «por aceptar» que `PATCH /api/incidencias/[id]`: quien abrió un pedido solo lo retira
  // (o lo acepta, si tiene «Acepta sus propios pedidos»), y a uno ajeno lo aceptan administración o un PM.
  const c = await cargarContextoIncidencia(reportId, actor.actorId);
  if (c.incidencia) {
    const motivo =
      motivoSiAvisoPorAceptar(c.incidencia, actor.actorId, c.coordina, newStatus, c.equipos, c.esCliente) ??
      motivoSiNoPuedeAceptar(c.incidencia, actor.actorId, c, newStatus);
    if (motivo) return { error: motivo };
  }

  const alcance = await resolveUserNetworkScope(actor.actorId);
  const db = getDatabaseClient();
  try {
    const [actualizada] = await db.transaction(async (tx) => {
      const filas = await tx
        .update(schema.eventReports)
        .set({
          status: newStatus,
          updatedAt: new Date(),
          closedAt: ESTADOS_INCIDENCIA[newStatus]?.cerrada ? new Date() : null,
          closedByUserId: ESTADOS_INCIDENCIA[newStatus]?.cerrada ? actor.actorId : null
        })
        .where(
          and(
            eq(schema.eventReports.id, reportId),
            isNull(schema.eventReports.activityTypeId),
            incidenciasQuePuedeTrabajar(alcance)
          )
        )
        .returning({ id: schema.eventReports.id });

      if (filas[0]) {
        const etiqueta = ESTADOS_INCIDENCIA[newStatus]?.label ?? newStatus;
        await tx.insert(schema.activityHistory).values({
          eventReportId: reportId,
          actorUserId: actor.actorId,
          kind: newStatus === "resolved" ? "completed" : newStatus === "rechazada" ? "cancelled" : "edited",
          visibility: "public",
          note: `Estado actualizado a «${etiqueta}».`,
          data: { toStatus: newStatus }
        });
      }
      return filas;
    });

    if (!actualizada) {
      return {
        error: "Ese ticket no está bajo tu cargo: solo puede cambiarlo quien lo atiende o coordina."
      };
    }

    revalidatePath("/admin-incidencias");
    revalidatePath("/historial-incidencias");
    revalidatePath("/mis-tickets");
    revalidatePath(`/tickets/${reportId}`);
    return { success: true };
  } catch {
    return { error: "Error de base de datos al actualizar el estado." };
  }
}
