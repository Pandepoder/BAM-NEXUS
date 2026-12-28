import Link from "next/link";

import { MARCA } from "@/lib/marca";

/**
 * Dirección que no existe. Sin esta pantalla, Next devolvía su 404 en inglés y sin salida.
 */
export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "var(--paper)"
      }}
    >
      <main
        className="w-full max-w-md rounded-3xl border bg-white p-8 text-center"
        style={{ borderColor: "var(--line)", boxShadow: "var(--shadow-soft)" }}
      >
        <img
          src={MARCA.monograma.color}
          alt={MARCA.firma}
          width={72}
          height={72}
          className="mx-auto mb-3 h-[72px] w-[72px] object-contain"
        />
        <p className="text-4xl font-black" style={{ color: "var(--bam-crimson)" }}>
          404
        </p>
        <h1 className="mt-2 text-xl font-black" style={{ color: "var(--ink)" }}>
          Esta página no existe
        </h1>
        <p className="mt-2 text-sm font-medium" style={{ color: "var(--muted)" }}>
          Puede que el enlace esté mal escrito, que sea de una versión anterior o que el
          registro al que apunta ya no esté disponible.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-bold text-white"
          style={{ background: "var(--bam-petrol)" }}
        >
          Ir al inicio
        </Link>
      </main>
    </div>
  );
}
