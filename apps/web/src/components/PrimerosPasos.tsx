"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getHomePathForRole } from "@tonala/ui";
import { ChevronDown, X } from "lucide-react";

import { cerrarPrimerosPasos, primerosPasosCerrados } from "@/lib/celebraciones";
import { PIE_PARA_REPORTAR, pasosDe } from "@/lib/primeros-pasos";

/**
 * «Primeros pasos»: lo básico de cada rol, en su pantalla de inicio, hasta que la persona lo cierra (L1).
 * Antes nadie explicaba nada después de iniciar sesión: la bienvenida solo existía en las páginas públicas.
 *
 * Solo enseña a dónde ir; cada pantalla sigue decidiendo quién entra. Los pasos viven en
 * `lib/primeros-pasos.ts`, donde se prueba que cada rol solo lea de pantallas que puede abrir.
 */

export function PrimerosPasos({ usuarioId, rol }: Readonly<{ usuarioId: string; rol: string }>) {
  const ruta = usePathname();
  // Hasta montar no se sabe si ya la cerró (vive en el teléfono): así el servidor y el navegador pintan lo mismo.
  const [visible, setVisible] = useState(false);
  const [abierta, setAbierta] = useState(false);

  const enInicio = ruta === getHomePathForRole(rol);
  useEffect(() => {
    setVisible(enInicio && !primerosPasosCerrados(usuarioId));
  }, [enInicio, usuarioId]);

  const pasos = pasosDe(rol);
  if (!visible || !pasos) return null;

  const cerrar = () => {
    cerrarPrimerosPasos(usuarioId);
    setVisible(false);
  };

  return (
    <section className="nx-primeros-pasos rounded-2xl border border-bam-line bg-white px-4 py-2" aria-label="Primeros pasos">
      <div className="flex flex-wrap items-center gap-x-3">
        <h2 className="flex-1 min-w-0 text-sm font-bold text-bam-night">Primeros pasos</h2>
        <button
          type="button"
          onClick={() => setAbierta((previo) => !previo)}
          aria-expanded={abierta}
          className="min-h-[44px] inline-flex items-center gap-1 text-sm font-bold text-bam-crimsonDark cursor-pointer"
        >
          {abierta ? "Ocultar guía" : "Ver guía"}
          <ChevronDown size={16} aria-hidden="true" className={abierta ? "rotate-180" : ""} />
        </button>
        <button type="button" onClick={cerrar} aria-label="Cerrar primeros pasos" className="shrink-0 w-11 h-11 -mr-2 grid place-items-center rounded-lg text-slate-500 cursor-pointer">
          <X size={18} />
        </button>
      </div>
      {abierta && (
        <div className="pb-2">
      <ol className="mt-3 space-y-2">
        {pasos.map((paso, i) => (
          <li key={i} className="flex items-start gap-3 rounded-2xl bg-bam-paper border border-bam-line px-3 py-2.5">
            <span className="shrink-0 w-7 h-7 rounded-full bg-[#FDE6CF] text-[#8A4300] text-sm font-bold grid place-items-center" aria-hidden="true">{i + 1}</span>
            <span className="text-sm font-semibold text-slate-800 leading-snug">
              {paso.texto}
              {paso.enlace && (
                <>
                  {" "}
                  <a href={paso.enlace.href} className="font-bold text-bam-crimsonDark underline underline-offset-2 whitespace-nowrap">{paso.enlace.etiqueta}</a>
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm font-semibold text-slate-700 leading-snug">
        {PIE_PARA_REPORTAR.texto}{" "}
        {PIE_PARA_REPORTAR.enlace && (
          <a href={PIE_PARA_REPORTAR.enlace.href} className="font-bold text-bam-crimsonDark underline underline-offset-2 whitespace-nowrap">
            {PIE_PARA_REPORTAR.enlace.etiqueta}
          </a>
        )}
      </p>
          <button type="button" onClick={cerrar} className="mt-3 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white font-bold text-sm cursor-pointer">
        ¡Entendido!
          </button>
        </div>
      )}
    </section>
  );
}
