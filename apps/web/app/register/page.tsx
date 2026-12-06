import "../publico.css";

import { FormularioRegistro } from "./FormularioRegistro";
import { MarcaAcceso } from "@/components/MarcaAcceso";
import { buscarInvitacionPorToken } from "@/lib/invitaciones";

export const dynamic = "force-dynamic";

/**
 * Activación de acceso por invitación administrada (`/register?token=...`).
 * Sin token vigente, informa que el acceso a BAM NEXUS es únicamente por invitación.
 */
export default async function RegisterPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = typeof rawToken === "string" && rawToken.trim() ? rawToken.trim() : null;
  const invitacion = token ? await buscarInvitacionPorToken(token) : null;

  return (
    <main className="pub login-pub">
      <MarcaAcceso volver={{ href: "/login", texto: "Volver a iniciar sesión" }} />

      <section className="login-panel" aria-labelledby="registro-titulo">
        <div className="login-panel-interior">
          <FormularioRegistro token={token} invitacion={invitacion} />
          <footer className="login-pie">BAM NEXUS <span>Existimos para servir, creamos para vivir.</span></footer>
        </div>
      </section>
    </main>
  );
}
