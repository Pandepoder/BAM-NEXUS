"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, CalendarPlus, CircleCheck, CircleX, Clock, ExternalLink, Link2, Loader2, MapPin, Phone, Video } from "lucide-react";

import { HojaInferior } from "@/components/HojaInferior";
import {
  archivoIcs,
  enlaceDeReunion,
  ESTADOS_CITA,
  etiquetaDuracion,
  fechaHoraDeCita,
  LARGO_MOTIVO_CANCELACION,
  MODALIDADES_CITA,
  partesEnMexico,
  type EstadoCita,
  type ModalidadCita
} from "@/lib/citas";
import type { CitaVista } from "@/lib/citas-servicio";

/**
 * Lo que comparten «Mis citas» (cliente) y «Citas con clientes» (BAM): las pastillas, el horario, el archivo
 * para el calendario, la hoja para cancelar y la llamada a `PATCH /api/citas/[id]`.
 */

export const ICONO_MODALIDAD = { videollamada: Video, presencial: MapPin, llamada: Phone } as const;

const ICONO_ESTADO_CITA = { solicitada: Clock, confirmada: CircleCheck, cancelada: Ban, rechazada: CircleX } as const;

export function ChipEstadoCita({ estado }: { estado: EstadoCita }) {
  const info = ESTADOS_CITA[estado];
  const IconoDeEstado = ICONO_ESTADO_CITA[estado];
  return (
    <span className="nx-chip" style={{ background: info.bg, color: info.color }}>
      <IconoDeEstado size={12} strokeWidth={2.4} aria-hidden="true" />
      {info.etiqueta}
    </span>
  );
}

export function ChipModalidad({ modalidad, duracion }: { modalidad: ModalidadCita; duracion: number }) {
  const Icono = ICONO_MODALIDAD[modalidad];
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-bam-paper border border-bam-line text-xs font-bold text-bam-petrol">
      <Icono size={13} aria-hidden="true" />
      {MODALIDADES_CITA[modalidad].etiqueta} · {etiquetaDuracion(duracion)}
    </span>
  );
}

/** Ya no está por delante: cancelada, rechazada o confirmada que ya terminó (mientras dura, sigue «próxima»). */
export function yaQuedoAtras(cita: CitaVista, ahora: number): boolean {
  if (cita.estado === "cancelada" || cita.estado === "rechazada") return true;
  if (cita.estado === "confirmada" && cita.programada) return new Date(cita.programada).getTime() + cita.duracion * 60_000 < ahora;
  return false;
}

/** El horario: el confirmado o, mientras no lo hay, el que pidió el cliente (y su otra opción). */
export function HorarioDeCita({ cita, quien }: { cita: CitaVista; quien: "cliente" | "bam" }) {
  if (cita.programada) {
    return <p className={`text-base font-bold text-bam-night ${cita.estado === "cancelada" ? "line-through decoration-2" : ""}`}>{fechaHoraDeCita(cita.programada)}</p>;
  }
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-bold text-bam-muted">{quien === "cliente" ? "Pediste" : "Pidió"}</p>
      <p className="text-base font-bold text-bam-night">{fechaHoraDeCita(cita.solicitada)}</p>
      {cita.alternativa ? <p className="text-sm font-semibold text-bam-petrol">u otra opción: {fechaHoraDeCita(cita.alternativa)}</p> : null}
    </div>
  );
}

/** Dónde: el botón para entrar a la videollamada, el lugar o la indicación de la llamada. */
export function LugarDeCita({ cita, quien }: { cita: CitaVista; quien: "cliente" | "bam" }) {
  if (cita.estado !== "confirmada") return null;
  const enlace = cita.modalidad === "videollamada" ? enlaceDeReunion(cita.lugar) : null;
  if (enlace) {
    return (
      <a
        href={enlace}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[44px] px-4 rounded-xl bg-bam-night hover:bg-bam-petrol text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        <Video size={16} aria-hidden="true" /> {quien === "cliente" ? "Entrar a la videollamada" : "Abrir la videollamada"}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    );
  }
  if (cita.modalidad === "llamada") {
    return (
      <p className="text-sm text-bam-petrol flex items-start gap-2">
        <Phone size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {quien === "cliente" ? "BAM te llama a la hora de la cita." : "Llámale a la hora de la cita."}
          {cita.lugar ? <span className="block font-semibold">{cita.lugar}</span> : null}
        </span>
      </p>
    );
  }
  return cita.lugar ? (
    <p className="text-sm text-bam-petrol flex items-start gap-2">
      <MapPin size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
      <span className="font-semibold whitespace-pre-line">{cita.lugar}</span>
    </p>
  ) : null;
}

