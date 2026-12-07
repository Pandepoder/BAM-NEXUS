import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { cancelarCita, confirmarCita, rechazarCita } from "@/lib/citas-servicio";
import { registrarError } from "@/lib/registro";

/**
 * Decidir sobre una cita: `{ accion: "confirmar", scheduledStart, durationMinutes, attendedByUserId,
 * meetingPlace, bamNote }` (también para cambiar el horario de una confirmada), `{ accion: "rechazar",
 * motivo }` o `{ accion: "cancelar", motivo }`. Quién puede cada cosa lo decide `lib/citas-servicio.ts`.
 */
export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();
  const { id } = await props.params;
  let cuerpo: Record<string, unknown>;
  try {
    const crudo: unknown = await request.json();
    if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) throw new Error("invalid");
    cuerpo = crudo as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
  }
  try {
    const r =
      cuerpo.accion === "confirmar"
        ? await confirmarCita(actor, id, cuerpo)
        : cuerpo.accion === "rechazar"
          ? await rechazarCita(actor, id, cuerpo.motivo)
          : cuerpo.accion === "cancelar"
            ? await cancelarCita(actor, id, cuerpo.motivo)
            : null;
    if (!r) return NextResponse.json({ error: "La acción debe ser «confirmar», «rechazar» o «cancelar».", code: "accion_invalida" }, { status: 400 });
    if (!r.ok) return NextResponse.json({ error: r.message, code: r.code }, { status: r.status });
    return NextResponse.json({ id: r.id });
  } catch (error) {
    registrarError("Citas: no se pudo actualizar", error);
    return NextResponse.json({ error: "No se pudo actualizar la cita. Intenta de nuevo." }, { status: 500 });
  }
}
