import { requirePageAccess } from "@/lib/authorization";
import { partesEnMexico } from "@/lib/citas";
import { listarCitas, responsablesPosibles } from "@/lib/citas-servicio";
import { getServerSession } from "@/lib/session-server";

import { CitasClient } from "./CitasClient";

export const dynamic = "force-dynamic";

/**
 * Las citas que piden los clientes, del lado de BAM. Administración y PM ven y deciden todas; el especialista,
 * las de los pedidos que trabaja y las que atiende (`citas-servicio.ts`).
 */
export default async function CitasPage() {
  await requirePageAccess("/citas");
  const session = await getServerSession();
  const ahora = new Date();
  const [{ citas, coordina }, responsables] = await Promise.all([listarCitas(session.userId, ahora), responsablesPosibles(session.userId)]);
  return (
    <CitasClient
      citas={citas}
      coordina={coordina}
      responsables={responsables}
      usuarioId={session.userId}
      ahora={ahora.toISOString()}
      hoy={partesEnMexico(ahora.toISOString()).fecha}
    />
  );
}
