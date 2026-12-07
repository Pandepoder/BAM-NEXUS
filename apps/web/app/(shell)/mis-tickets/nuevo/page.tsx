import { requirePageAccess } from "@/lib/authorization";
import { CLAVES_DEPARTAMENTO_BAM } from "@/lib/categorias-incidencia";
import { getServerSession } from "@/lib/session-server";
import { pedidoRelacionado } from "@/lib/tickets-detalle";

import { NuevoPedidoClient } from "./NuevoPedidoClient";

export const dynamic = "force-dynamic";

const primero = (valor: string | string[] | undefined) => (Array.isArray(valor) ? valor[0] : valor);
const esDepartamento = (valor: string | undefined): valor is string => (CLAVES_DEPARTAMENTO_BAM as readonly string[]).includes(valor ?? "");

export default async function NuevoPedidoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageAccess("/mis-tickets/nuevo");
  const session = await getServerSession();
  const parametros = await searchParams;
  // Desde un pedido cerrado («¿Volvió a fallar?», por ejemplo al escanear su QR): el nuevo dice de cuál sale.
  // Solo si quien pide ve ese pedido; si no, el formulario sale como siempre.
  const idRelacionado = primero(parametros.relacionado);
  const relacionado = idRelacionado ? await pedidoRelacionado(idRelacionado, session.userId) : null;
  // Los atajos del portal («¿Qué necesitas hoy?») llegan con el departamento ya elegido.
  const pedida = primero(parametros.categoria);
  const categoriaInicial = esDepartamento(pedida) ? pedida : relacionado && esDepartamento(relacionado.categoria) ? relacionado.categoria : "diseno";
  return (
    <NuevoPedidoClient
      usuarioId={session.userId}
      categoriaInicial={categoriaInicial}
      relacionado={relacionado ? { id: relacionado.id, folio: relacionado.folio, titulo: relacionado.titulo } : null}
    />
  );
}