export function EnlaceAlPedido({ pedido }: { pedido: CitaVista["pedido"] }) {
  if (!pedido) return null;
  return (
    <Link href={`/tickets/${pedido.id}`} className="flex items-center gap-1.5 max-w-full min-h-[44px] text-sm text-bam-petrol hover:text-bam-crimsonDark">
      <Link2 size={15} className="shrink-0" aria-hidden="true" />
      <span className="shrink-0 whitespace-nowrap font-bold underline underline-offset-2">Sobre {pedido.folio ?? "el pedido"}</span>
      <span className="min-w-0 truncate font-semibold">· {pedido.titulo}</span>
    </Link>
  );
}

/** «Agregar a mi calendario»: un .ics que se arma aquí mismo, sin pasar por ningún servicio. */
export function BotonCalendario({ cita, titulo }: { cita: CitaVista; titulo: string }) {
  if (cita.estado !== "confirmada" || !cita.programada) return null;
  const programada = cita.programada;
  const descargar = () => {
    const lineas = [cita.motivo];
    if (cita.pedido) lineas.push(`Pedido: ${[cita.pedido.folio, cita.pedido.titulo].filter(Boolean).join(" · ")}`);
    if (cita.atiende) lineas.push(`Atiende: ${cita.atiende.nombre}`);
    if (cita.nota) lineas.push(`Nota de BAM: ${cita.nota}`);
    const ics = archivoIcs({
      id: cita.id,
      inicio: programada,
      duracionMinutos: cita.duracion,
      titulo,
      descripcion: lineas.join("\n"),
      lugar: cita.lugar ?? (cita.modalidad === "llamada" ? "Llamada telefónica" : null)
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cita-bam-${partesEnMexico(programada).fecha}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };
  return (
    <button
      type="button"
      onClick={descargar}
      className="min-h-[44px] px-4 rounded-xl border border-bam-line bg-white hover:bg-bam-paper text-sm font-bold text-bam-petrol inline-flex items-center justify-center gap-2 cursor-pointer"
    >
      <CalendarPlus size={16} aria-hidden="true" /> Agregar a mi calendario
    </button>
  );
}

/** `PATCH /api/citas/[id]`: `null` si salió bien; si no, el mensaje para la pantalla. */
export async function decidirCita(id: string, cuerpo: Record<string, unknown>): Promise<string | null> {
  try {
    const r = await fetch(`/api/citas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo)
    });
    if (r.ok) return null;
    const datos = (await r.json().catch(() => ({}))) as { error?: string };
    return datos.error || "No se pudo guardar. Intenta de nuevo.";
  } catch {
    return "Sin conexión con el servidor. Revisa tu red e intenta de nuevo.";
  }
}

const CLASE_CAMPO =
  "w-full px-4 py-3 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm text-bam-petrol outline-none";

/**
 * Cancelar (cliente o BAM) o decir que no se puede (BAM, por confirmar): un motivo y un botón. Para BAM el
 * motivo es obligatorio: el cliente lo lee para pedir otra fecha.
 */
export function HojaConMotivo({
  cita,
  accion,
  motivoObligatorio,
  titulo,
  ayuda,
  boton,
  onCerrar,
  onHecho
}: {
  cita: CitaVista;
  accion: "cancelar" | "rechazar";
  motivoObligatorio: boolean;
  titulo: string;
  ayuda: string;
  boton: string;
  onCerrar: () => void;
  onHecho: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function enviar() {
    if (ocupado) return;
    if (motivoObligatorio && motivo.trim().length < 3) {
      setError("Escribe el motivo: el cliente lo verá.");
      return;
    }
    setOcupado(true);
    setError("");
    const fallo = await decidirCita(cita.id, { accion, motivo: motivo.trim() });
    setOcupado(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    onHecho();
  }

  return (
    <HojaInferior
      abierta
      titulo={titulo}
      subtitulo={fechaHoraDeCita(cita.programada ?? cita.solicitada)}
      onCerrar={onCerrar}
      ocupado={ocupado}
      pie={
        <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
          <button
            type="button"
            onClick={onCerrar}
            disabled={ocupado}
            className="min-h-[44px] px-5 rounded-xl border border-bam-line text-sm font-bold text-slate-700 hover:bg-bam-paper cursor-pointer disabled:opacity-60"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={() => void enviar()}
            disabled={ocupado}
            className="min-h-[44px] px-5 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {ocupado ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
            {boton}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {error ? (
          <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
            {error}
          </p>
        ) : null}
        <label htmlFor={`motivo-${cita.id}`} className="block text-sm font-bold text-bam-petrol">
          {motivoObligatorio ? "¿Por qué?" : "¿Por qué? (opcional)"}
        </label>
        <textarea
          id={`motivo-${cita.id}`}
          rows={3}
          maxLength={LARGO_MOTIVO_CANCELACION}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className={CLASE_CAMPO}
        />
        <p className="text-xs text-bam-muted">{ayuda}</p>
      </div>
    </HojaInferior>
  );
}

export { CLASE_CAMPO };
