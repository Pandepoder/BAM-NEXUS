"use client";

import type { MouseEvent } from "react";
import { Moon, Sun } from "lucide-react";

/** Interruptor de modo oscuro: lo último del menú lateral y del cajón del teléfono. */
export function InterruptorDeTema({ oscuro, alCambiar }: Readonly<{ oscuro: boolean; alCambiar: (e: MouseEvent) => void }>) {
  return (
    <button type="button" role="switch" aria-checked={oscuro} aria-label="Modo oscuro" title="Modo oscuro" className="nav-button nav-tema" onClick={alCambiar}>
      <span className="nav-icono">{oscuro ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}</span>
      <span className="nav-texto nav-tema__texto">
        Modo oscuro
        <span className="nav-tema__via" aria-hidden="true"><span className="nav-tema__perilla" /></span>
      </span>
    </button>
  );
}
