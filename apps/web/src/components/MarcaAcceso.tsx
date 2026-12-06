import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { RedesPublicas } from "@/components/RedesPublicas";
import { ESLOGAN_EN_TEXTO, MARCA } from "@/lib/marca";

/** Las piezas que se conectan al nexo, tal como aparecen en el menú. */
const PIEZAS_DEL_NEXO = ["Pedidos", "Clientes", "Equipo", "Indicadores"];

/**
 * Columna de marca BAM NEXUS para las pantallas de acceso (`/login` y `/register`):
 * logotipo vectorial oficial y lema sobre Noche BAM (#071F2E, contraste AAA), con la línea de
 * energía (rojo → flama → dorado) al pie.
 */
export function MarcaAcceso({ volver }: { volver?: { href: string; texto: string } }) {
  return (
    <section className="login-marca" aria-label={MARCA.sistema}>
      <div className="pub-aurora" aria-hidden="true"><i /><i /><i /></div>

      <header className="login-arriba">
        <span className="login-firma">
          <img src={MARCA.monograma.blanco} alt="" width={28} height={28} /> BAM <span className="login-firma-acento">NEXUS</span>
        </span>
        {volver ? (
          <Link href={volver.href} className="login-volver">
            <ArrowLeft size={17} aria-hidden="true" />
            <span>{volver.texto}</span>
          </Link>
        ) : null}
      </header>

      <div className="login-marca-centro login-marca-centro--bam">
        <div className="login-marca-texto">
          <p className="login-ceja">PEDIDOS · EQUIPO · CLIENTES</p>
          <div className="login-bam-lockup">
            <img
              src={MARCA.logoCompleto.blanco}
              alt="BAM"
              width={118}
              height={190}
              className="login-bam-logo"
            />
          </div>
          <h2 className="login-eslogan login-eslogan--bam">
            <span className="sr-only">{ESLOGAN_EN_TEXTO}</span>
            <img
              src={MARCA.lemaSvg}
              alt=""
              width={420}
              height={144}
              aria-hidden="true"
              className="login-bam-lema"
            />
          </h2>
          <p className="login-nexo-texto">Todo el trabajo de BAM conectado: cada pedido, cada entrega y cada cliente en un solo lugar.</p>
          <ul className="login-bam-depts" aria-label="Lo que se conecta en BAM NEXUS">
            {PIEZAS_DEL_NEXO.map((pieza) => <li key={pieza}>{pieza}</li>)}
          </ul>
        </div>
      </div>

      <div className="login-marca-pie">
        <span>{MARCA.sistema} · Diseño · Marketing · Multimedia · Programación · Soporte IT</span>
        <RedesPublicas />
      </div>
      <div className="login-marca-pulso" aria-hidden="true" />
    </section>
  );
}
