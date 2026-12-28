import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Catalogo } from "./Catalogo";

export const metadata: Metadata = { title: "Componentes · BAM NEXUS", robots: { index: false, follow: false } };

// La variable se lee al pedir la página, no al compilar.
export const dynamic = "force-dynamic";

/**
 * Cada pieza del panel con todos sus estados, para revisarla. Solo datos de ejemplo escritos aquí:
 * no lee la base. Apagado salvo que se ponga `CATALOGO_DE_COMPONENTES=1`, y pide sesión como
 * cualquier ruta que no es pública.
 */
export default function CatalogoDeComponentes() {
  if (process.env.CATALOGO_DE_COMPONENTES !== "1") notFound();
  return <Catalogo ahora={new Date().toISOString()} />;
}
