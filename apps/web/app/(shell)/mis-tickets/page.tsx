import { eq } from "drizzle-orm";

import { schema } from "@tonala/shared/database";
import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { getServerSession } from "@/lib/session-server";
import { listarMisTicketsCliente } from "@/lib/tickets-detalle";

import { MisTicketsClient } from "./MisTicketsClient";

export const dynamic = "force-dynamic";

/**
 * Portal del Cliente (`/mis-tickets`): muestra exclusivamente los pedidos/tickets
 * pertenecientes al cliente autenticado.
 */
export default async function MisTicketsPage() {
  await requirePageAccess("/mis-tickets");
  const session = await getServerSession();
  const db = getDatabaseClient();

  const [tickets, [perfil]] = await Promise.all([
    listarMisTicketsCliente(session.userId),
    db
      .select({ displayName: schema.userProfiles.displayName, companyName: schema.userProfiles.companyName })
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.id, session.userId))
      .limit(1)
  ]);

  return (
    <MisTicketsClient
      tickets={tickets}
      nombreCliente={perfil?.displayName ?? session.displayName}
      empresaCliente={perfil?.companyName ?? null}
    />
  );
}
