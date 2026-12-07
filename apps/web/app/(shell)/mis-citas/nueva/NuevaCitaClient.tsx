"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CalendarPlus, Loader2, Plus, Send, X } from "lucide-react";

import { CLASE_CAMPO, ICONO_MODALIDAD } from "@/components/citas/PiezasDeCita";
import { avisar } from "@/lib/avisos";
import {
  CLAVES_MODALIDAD,
  DURACIONES_CITA,
  etiquetaDuracion,
  isoDeHoraMexico,
  LARGO_MOTIVO_CITA,
  MODALIDADES_CITA,
  motivoSiHorarioInvalido,
  type DuracionCita,
  type ModalidadCita
} from "@/lib/citas";
import { celebrar } from "@/lib/celebraciones";
import { nuevaClave } from "@/lib/cola-de-envios";

const ETIQUETA = "block text-xs font-extrabold uppercase tracking-wider text-bam-petrol mb-1.5";
const CAMPO_CORTO =
  "w-full min-h-[44px] px-3 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm font-semibold text-bam-petrol outline-none";

export function NuevaCitaClient({
  pedidos,
  pedidoInicial,
  tieneTelefono,
  hoy,
  limite
}: {
  pedidos: Array<{ id: string; folio: string | null; titulo: string }>;
  pedidoInicial: string;
  tieneTelefono: boolean;
  hoy: string;
  limite: string;
}) {
  const router = useRouter();
  const [motivo, setMotivo] = useState("");
  const [modalidad, setModalidad] = useState<ModalidadCita>("videollamada");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [conOtra, setConOtra] = useState(false);
  const [fechaOtra, setFechaOtra] = useState("");
  const [horaOtra, setHoraOtra] = useState("");
  const [duracion, setDuracion] = useState<DuracionCita>(30);
  const [pedido, setPedido] = useState(pedidoInicial);
  const [clave] = useState(() => nuevaClave());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError("");
    if (motivo.trim().length < LARGO_MOTIVO_CITA.minimo) {
      setError("Cuéntanos en una o dos frases de qué quieres hablar.");
      return;
    }
    const inicio = isoDeHoraMexico(fecha, hora);
    const motivoInicio = motivoSiHorarioInvalido(inicio);
    if (motivoInicio) {
      setError(motivoInicio);
      return;
    }
    let otra: string | null = null;
    if (conOtra && (fechaOtra || horaOtra)) {
      otra = isoDeHoraMexico(fechaOtra, horaOtra);
      const motivoOtra = motivoSiHorarioInvalido(otra);
      if (motivoOtra) {
        setError(`Otra opción: ${motivoOtra.charAt(0).toLowerCase()}${motivoOtra.slice(1)}`);
        return;
      }
    }

    setEnviando(true);
    try {
      const res = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequestId: clave,
          modality: modalidad,
          reason: motivo.trim(),
          requestedStart: inicio,
          alternativeStart: otra,
          durationMinutes: duracion,
          ticketId: pedido || null
        })
      });
      const datos = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(datos.error || "No se pudo pedir la cita. Intenta de nuevo.");
        return;
      }
      celebrar({ tipo: "otro", titulo: "Cita pedida a BAM" });
      avisar("Pediste tu cita. BAM te confirma el horario en Mis citas.", "exito");
      router.push("/mis-citas");
      router.refresh();
    } catch {
      setError("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="workspace-page max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <Link href="/mis-citas" className="inline-flex items-center gap-1.5 text-sm font-bold text-bam-petrol hover:text-bam-crimson min-h-[44px]">
        <ArrowLeft size={16} aria-hidden="true" /> Volver a Mis citas
      </Link>

      <header className="workspace-hero rounded-3xl p-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-[#FBBF48]/40 text-[#FBBF48] flex items-center justify-center shrink-0">
          <CalendarPlus size={24} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Pedir una cita</h1>
          <p className="text-sm text-[#EAE2B7] mt-0.5">Dinos de qué quieres hablar y cuándo te queda. BAM te confirma el horario.</p>
        </div>
      </header>

      <form onSubmit={(e) => void enviar(e)} className="bg-white rounded-3xl border border-bam-line p-5 sm:p-7 shadow-sm space-y-6">
        {error ? (
          <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-start gap-2.5">
            <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="cita-motivo" className={ETIQUETA}>
            1. ¿De qué quieres hablar? *
          </label>
          <textarea
            id="cita-motivo"
            required
            rows={4}
            minLength={LARGO_MOTIVO_CITA.minimo}
            maxLength={LARGO_MOTIVO_CITA.maximo}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej. Revisar el avance del sitio y acordar los cambios de la página de inicio."
            className={CLASE_CAMPO}
          />
        </div>

        <fieldset className="space-y-2.5">
          <legend className={ETIQUETA}>2. ¿Cómo prefieres? *</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CLAVES_MODALIDAD.map((m) => {
              const Icono = ICONO_MODALIDAD[m];
              const activo = modalidad === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setModalidad(m)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    activo ? "bg-[#FAF5E8] border-bam-petrol ring-1 ring-bam-petrol shadow-sm" : "bg-bam-paper/60 border-bam-line hover:bg-bam-paper"
                  }`}
                >
                  <span className="flex items-center gap-2 font-extrabold text-sm text-bam-petrol">
                    <Icono size={16} aria-hidden="true" /> {MODALIDADES_CITA[m].etiqueta}
                  </span>
                  <span className="block text-xs text-slate-600 mt-1 leading-snug">{MODALIDADES_CITA[m].ayuda}</span>
                </button>
              );
            })}
          </div>
          {modalidad === "llamada" && !tieneTelefono ? (
            <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              Tu perfil no tiene teléfono.{" "}
              <Link href="/perfil" className="font-extrabold underline underline-offset-2">
                Agrégalo en Mi perfil
              </Link>{" "}
              para que BAM pueda llamarte.
            </p>
          ) : null}
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className={ETIQUETA}>3. ¿Cuándo te queda? *</legend>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cita-fecha" className="block text-xs font-bold text-bam-muted mb-1">
                Fecha
              </label>
              <input id="cita-fecha" type="date" required min={hoy} max={limite} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO_CORTO} />
            </div>
            <div>
              <label htmlFor="cita-hora" className="block text-xs font-bold text-bam-muted mb-1">
                Hora
              </label>
              <input id="cita-hora" type="time" required step={900} value={hora} onChange={(e) => setHora(e.target.value)} className={CAMPO_CORTO} />
            </div>
          </div>
          {conOtra ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-bam-muted">Otra opción (si la primera no se puede)</span>
                <button
                  type="button"
                  onClick={() => {
                    setConOtra(false);
                    setFechaOtra("");
                    setHoraOtra("");
                  }}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-bam-petrol hover:bg-bam-paper inline-flex items-center gap-1 cursor-pointer"
                >
                  <X size={14} aria-hidden="true" /> Quitar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  aria-label="Fecha de la otra opción"
                  min={hoy}
                  max={limite}
                  value={fechaOtra}
                  onChange={(e) => setFechaOtra(e.target.value)}
                  className={CAMPO_CORTO}
                />
                <input
                  type="time"
                  aria-label="Hora de la otra opción"
                  step={900}
                  value={horaOtra}
                  onChange={(e) => setHoraOtra(e.target.value)}
                  className={CAMPO_CORTO}
                />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConOtra(true)}
              className="min-h-[44px] px-3 rounded-xl text-sm font-bold text-bam-petrol hover:bg-bam-paper inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} aria-hidden="true" /> Proponer otro horario
            </button>
          )}
          <p className="text-xs text-bam-muted">Hora del centro de México. Con al menos media hora de anticipación.</p>
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className={ETIQUETA}>4. ¿Cuánto tiempo?</legend>
          <div className="grid grid-cols-3 gap-2">
            {DURACIONES_CITA.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={duracion === d}
                onClick={() => setDuracion(d)}
                className={`min-h-[44px] px-3 rounded-xl border text-sm font-extrabold cursor-pointer transition-all ${
                  duracion === d ? "bg-bam-night text-white border-bam-night" : "bg-white text-bam-petrol border-bam-line hover:bg-bam-paper"
                }`}
              >
                {etiquetaDuracion(d)}
              </button>
            ))}
          </div>
        </fieldset>

        {pedidos.length > 0 ? (
          <div>
            <label htmlFor="cita-pedido" className={ETIQUETA}>
              5. ¿Es sobre algún pedido? (opcional)
            </label>
            <select id="cita-pedido" value={pedido} onChange={(e) => setPedido(e.target.value)} className={CAMPO_CORTO}>
              <option value="">No, es otra cosa</option>
              {pedidos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.folio ? `${p.folio} · ` : ""}
                  {p.titulo}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="pt-4 border-t border-bam-line flex flex-col sm:flex-row justify-end gap-3">
          <Link
            href="/mis-citas"
            className="min-h-[48px] px-5 rounded-xl border border-bam-line text-sm font-bold text-slate-700 hover:bg-bam-paper inline-flex items-center justify-center"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={enviando}
            className="min-h-[48px] px-6 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-60 cursor-pointer"
          >
            {enviando ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
            {enviando ? "Enviando…" : "Pedir la cita"}
          </button>
        </div>
      </form>
    </div>
  );
}
