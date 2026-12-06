"use client";

import { useEffect, useRef, useState } from "react";
import { HelpCircle, X } from "lucide-react";

/**
 * «¿Qué es esto?» (L13): un «?» junto a una palabra que confunde a quien nunca usó un CRM. Al tocarlo,
 * la explicación sale abajo, a lo ancho de la pantalla: un globo junto a la palabra se salía del teléfono, y
 * un `title=` no se ve con el dedo.
 *
 * Los textos viven aquí, en un solo glosario: si dos pantallas explican lo mismo, dicen lo mismo.
 */
export const GLOSARIO = {
  militancia: {
    titulo: "Militancia PAN (dato histórico)",
    texto:
      "Campo histórico conservado del directorio previo para no perder registros existentes en base de datos."
  },
  seguimiento: {
    titulo: "Con seguimiento",
    texto:
      "Quedó un siguiente paso (reunión, entrega, revisión o seguimiento con cliente) con fecha y responsable. Aparece en la agenda de quien lo tiene asignado."
  },
  medallas: {
    titulo: "Medallas de la semana",
    texto:
      "Cada integrante se mide contra su propia meta diaria, no contra los demás. Oro: 3 días o más de esta semana con la meta cumplida; plata: 2; bronce: 1."
  }
} as const;

export type TerminoDelGlosario = keyof typeof GLOSARIO;

export function QueEsEsto({ termino, className = "" }: Readonly<{ termino: TerminoDelGlosario; className?: string }>) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const { titulo, texto } = GLOSARIO[termino];

  useEffect(() => {
    if (!abierto) return;
    const alTocarFuera = (e: MouseEvent | TouchEvent) => {
      const objetivo = e.target as Node;
      if (!caja.current?.contains(objetivo) && !boton.current?.contains(objetivo)) setAbierto(false);
    };
    const alTeclear = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", alTocarFuera);
    document.addEventListener("touchstart", alTocarFuera);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("mousedown", alTocarFuera);
      document.removeEventListener("touchstart", alTocarFuera);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  return (
    <>
      <button
        ref={boton}
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAbierto((v) => !v); }}
        aria-label={`¿Qué es «${titulo}»?`}
        aria-expanded={abierto}
        className={`que-es-esto-boton ${className}`}
      >
        <HelpCircle size={16} aria-hidden="true" />
      </button>
      {abierto && (
        <div ref={caja} role="note" aria-live="polite" className="que-es-esto-caja">
          <div className="flex items-start gap-3">
            <HelpCircle size={20} className="shrink-0 mt-0.5 text-[#FBBF48]" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <strong className="block text-[15px] font-black text-white">{titulo}</strong>
              <p className="text-sm font-medium text-[#FAF8F2] leading-relaxed mt-0.5">{texto}</p>
            </div>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar explicación" className="shrink-0 -mr-2 -mt-2 w-11 h-11 grid place-items-center rounded-xl text-[#EAE2B7] hover:bg-white/10 cursor-pointer">
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
