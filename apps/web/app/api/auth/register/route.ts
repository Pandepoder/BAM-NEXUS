import { NextResponse } from "next/server";

import { aceptarInvitacion } from "@/lib/invitaciones";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { registrarError } from "@/lib/registro";
import { safeErrorMessage } from "@/lib/safe-error";

export const dynamic = "force-dynamic";

/**
 * Alta de usuarios en BAM NEXUS: EXCLUSIVAMENTE por invitación de un administrador.
 * Cualquier petición sin `inviteToken` válido se rechaza con 403.
 */
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
    const rl = checkRateLimit(`register:${ip}`, 30, 60 * 60 * 1000);
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = (await request.json().catch(() => null)) as {
      inviteToken?: string;
      password?: string;
      phone?: string;
    } | null;

    if (!body || !body.inviteToken) {
      return NextResponse.json(
        {
          code: "invite_only",
          message: "El acceso a BAM NEXUS es únicamente por invitación de un administrador."
        },
        { status: 403 }
      );
    }

    const resultado = await aceptarInvitacion({
      token: body.inviteToken,
      password: body.password ?? "",
      phone: body.phone ?? null
    });

    if (!resultado.ok) {
      return NextResponse.json(
        {
          code: resultado.status === 403 ? "invalid_invitation" : "validation_error",
          message: resultado.error,
          ...(resultado.campo ? { campo: resultado.campo } : {})
        },
        { status: resultado.status }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        email: resultado.email,
        displayName: resultado.displayName,
        message: "Tu cuenta en BAM NEXUS quedó activa. Ya puedes iniciar sesión."
      },
      { status: 201 }
    );
  } catch (error) {
    registrarError("Registration error:", error);
    return NextResponse.json(
      { code: "internal_error", message: safeErrorMessage(error, "No se pudo activar la invitación.") },
      { status: 500 }
    );
  }
}
