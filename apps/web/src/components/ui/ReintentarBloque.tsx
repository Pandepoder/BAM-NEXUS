"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

import { ErrorDeBloque } from "@/components/ui/EstadosDeBloque";
import { rescatarFoco } from "@/lib/foco";

/** El aviso de un bloque que no se pudo leer. Reintentar vuelve a pedir la pantalla sin recargarla. */
export function ReintentarBloque({ mensaje }: Readonly<{ mensaje: string }>) {
  const router = useRouter();
  const [reintentando, empezar] = useTransition();
  const pulsado = useRef(false);
  // Si la lectura salió bien, este aviso se va con todo y el botón que tenía el foco.
  useEffect(() => () => { if (pulsado.current) rescatarFoco(); }, []);
  return (
    <ErrorDeBloque
      mensaje={mensaje}
      reintentando={reintentando}
      onReintentar={() => {
        pulsado.current = true;
        empezar(() => router.refresh());
      }}
    />
  );
}
