import { requirePageAccess } from "@/lib/authorization";
import { CLAVES_DEPARTAMENTO_BAM } from "@/lib/categorias-incidencia";
import { getServerSession } from "@/lib/session-server";

import { NuevoPedidoClient } from "./NuevoPedidoClient";

export const dynamic = "force-dynamic";

export default async function NuevoPedidoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageAccess("/mis-tickets/nuevo");
  const session = await getServerSession();
  // Los atajos del portal («¿Qué necesitas hoy?») llegan con el departamento ya elegido.
  const pedida = (await searchParams).categoria;
  const valor = Array.isArray(pedida) ? pedida[0] : pedida;
  const categoriaInicial = (CLAVES_DEPARTAMENTO_BAM as readonly string[]).includes(valor ?? "") ? valor! : "diseno";
  return <NuevoPedidoClient usuarioId={session.userId} categoriaInicial={categoriaInicial} />;
}
