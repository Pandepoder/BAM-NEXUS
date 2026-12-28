"use client";

import { useState } from "react";
import { Check, UserPlus, X } from "lucide-react";

import { aceptarSolicitudAction, rechazarSolicitudAction } from "../actions";
import { avisar } from "@/lib/avisos";

/**
 * Solicitudes de quien llegó por el QR de la brigada.
 *
 * Se muestran arriba y aparte de los integrantes: son las únicas que piden una
 * decisión, y enterradas entre el resto pasaban desapercibidas. Cada tarjeta
 * dice quién la trajo, porque es lo que el líder necesita para decidir.
 */
export type Solicitud = {
  userId: string;
  displayName: string;
  invitadoPor: string | null;
  joinedAt: string | null;
};

export function SolicitudesPendientes({
  teamId,
  solicitudes
}: {
  teamId: string;
  solicitudes: Solicitud[];
}) {
  const [lista, setLista] = useState(solicitudes);
  const [ocupado, setOcupado] = useState<string | null>(null);

  if (lista.length === 0) return null;

  async function decidir(userId: string, accion: "aceptar" | "rechazar") {
    setOcupado(userId);
    try {
      const res =
        accion === "aceptar"
          ? await aceptarSolicitudAction(teamId, userId)
          : await rechazarSolicitudAction(teamId, userId);
      if (res?.error) {
        avisar(res.error);
      } else {
        setLista((prev) => prev.filter((s) => s.userId !== userId));
      }
    } catch {
      avisar("No se pudo guardar. Revisa tu conexión.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <section
      className="rounded-2xl p-5 mb-5"
      style={{ background: "var(--hueco-dorado)", border: "1px solid var(--status-warning-border)" }}
    >
      <div className="flex items-center gap-2 mb-4">
        <UserPlus size={18} style={{ color: "var(--status-warning-text)" }} />
        <h2 className="font-bold" style={{ color: "var(--status-warning-text)" }}>
          {lista.length === 1
            ? "1 persona quiere unirse a este equipo"
            : `${lista.length} personas quieren unirse a este equipo`}
        </h2>
      </div>

      <ul className="flex flex-col gap-2.5">
        {lista.map((s) => (
          <li
            key={s.userId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3"
            style={{ background: "var(--surface-card)", border: "1px solid var(--status-warning-border)" }}
          >
            <div className="min-w-0">
              <p className="font-bold truncate" style={{ color: "var(--text-primary)" }}>
                {s.displayName}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                {s.invitadoPor ? `Invitada por ${s.invitadoPor}` : "Solicitud pendiente histórica de equipo"}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => decidir(s.userId, "aceptar")}
                disabled={ocupado === s.userId}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 text-white disabled:opacity-50 cursor-pointer"
                style={{ background: "#15803d" }}
              >
                <Check size={14} /> Aceptar
              </button>
              <button
                type="button"
                onClick={() => decidir(s.userId, "rechazar")}
                disabled={ocupado === s.userId}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 disabled:opacity-50 cursor-pointer"
                style={{ background: "var(--surface-card)", color: "var(--status-warning-text)", border: "1px solid var(--status-warning-border)" }}
              >
                <X size={14} /> Rechazar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
