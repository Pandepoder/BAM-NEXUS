"use client";

import { useEffect, useState } from "react";
import { Loader2, MapPin } from "lucide-react";

import { HojaInferior } from "@/components/HojaInferior";
import { PredictiveCombobox } from "@/components/PredictiveCombobox";
import { avisar } from "@/lib/avisos";
import type { FilaDeIncidencia } from "@/lib/incidencias-consulta";

import { StatusSelector } from "./StatusSelector";

type Opcion = { id: string; nombre: string };

async function guardarCambio(id: string, cuerpo: Record<string, unknown>): Promise<boolean> {
  try {
    const res = await fetch(`/api/incidencias/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo)
    });
    const datos = await res.json().catch(() => ({}));
    if (!res.ok) {
      avisar(datos.error || "No se pudo guardar. Vuelve a intentarlo.");
      return false;
    }
    return true;
  } catch {
    avisar("Sin conexión: no se guardó. Revisa tu señal y vuelve a intentarlo.");
    return false;
  }
}

/**
 * «Asignar»: a qué equipo y a qué persona. Las listas son las del alcance de quien asigna, y el servidor lo
 * vuelve a comprobar (`motivoAsignacionFueraDeAlcance`).
 */
export function HojaAsignar({
  fila,
  personas,
  equipos,
  onCerrar,
  onGuardado
}: {
  fila: FilaDeIncidencia | null;
  personas: Opcion[];
  equipos: Opcion[];
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [equipo, setEquipo] = useState("");
  const [persona, setPersona] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setEquipo(fila?.asignadaAEquipoId ?? "");
    setPersona(fila?.asignadaAId ?? "");
  }, [fila]);

  async function guardar() {
    if (!fila) return;
    setGuardando(true);
    const ok = await guardarCambio(fila.id, { assignedTeamId: equipo || null, assignedToUserId: persona || null });
    setGuardando(false);
    if (ok) {
      avisar(equipo || persona ? "Pedido asignado." : "Quedó sin asignar.", "exito");
      onGuardado();
    }
  }

  return (
    <HojaInferior
      abierta={Boolean(fila)}
      titulo="Asignar pedido"
      subtitulo={fila?.titulo}
      onCerrar={onCerrar}
      ocupado={guardando}
      pie={
        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="w-full min-h-[52px] rounded-2xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {guardando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />} {guardando ? "Guardando…" : "Guardar"}
        </button>
      }
    >
      <PredictiveCombobox
        label="Equipo"
        allowCustom={false}
        placeholder="Busca el equipo o departamento…"
        value={equipo}
        onChange={setEquipo}
        options={equipos.map((e) => ({ value: e.id, label: e.nombre, badge: "Equipo" }))}
        helperText="El equipo responde por el pedido aunque cambie quien lo atiende."
      />
      <PredictiveCombobox
        label="Persona que lo atiende"
        allowCustom={false}
        placeholder="Busca por nombre…"
        value={persona}
        onChange={setPersona}
        options={personas.map((p) => ({ value: p.id, label: p.nombre, badge: "Persona" }))}
      />
      {(equipo || persona) && (
        <button
          type="button"
          onClick={() => {
            setEquipo("");
            setPersona("");
          }}
          className="min-h-[40px] text-sm font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
        >
          Quitar la asignación
        </button>
      )}
    </HojaInferior>
  );
}

/**
 * «Más»: la sección registrada (solo lectura) y el estado detallado.
 */
export function HojaMas({ fila, onCerrar, onGuardado }: { fila: FilaDeIncidencia | null; onCerrar: () => void; onGuardado: () => void }) {
  return (
    <HojaInferior abierta={Boolean(fila)} titulo="Sección y estado" subtitulo={fila?.titulo} onCerrar={onCerrar}>
      <section className="space-y-2">
        <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-1.5">
          <MapPin size={15} className="text-gray-500" aria-hidden="true" /> Sección{fila?.seccion ? ` ${fila.seccion}` : " sin registrar"}
        </h3>
      </section>
      {fila && (
        <section className="space-y-2 pt-3 border-t border-gray-100">
          <h3 className="text-sm font-extrabold text-gray-900">Estado</h3>
          <p className="text-xs text-gray-600">Para cualquier cambio que no sea el siguiente paso: reabrir, archivar, rechazar.</p>
          <StatusSelector key={fila.estado} reportId={fila.id} currentStatus={fila.estado} modo="desplegable" onCambio={onGuardado} />
        </section>
      )}
    </HojaInferior>
  );
}
