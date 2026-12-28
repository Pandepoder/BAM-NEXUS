import Link from "next/link";

import { DEPARTAMENTOS_BAM } from "@/lib/categorias-incidencia";

/** Fotografía de cada área (Identity Book BAM, Pexels). La de Soporte IT es provisional: una textura de luz. */
const FOTOS: Record<string, string> = {
  diseno: "/brand/fotos/diseno.webp",
  marketing: "/brand/fotos/marketing.webp",
  multimedia: "/brand/fotos/multimedia.webp",
  programacion: "/brand/fotos/programacion.webp",
  soporte_it: "/brand/fotos/soporte-it.webp"
};

/**
 * Las cinco áreas de BAM como mosaico: una tesela grande y cuatro medianas, cada una con su fotografía
 * bajo azul noche. Cada tesela es un enlace.
 */
export function MosaicoDepartamentos({
  href,
  detalle
}: Readonly<{
  href: (clave: string) => string;
  /** El renglón bajo el nombre; sin él no se escribe nada. */
  detalle?: (clave: string, descripcion: string) => string;
}>) {
  return (
    <ul className="nx-mosaico">
      {DEPARTAMENTOS_BAM.map((d) => {
        const renglon = detalle?.(d.clave, d.descripcion ?? "");
        return (
          <li key={d.clave}>
            <Link href={href(d.clave)} className="nx-tesela nx-tesela--enlace">
              <img src={FOTOS[d.clave]} alt="" loading="lazy" decoding="async" />
              <span className="nx-tesela__nombre">{d.label}</span>
              {renglon ? <span className="nx-tesela__detalle">{renglon}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
