import type { Metadata, Viewport } from "next";

import "./globals.css";
import "./workspace-design.css";
import "./nexus.css";
import { InterfaceMotion } from "@/components/InterfaceMotion";
import { tipografiaBam, tipografiaInterfaz } from "@/lib/tipografia-publica";

export const metadata: Metadata = {
  title: "BAM NEXUS",
  description: "BAM NEXUS · pedidos, equipo y clientes de BAM en un solo lugar"
};

/**
 * `viewportFit: "cover"` habilita `env(safe-area-inset-*)` en iPhone para no
 * tapar la barra inferior ni el botón flotante.
 * `themeColor` tiñe la barra del navegador en Android con Noche BAM (#071F2E).
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#071F2E"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${tipografiaBam.variable} ${tipografiaInterfaz.variable}`} suppressHydrationWarning>
      <body className={tipografiaInterfaz.className}><InterfaceMotion />{children}</body>
    </html>
  );
}
