import { eq } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { requirePageAccess } from "@/lib/authorization";
import { HORIZONTE_MAXIMO_MS, partesEnMexico } from "@/lib/citas";
import { pedidosParaCita } from "@/lib/citas-servicio";
import { getDatabaseClient } from "@/lib/db-client";
import { getServerSession } from "@/lib/session-server";

import { NuevaCitaClient } from "./NuevaCitaClient";

export const dynamic = "force-dynamic";

const primero = (valor: string | string[] | undefined) => (Array.isArray(valor) ? valor[0] : valor);

export default async function NuevaCitaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageAccess("/mis-citas/nueva");
  const session = await getServerSession();
  const parametros = await searchParams;
  const [pedidos, [perfil]] = await Promise.all([
    pedidosParaCita(session.userId),
    getDatabaseClient()
      .select({ telefono: schema.userProfiles.phone })
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.id, session.userId))
      .limit(1)
  ]);
  // Desde la ficha de un pedido («Agendar una reunión sobre este pedido»): ya elegido, si es uno suyo y abierto.
  const pedido = primero(parametros.ticket);
  const pedidoInicial = pedido && pedidos.some((p) => p.id === pedido) ? pedido : "";
  const ahora = Date.now();
  return (
    <NuevaCitaClient
      pedidos={pedidos}
      pedidoInicial={pedidoInicial}
      tieneTelefono={Boolean(perfil?.telefono?.trim())}
      hoy={partesEnMexico(new Date(ahora).toISOString()).fecha}
      limite={partesEnMexico(new Date(ahora + HORIZONTE_MAXIMO_MS).toISOString()).fecha}
    />
  );
}
