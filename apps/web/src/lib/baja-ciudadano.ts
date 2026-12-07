import { eq } from "drizzle-orm";

import { type ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";

import { getDatabaseClient } from "@/lib/db-client";

/**
 * Dar de baja a un ciudadano. Es la única forma de quitarlo del padrón que ofrece el sistema.
 *
 * Había dos caminos con efectos opuestos (D10). La API marcaba la ficha como inactiva y lo
 * auditaba; el botón del Directorio y del detalle de equipo la **borraba físicamente**, sin
 * auditoría, con una cascada a mano que cubría 5 de las 9 claves foráneas hacia `contacts`. Uno de
 * cada seis ciudadanos (549 de 3 385) no se podía borrar: la transacción chocaba con
 * `visit_results`. Y los demás desaparecían para siempre, con sus notas, visitas y encuestas.
 *
 * La baja conserva todo el historial: la ficha pasa a `inactive` y deja de contarse en el
 * directorio, el mapa y los tableros, que ya filtran por `status = 'active'`. Queda una fila en
 * `audit_logs` con quién y cuándo.
 *
 * Quién puede hacerlo lo decide quien llama (hoy, solo administración).
 *
 * @returns `false` si el ciudadano no existe; `true` si quedó dado de baja (también si ya lo estaba).
 */
export async function darDeBajaCiudadano(contactId: string, actor: ActorContext): Promise<boolean> {
  const db = getDatabaseClient();
  return db.transaction(async (tx) => {
    const desactivados = await tx
      .update(schema.contacts)
      .set({ status: "inactive" })
      .where(eq(schema.contacts.id, contactId))
      .returning({ id: schema.contacts.id });
    if (desactivados.length === 0) return false;

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.actorId,
      action: "contacts.deactivate",
      entityType: "contact",
      entityId: contactId,
      correlationId: actor.correlationId,
      beforeData: null,
      afterData: { status: "inactive" }
    });

    return true;
  });
}
