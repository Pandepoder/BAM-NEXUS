import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { listarCitas, solicitarCita } from "@/lib/citas-servicio";
import { registrarError } from "@/lib/registro";

/**
 * Citas con clientes (`lib/citas-servicio.ts`). GET: las que ve quien pregunta. POST: el cliente pide una.
 */

export async function GET() {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  return NextResponse.json(await listarCitas(actor.actorId));
}

export async function POST(request: Request) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  let cuerpo: Record<string, unknown>;
  try {
    const crudo: unknown = await request.json();
    if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) throw new Error("invalid");
    cuerpo = crudo as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
  }
  try {
    const r = await solicitarCita(actor, cuerpo);
    if (!r.ok) return NextResponse.json({ error: r.message, code: r.code }, { status: r.status });
    return NextResponse.json({ id: r.id, duplicada: Boolean(r.duplicada) }, { status: r.duplicada ? 200 : 201 });
  } catch (error) {
    registrarError("Citas: no se pudo guardar la solicitud", error);
    return NextResponse.json({ error: "No se pudo guardar la cita. Intenta de nuevo." }, { status: 500 });
  }
}
