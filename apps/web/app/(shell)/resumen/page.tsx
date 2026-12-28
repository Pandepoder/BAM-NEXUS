import { Suspense } from "react";
import { eq } from "drizzle-orm";

import { schema } from "@tonala/shared/database";

import { CifrasCargando } from "@/components/ui/Huecos";
import { PrimerosPasos } from "@/components/PrimerosPasos";
import { requirePageAccess } from "@/lib/authorization";
import { getDatabaseClient } from "@/lib/db-client";
import { saludoPorHora } from "@/lib/fechas-nexo";
import { agendaDelInicio, cifrasDelInicio, pulsoDelInicio, siguientesDelInicio } from "@/lib/inicio-nexo";
import { intentar } from "@/lib/intentar";
import { resolveUserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";

import { CifrasDeInicio, HoyEnLaAgenda, PortadaDelInicio, PulsoDelEquipo, SiguienteMovimiento } from "./InicioNexo";
import { AgendaCargando, ListaCargando, PortadaCargando } from "./InicioCargando";

export const dynamic = "force-dynamic";

/**
 * «Inicio» de BAM NEXUS para quien coordina (administración y PM): qué urge, cómo va la semana y cuál es
 * el siguiente paso. Todo acotado al alcance de quien mira. Cada bloque llega cuando está listo.
 *
 * El orden del código es el del teléfono (la lista antes que las cifras); en escritorio, `nexus.css` los
 * acomoda en doce columnas.
 */
export default async function InicioPage() {
  await requirePageAccess("/resumen");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  const ahora = new Date();

  const cifras = intentar("cifras", cifrasDelInicio(alcance, ahora));
  const siguientes = intentar("tu siguiente movimiento", siguientesDelInicio(alcance, ahora));
  const agenda = intentar("agenda de hoy", agendaDelInicio(alcance, ahora));
  const pulso = intentar("pulso del equipo", pulsoDelInicio(alcance, ahora));

  const [persona] = await getDatabaseClient()
    .select({ nombre: schema.userProfiles.displayName })
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.id, session.userId))
    .limit(1);
  const nombre = (persona?.nombre || session.displayName || "equipo").split(/\s+/)[0];
  const titulo = `${saludoPorHora(ahora)}, ${nombre}`;

  return (
    <div className="nx-inicio">
      <div className="nx-inicio__portada">
        <Suspense fallback={<PortadaCargando titulo={titulo} />}>
          <PortadaDelInicio titulo={titulo} cifras={cifras} />
        </Suspense>
      </div>
      <div className="nx-inicio__siguiente">
        <Suspense fallback={<ListaCargando titulo="Tu siguiente movimiento" cuantas={3} />}>
          <SiguienteMovimiento siguientes={siguientes} ahora={ahora} />
        </Suspense>
      </div>
      <div className="nx-inicio__cifras">
        <Suspense fallback={<CifrasCargando etiqueta="Pedidos de un vistazo" />}>
          <CifrasDeInicio cifras={cifras} />
        </Suspense>
      </div>
      <div className="nx-inicio__agenda">
        <Suspense fallback={<AgendaCargando />}>
          <HoyEnLaAgenda agenda={agenda} ahora={ahora} />
        </Suspense>
      </div>
      <div className="nx-inicio__pulso">
        <Suspense fallback={<ListaCargando titulo="Pulso del equipo" cuantas={2} />}>
          <PulsoDelEquipo pulso={pulso} />
        </Suspense>
      </div>
      {/* Lo básico de cada rol: aquí va al final, para no empujar lo que urge. */}
      <div className="nx-inicio__pasos">
        <PrimerosPasos usuarioId={session.userId} rol={alcance.roleKey} />
      </div>
    </div>
  );
}
