import { NextResponse } from "next/server";

import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { leerBusqueda } from "@/lib/buscador";
import { buscarEnNexus } from "@/lib/buscador-servicio";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { registrarError } from "@/lib/registro";

export const dynamic = "force-dynamic";

/**
 * Pedidos y contactos para el buscador del panel (Ctrl+K). Es `POST` a propósito: lo que se escribe puede ser
 * un nombre o un teléfono, y va en el cuerpo y no en la dirección. Entra cualquier sesión; qué encuentra lo
 * decide su alcance (`buscador-servicio.ts`).
 */
export async function POST(req: Request) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();

  // Holgado para quien teclea (una búsqueda por pausa) y corto para quien quisiera barrer el Directorio.
  const limite = checkRateLimit(`buscar:${actor.actorId}`, 120, 60_000);
  if (!limite.allowed) return rateLimitResponse(limite);

  let q: string;
  try {
    q = leerBusqueda(await req.json());
  } catch {
    return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
  }

  try {
    const alcance = await resolveUserNetworkScope(actor.actorId);
    return NextResponse.json(await buscarEnNexus(alcance, q), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    registrarError("Error en POST /api/buscar", error);
    return NextResponse.json({ error: "No se pudo buscar. Vuelve a intentarlo." }, { status: 500 });
  }
}
