import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Fogata } from "@/components/Fogata";
import { RedesPublicas } from "@/components/RedesPublicas";
import { MARCA } from "@/lib/marca";

/**
 * Columna de marca de las pantallas de acceso (`/login` y `/register`): la fogata de BAM sobre azul noche,
 * la firma de BAM en arena (nunca a menos de 96 px de alto) y el lema oficial. En el teléfono es una banda
 * baja, para no empujar el formulario; en escritorio, toda la columna.
 */
export function MarcaAcceso({ volver }: { volver?: { href: string; texto: string } }) {
  return (
    <section className="login-marca" aria-label={MARCA.sistema}>
      <Fogata />
      {volver ? (
        <header className="login-arriba">
          <Link href={volver.href} className="login-volver">
            <ArrowLeft size={17} aria-hidden="true" />
            <span>{volver.texto}</span>
          </Link>
        </header>
      ) : null}

      <div className="login-marca-centro">
        <div className="login-lockup">
          <img src={MARCA.monograma.blanco} alt="BAM" width={430} height={541} className="login-logo" />
          <span className="login-firma">Nexus</span>
        </div>
        <div className="login-lema-caja">
          <h2 className="login-eslogan">
            <span>Existimos para <strong>servir</strong>,{" "}</span>
            <span>creamos para <strong>vivir</strong></span>
          </h2>
          <p className="login-nexo-texto">Cada pedido, cada entrega y cada cliente de BAM en un solo lugar.</p>
        </div>
      </div>

      <div className="login-marca-pie">
        <RedesPublicas />
      </div>
    </section>
  );
}
