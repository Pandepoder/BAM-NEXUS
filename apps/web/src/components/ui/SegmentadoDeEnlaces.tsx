import Link from "next/link";

/** El control segmentado cuando elegir cambia la dirección: son enlaces, y «atrás» vuelve a lo anterior. */
export function SegmentadoDeEnlaces({
  etiqueta,
  opciones,
  ancho = false
}: Readonly<{ etiqueta: string; opciones: readonly { href: string; texto: string; actual: boolean }[]; /** Ocupa todo el renglón. */ ancho?: boolean }>) {
  return (
    <nav aria-label={etiqueta} className={ancho ? "nx-segmento nx-segmento--ancho" : "nx-segmento"}>
      {opciones.map((o) => (
        <Link key={o.href} href={o.href} scroll={false} aria-current={o.actual ? "page" : undefined}>
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}
