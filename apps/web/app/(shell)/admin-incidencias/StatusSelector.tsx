"use client";

import { useState, useTransition } from "react";

import { ESTADOS_INCIDENCIA, ESTADO_DESCONOCIDO } from "@/lib/estados-incidencia";
import { updateReportStatusAction } from "./actions";
import { avisar } from "@/lib/avisos";

/**
 * Estado de una incidencia, con la acción que toca en cada momento.
 *
 * Antes era solo un desplegable con cuatro estados en inglés interno. Quien
 * gestionaba tenía que saber de memoria qué significaba cada uno y no había
 * forma de aceptar ni rechazar un reporte recién levantado. Ahora el botón dice
 * lo que va a pasar: una incidencia pendiente se acepta o se rechaza, una
 * aceptada se empieza, y una empezada se resuelve. El desplegable sigue ahí para
 * cualquier otro cambio.
 */
const SIGUIENTE: Record<string, { estado: string; texto: string; tono: string }> = {
  pendiente:           { estado: "active",      texto: "Aceptar",           tono: "#1C6B4D" },
  active:              { estado: "in_progress", texto: "Empezar",           tono: "var(--action-secondary)" },
  in_progress:         { estado: "en_revision", texto: "Enviar a revisión", tono: "#9F4C04" },
  cambios_solicitados: { estado: "in_progress", texto: "Retomar",           tono: "var(--action-secondary)" },
  en_revision:         { estado: "resolved",    texto: "Cerrar entregado",  tono: "#1C6B4D" }
};

/**
 * `modo`: en la tarjeta de Incidencias van solo las acciones (el siguiente paso y «Rechazar»); el desplegable
 * con todos los estados va en «Más». `onCambio`: la lista vuelve a leerse después de un cambio.
 *
 * Un pedido «por aceptar» lo aceptan administración o un PM (`puedeAceptar`, Fase 4 del plan de limpieza): a
 * quien no puede aceptarlo no se le ofrece «Aceptar», y si lo abrió él (`esSuyo`) solo puede retirarlo.
 */
export function StatusSelector({
  reportId,
  currentStatus,
  modo = "todo",
  onCambio,
  puedeAceptar = true,
  esSuyo = false
}: {
  reportId: string;
  currentStatus: string;
  modo?: "todo" | "acciones" | "desplegable";
  onCambio?: (nuevo: string) => void;
  puedeAceptar?: boolean;
  esSuyo?: boolean;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [pendienteDeGuardar, startTransition] = useTransition();
  const [guardando, setGuardando] = useState(false);

  const info = ESTADOS_INCIDENCIA[status] ?? ESTADO_DESCONOCIDO;
  const esperaAceptacion = status === "pendiente" && !puedeAceptar;
  const siguiente = esperaAceptacion ? undefined : SIGUIENTE[status];
  const puedeRechazar = status === "pendiente" && (puedeAceptar || esSuyo);
  const opciones = Object.entries(ESTADOS_INCIDENCIA).filter(
    ([clave]) => clave !== "cancelada" && (!esperaAceptacion || clave === "pendiente" || (esSuyo && clave === "rechazada"))
  );
  const ocupado = guardando || pendienteDeGuardar;

  const cambiar = async (nuevo: string) => {
    const anterior = status;
    setStatus(nuevo);
    setGuardando(true);
    try {
      const res = await updateReportStatusAction(reportId, nuevo);
      if (res && res.error) {
        avisar(res.error);
        setStatus(anterior);
      } else {
        startTransition(() => {});
        onCambio?.(nuevo);
      }
    } catch {
      avisar("No se pudo guardar el cambio. Revisa tu conexión.");
      setStatus(anterior);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="flex items-center justify-end gap-2 flex-wrap">
      {modo !== "desplegable" && siguiente ? (
        <button
          type="button"
          onClick={() => cambiar(siguiente.estado)}
          disabled={ocupado}
          title={ESTADOS_INCIDENCIA[siguiente.estado]?.ayuda}
          className="min-h-[44px] text-sm font-bold rounded-xl px-4 text-white disabled:opacity-50 cursor-pointer"
          style={{ background: siguiente.tono, transition: "transform .2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity .2s ease" }}
        >
          {siguiente.texto}
        </button>
      ) : null}

      {modo !== "desplegable" && puedeRechazar ? (
        <button
          type="button"
          onClick={() => cambiar("rechazada")}
          disabled={ocupado}
          title={esperaAceptacion ? "Lo retiras mientras espera. Se guarda en el historial." : "Revisada y descartada. Se guarda en el historial."}
          className="min-h-[44px] text-sm font-bold rounded-xl px-4 disabled:opacity-50 cursor-pointer"
          style={{ background: "var(--status-warning-surface)", color: "var(--status-warning-text)", border: "1px solid var(--status-warning-border)" }}
        >
          {esperaAceptacion ? "Retirar" : "Rechazar"}
        </button>
      ) : null}

      {modo !== "desplegable" && esperaAceptacion && !esSuyo ? (
        <p className="text-xs font-semibold text-slate-600">Espera a que administración o un PM lo acepte.</p>
      ) : null}

      {modo !== "acciones" && (
      <select
        value={status}
        onChange={(e) => cambiar(e.target.value)}
        disabled={ocupado}
        aria-label="Estado del pedido"
        className="min-h-[44px] text-sm font-bold rounded-xl px-3 cursor-pointer disabled:opacity-50"
        style={{ background: info.bg, color: info.color, border: `1px solid ${info.border}` }}
      >
        {opciones.map(([clave, e]) => (
          <option key={clave} value={clave}>
            {e.label}
          </option>
        ))}
      </select>
      )}
    </div>
  );
}
