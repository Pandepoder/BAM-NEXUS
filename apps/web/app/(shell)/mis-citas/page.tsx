import { requirePageAccess } from "@/lib/authorization";
import { listarCitas } from "@/lib/citas-servicio";
import { getServerSession } from "@/lib/session-server";

import { MisCitasClient } from "./MisCitasClient";

export const dynamic = "force-dynamic";

/** Las citas del cliente con BAM: las que pidió, las confirmadas con su enlace o lugar, y las anteriores. */
export default async function MisCitasPage() {
  await requirePageAccess("/mis-citas");
  const session = await getServerSession();
  const ahora = new Date();
  const { citas } = await listarCitas(session.userId, ahora);
  return <MisCitasClient citas={citas} ahora={ahora.toISOString()} />;
}
