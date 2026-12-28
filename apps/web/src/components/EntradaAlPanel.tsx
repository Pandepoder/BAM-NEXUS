"use client";

import { useEffect, useState } from "react";

import { EscenaDeEntrada } from "@/components/EscenaDeEntrada";
import { COOKIE_ENTRADA, PASO_DEL_FUEGO, faltaParaAbrir } from "@/lib/entrada";
import type { Entrada } from "@/lib/entrada";

/** Si algún archivo del panel no termina de cargar, se abre de todas formas. */
const TOPE_DE_CARGA = 6000;

/**
 * La segunda mitad de la entrada. El servidor la pinta ya puesta sobre el panel; aquí se espera a que la página
 * esté lista y a que la firma se haya visto, y entonces el fuego la descubre.
 */
export function EntradaAlPanel({ entrada }: Readonly<{ entrada: Entrada }>) {
  // Se queda con la primera: si el panel se refresca a media escena, no vuelve a empezar.
  const [{ tipo, inicio }] = useState(entrada);
  const [fase, setFase] = useState<"sigue" | "abre" | "fin">("sigue");

  useEffect(() => {
    document.cookie = `${COOKIE_ENTRADA}=; path=/; max-age=0; samesite=lax`;
    let reloj: number | undefined;
    const abrir = () => {
      window.clearTimeout(reloj);
      window.removeEventListener("load", abrir);
      reloj = window.setTimeout(() => {
        setFase("abre");
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        reloj = window.setTimeout(() => setFase("fin"), quieto ? 220 : PASO_DEL_FUEGO[tipo] + 60);
      }, faltaParaAbrir({ tipo, inicio }, Date.now()));
    };
    if (document.readyState === "complete") abrir();
    else {
      window.addEventListener("load", abrir);
      reloj = window.setTimeout(abrir, TOPE_DE_CARGA);
    }
    return () => {
      window.clearTimeout(reloj);
      window.removeEventListener("load", abrir);
    };
  }, [tipo, inicio]);

  return fase === "fin" ? null : <EscenaDeEntrada fase={fase} tipo={tipo} />;
}
