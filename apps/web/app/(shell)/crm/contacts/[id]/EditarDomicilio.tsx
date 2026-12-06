"use client";

import { useState } from "react";
import { X } from "lucide-react";

/**
 * Corregir el domicilio de un contacto desde su ficha: colonia (opcional) y calle y número. Lo corrige
 * quien ya ve al contacto (misma regla que `POST /api/crm/contacts/[id]/territory`).
 */

export type DomicilioActual = {
  colonia: string | null;
  calle: string | null;
};

export function EditarDomicilio({
  contactId,
  actual,
  onCerrar,
  onGuardado,
  avisar,
  motivo
}: {
  contactId: string;
  actual: DomicilioActual;
  onCerrar: () => void;
  onGuardado: () => Promise<void> | void;
  avisar: (tipo: "success" | "error", mensaje: string) => void;
  /** Traduce el error del servidor a un texto para la persona. */
  motivo: (err: { code?: string; message?: string; error?: string } | null) => string | null;
}) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [colonia, setColonia] = useState(actual.colonia ?? "");
  const [calle, setCalle] = useState(actual.calle ?? "");

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (guardando) return;
    setError(null);
    const cuerpo: Record<string, unknown> = {
      colonyName: colonia.trim(),
      address: calle.trim()
    };
    setGuardando(true);
    try {
      const res = await fetch(`/api/crm/contacts/${contactId}/territory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(motivo(err) || "No se pudo guardar el domicilio.");
        return;
      }
      avisar("success", "Domicilio actualizado.");
      await onGuardado();
      onCerrar();
    } catch {
      setError("Sin conexión: no se guardó nada. Intenta de nuevo cuando tengas señal.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[110] flex items-center justify-center p-3 sm:p-4 animate-in fade-in" onClick={() => !guardando && onCerrar()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar domicilio"
        className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden border border-gray-100 animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center px-5 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/50 shrink-0">
          <h3 className="font-black text-sm text-gray-900">Editar domicilio</h3>
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer transition-colors"
            title="Cerrar ventana"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={guardar} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1">
          {error && (
            <p role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-2xl">{error}</p>
          )}

          <div>
            <label htmlFor="domicilio-colonia" className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Colonia (opcional)</label>
            <input
              id="domicilio-colonia"
              maxLength={200}
              value={colonia}
              onChange={(e) => setColonia(e.target.value)}
              placeholder="Ej. Centro"
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900"
            />
          </div>

          <div>
            <label htmlFor="domicilio-calle" className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Calle y número</label>
            <input
              id="domicilio-calle"
              maxLength={300}
              value={calle}
              onChange={(e) => setCalle(e.target.value)}
              placeholder="Ej. Calle Juárez #145"
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button type="button" onClick={onCerrar} disabled={guardando} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-bold text-gray-600 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer disabled:opacity-50">
              {guardando ? "Guardando..." : "Guardar domicilio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
