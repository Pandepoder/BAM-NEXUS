import { NextResponse } from "next/server";

import { buscarInvitacionPorToken } from "@/lib/invitaciones";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Valida un enlace de invitación de un solo uso sin exponer datos si no es válido. */
export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const rl = checkRateLimit(`invite-lookup:${ip}`, 30, 60 * 60 * 1000);
  if (!rl.allowed) return rateLimitResponse(rl);

  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const invitacion = await buscarInvitacionPorToken(token);
  if (!invitacion) {
    return NextResponse.json(
      { valid: false, message: "Esta invitación no es válida, ya fue usada o expiró." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    valid: true,
    displayName: invitacion.displayName,
    email: invitacion.email,
    companyName: invitacion.companyName,
    roleName: invitacion.roleName,
    expiresAt: invitacion.expiresAt
  });
}
