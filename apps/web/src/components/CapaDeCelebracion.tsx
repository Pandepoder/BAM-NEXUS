"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

import { EVENTO_CELEBRAR, vibrar, type Celebracion } from "@/lib/celebraciones";

/**
 * La confirmación de que algo se guardó o se envió: un aviso abajo, una vibración corta y un poco de
 * confeti. El confeti es solo CSS (unos cuantos `<span>`), sin librerías, y con «reducir movimiento» no
 * sale: queda el aviso.
 *
 * Las metas del día y las insignias que anunciaba en grande salieron con «Mi día» (Fase 2 del plan de
 * limpieza, diciembre de 2026).
 */

type Aviso = { id: number; titulo: string; frase: string };

const COLORES = ["#D72828", "#F07F12", "#FBBF48", "#EAE2B7", "#0C3148", "#144666"];
const AVISO_MS = 4200;

/** Sin nombres de personas: la pantalla puede verse en público. */
const FRASE_POR_TIPO: Readonly<Record<Celebracion["tipo"], string>> = {
  registro: "Ya quedó en el directorio.",
  cierre: "Quedó cerrada y anotada.",
  otro: "Quedó registrado."
};

function piezasDeConfeti(cantidad: number) {
  return Array.from({ length: cantidad }, (_, i) => ({
    id: i,
    x: `${Math.round(Math.random() * 100)}vw`,
    deriva: `${Math.round((Math.random() - 0.5) * 160)}px`,
    giro: `${Math.round(Math.random() * 720 - 360)}deg`,
    retraso: `${Math.round(Math.random() * 350)}ms`,
    duracion: `${1100 + Math.round(Math.random() * 900)}ms`,
    color: COLORES[i % COLORES.length] ?? "#D72828",
    ancho: 6 + Math.round(Math.random() * 5)
  }));
}

export function CapaDeCelebracion() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [confeti, setConfeti] = useState<ReturnType<typeof piezasDeConfeti>>([]);
  const relojes = useRef<number[]>([]);

  const lanzarConfeti = useCallback((cantidad: number) => {
    setConfeti(piezasDeConfeti(cantidad));
    relojes.current.push(window.setTimeout(() => setConfeti([]), 2600));
  }, []);

  useEffect(() => {
    const alCelebrar = (evento: Event) => {
      const datos = (evento as CustomEvent<Celebracion>).detail;
      if (!datos) return;
      vibrar(30);
      setAviso({ id: Date.now(), titulo: datos.titulo, frase: FRASE_POR_TIPO[datos.tipo] });
      lanzarConfeti(14);
    };
    window.addEventListener(EVENTO_CELEBRAR, alCelebrar);
    return () => window.removeEventListener(EVENTO_CELEBRAR, alCelebrar);
  }, [lanzarConfeti]);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), AVISO_MS);
    return () => window.clearTimeout(t);
  }, [aviso]);

  useEffect(() => () => relojes.current.forEach((t) => window.clearTimeout(t)), []);

  return (
    <>
      {confeti.length > 0 && (
        <div className="confeti-capa" aria-hidden="true">
          {confeti.map((p) => (
            <span
              key={p.id}
              className="confeti-pieza"
              style={{
                left: p.x,
                width: p.ancho,
                background: p.color,
                animationDelay: p.retraso,
                animationDuration: p.duracion,
                ["--deriva" as string]: p.deriva,
                ["--giro" as string]: p.giro
              }}
            />
          ))}
        </div>
      )}

      {aviso && (
        <div key={aviso.id} className="aviso-celebracion" role="status" aria-live="polite">
          <CheckCircle2 size={22} className="aviso-celebracion__icono" aria-hidden="true" />
          <span className="aviso-celebracion__texto">
            <strong>{aviso.titulo}</strong>
            <span>{aviso.frase}</span>
          </span>
          <button type="button" className="aviso-celebracion__cerrar" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
