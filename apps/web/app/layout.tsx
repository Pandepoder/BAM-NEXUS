import type { Metadata, Viewport } from "next";

import "./tokens.css";
import "./globals.css";
import "./workspace-design.css";
import "./nexus.css";
import "./piezas.css";
import "./botones.css";
import "./scroll.css";
import { InterfaceMotion } from "@/components/InterfaceMotion";
import { tipografiaBam } from "@/lib/tipografia-publica";

export const metadata: Metadata = {
  title: "BAM NEXUS",
  description: "BAM NEXUS · pedidos, equipo y clientes de BAM en un solo lugar"
};

/**
 * `viewportFit: "cover"` habilita `env(safe-area-inset-*)` en iPhone para no
 * tapar la barra inferior ni el botón flotante.
 * `themeColor` tiñe la barra del navegador en Android con Azul noche (#0C3148).
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0C3148"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={tipografiaBam.variable} suppressHydrationWarning>
      <body className={tipografiaBam.className}>
        {/* z0: la malla de color de BAM, en tres capas (nexus.css); el scroll las mueve en scroll.css. */}
        <div className="nx-malla" aria-hidden="true"><span /><span /><span /></div>
        <InterfaceMotion />
        {children}
      </body>
    </html>
  );
}
