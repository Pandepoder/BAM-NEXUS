"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarClock, Loader2, Mail, Phone } from "lucide-react";

import {
  BotonCalendario,
  ChipEstadoCita,
  ChipModalidad,
  CLASE_CAMPO,
  decidirCita,
  EnlaceAlPedido,
  HojaConMotivo,
  HorarioDeCita,
  LugarDeCita,
  yaQuedoAtras
} from "@/components/citas/PiezasDeCita";
import { HojaInferior } from "@/components/HojaInferior";
import { avisar } from "@/lib/avisos";
import {
  DURACIONES_CITA,
  esDuracionCita,
  etiquetaDuracion,
  fechaHoraDeCita,
  isoDeHoraMexico,
  LARGO_LUGAR_CITA,
  LARGO_NOTA_CITA,
  motivoSiHorarioInvalido,
  partesEnMexico,
  type DuracionCita
} from "@/lib/citas";
import type { CitaVista } from "@/lib/citas-servicio";

type Vista = "por-confirmar" | "proximas" | "anteriores";
type Responsable = { id: string; nombre: string };

const CAMPO_CORTO =
  "w-full min-h-[44px] px-3 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm font-semibold text-bam-petrol outline-none";
const BOTON_SECUNDARIO =
  "min-h-[44px] px-4 rounded-xl border border-bam-line bg-white hover:bg-bam-paper text-sm font-bold text-bam-petrol inline-flex items-center justify-center gap-2 cursor-pointer";

/** Confirmar una cita por confirmar, o cambiarle el horario, el responsable o el enlace a una confirmada. */
function HojaConfirmar({
  cita,
  responsables,
  usuarioId,
  hoy,
  onCerrar,
  onHecho
}: {
  cita: CitaVista;
  responsables: Responsable[];
  usuarioId: string;
  hoy: string;
  onCerrar: () => void;
  onHecho: (cambio: boolean) => void;
}) {
  const cambio = cita.estado === "confirmada";
  const inicial = partesEnMexico(cita.programada ?? cita.solicitada);
  const responsableInicial =
    [cita.atiende?.id, usuarioId].find((id) => id && responsables.some((r) => r.id === id)) ?? responsables[0]?.id ?? "";
  const [fecha, setFecha] = useState(inicial.fecha);
  const [hora, setHora] = useState(inicial.hora);
  const [duracion, setDuracion] = useState<DuracionCita>(esDuracionCita(cita.duracion) ? cita.duracion : 30);
  const [responsable, setResponsable] = useState(responsableInicial);
  const [lugar, setLugar] = useState(cita.lugar ?? "");
  const [nota, setNota] = useState(cita.nota ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const usar = (iso: string) => {
    const p = partesEnMexico(iso);
    setFecha(p.fecha);
    setHora(p.hora);
  };

  async function enviar() {
    if (ocupado) return;
    const inicio = isoDeHoraMexico(fecha, hora);
    const motivo = motivoSiHorarioInvalido(inicio);
    if (motivo) {
      setError(motivo);
      return;
    }
    setOcupado(true);
    setError("");
    const fallo = await decidirCita(cita.id, {
      accion: "confirmar",
      scheduledStart: inicio,
      durationMinutes: duracion,
      attendedByUserId: responsable,
      meetingPlace: lugar.trim(),
      bamNote: nota.trim()
    });
    setOcupado(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    onHecho(cambio);
  }

  const campoLugar =
    cita.modalidad === "videollamada"
      ? { etiqueta: "Enlace de la videollamada *", ayuda: "Crea la reunión en Meet, Zoom o Teams y pega aquí el enlace (https://…).", tipo: "url", ejemplo: "https://meet.google.com/abc-defg-hij" }
      : cita.modalidad === "presencial"
        ? { etiqueta: "¿Dónde? *", ayuda: "La dirección o el lugar exacto de la reunión.", tipo: "text", ejemplo: "Oficinas de BAM, sala 2" }
        : { etiqueta: "Indicación para la llamada (opcional)", ayuda: "Por ejemplo, desde qué número le llaman.", tipo: "text", ejemplo: "Te llamamos del 33 1234 5678" };

  return (
    <HojaInferior
      abierta
      titulo={cambio ? "Cambiar la cita" : "Confirmar la cita"}
      subtitulo={`${cita.cliente.nombre}${cita.cliente.empresa ? ` · ${cita.cliente.empresa}` : ""}`}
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
            className="min-h-[44px] px-5 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {ocupado ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
            {cambio ? "Guardar cambios" : "Confirmar cita"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
            {error}
          </p>
        ) : null}

        {!cambio ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => usar(cita.solicitada)} className={BOTON_SECUNDARIO}>
              La que pidió: {fechaHoraDeCita(cita.solicitada)}
            </button>
            {cita.alternativa ? (
              <button type="button" onClick={() => usar(cita.alternativa!)} className={BOTON_SECUNDARIO}>
                Su otra opción: {fechaHoraDeCita(cita.alternativa)}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="confirmar-fecha" className="block text-xs font-bold text-bam-muted mb-1">
              Fecha
            </label>
            <input id="confirmar-fecha" type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO_CORTO} />
          </div>
          <div>
            <label htmlFor="confirmar-hora" className="block text-xs font-bold text-bam-muted mb-1">
              Hora (centro de México)
            </label>
            <input id="confirmar-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={CAMPO_CORTO} />
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-bam-muted mb-1">Duración</span>
          <div className="grid grid-cols-3 gap-2">
            {DURACIONES_CITA.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={duracion === d}
                onClick={() => setDuracion(d)}
                className={`min-h-[44px] px-2 rounded-xl border text-sm font-extrabold cursor-pointer ${
                  duracion === d ? "bg-bam-night text-white border-bam-night" : "bg-white text-bam-petrol border-bam-line hover:bg-bam-paper"
                }`}
              >
                {etiquetaDuracion(d)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="confirmar-responsable" className="block text-xs font-bold text-bam-muted mb-1">
            Quién la atiende
          </label>
          <select id="confirmar-responsable" value={responsable} onChange={(e) => setResponsable(e.target.value)} className={CAMPO_CORTO}>
            {responsables.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id === usuarioId ? `${r.nombre} (tú)` : r.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="confirmar-lugar" className="block text-xs font-bold text-bam-muted mb-1">
            {campoLugar.etiqueta}
          </label>
          <input
            id="confirmar-lugar"
            type={campoLugar.tipo}
            inputMode={campoLugar.tipo === "url" ? "url" : undefined}
            maxLength={LARGO_LUGAR_CITA}
            value={lugar}
            onChange={(e) => setLugar(e.target.value)}
            placeholder={campoLugar.ejemplo}
            className={CAMPO_CORTO}
          />
          <p className="text-xs text-bam-muted mt-1">{campoLugar.ayuda}</p>
        </div>

        <div>
          <label htmlFor="confirmar-nota" className="block text-xs font-bold text-bam-muted mb-1">
            Nota para el cliente (opcional)
          </label>
          <textarea
            id="confirmar-nota"
            rows={2}
            maxLength={LARGO_NOTA_CITA}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Ej. Ten a la mano los textos de la página de inicio."
            className={CLASE_CAMPO}
          />
        </div>
      </div>
    </HojaInferior>
  );
}

function TarjetaCitaBam({
  cita,
  onConfirmar,
  onRechazar,
  onCancelar
}: {
  cita: CitaVista;
  onConfirmar: (c: CitaVista) => void;
  onRechazar: (c: CitaVista) => void;
  onCancelar: (c: CitaVista) => void;
}) {
  const { cliente } = cita;
  return (
    <li className="bg-white rounded-3xl border border-bam-line p-4 sm:p-5 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <ChipEstadoCita estado={cita.estado} />
        <ChipModalidad modalidad={cita.modalidad} duracion={cita.duracion} />
      </div>

      <div className="space-y-1">
        <p className="text-sm font-extrabold text-bam-night flex flex-wrap items-center gap-x-2">
          {cliente.nombre}
          {cliente.empresa ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-bam-muted">
              <Building2 size={12} aria-hidden="true" /> {cliente.empresa}
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-x-3">
          {cliente.telefono ? (
            <a href={`tel:${cliente.telefono}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-bam-petrol min-h-[44px]">
              <Phone size={14} aria-hidden="true" /> {cliente.telefono}
            </a>
          ) : null}
          {cliente.correo ? (
            <a href={`mailto:${cliente.correo}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-bam-petrol min-h-[44px] break-all">
              <Mail size={14} aria-hidden="true" /> {cliente.correo}
            </a>
          ) : null}
        </div>
      </div>

      <HorarioDeCita cita={cita} quien="bam" />
      <p className="text-sm text-slate-700 whitespace-pre-line line-clamp-4">{cita.motivo}</p>
      <EnlaceAlPedido pedido={cita.pedido} />

      {cita.estado === "confirmada" && cita.atiende ? (
        <p className="text-sm text-bam-petrol">
          La atiende <span className="font-extrabold">{cita.atiende.nombre}</span>.
        </p>
      ) : null}
      {cita.nota ? (
        <p className="text-sm text-bam-petrol bg-bam-paper border border-bam-line rounded-2xl p-3 whitespace-pre-line">
          <span className="font-extrabold">Nota para el cliente: </span>
          {cita.nota}
        </p>
      ) : null}
      {cita.estado === "rechazada" || cita.estado === "cancelada" ? (
        <p className="text-sm text-bam-muted">
          {cita.estado === "rechazada" ? "No se pudo agendar" : cita.canceladaPorCliente ? "El cliente la canceló" : "BAM la canceló"}
          {cita.motivoCancelacion ? `: ${cita.motivoCancelacion}` : "."}
        </p>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
        {cita.puedeDecidir && cita.estado === "solicitada" ? (
          <>
            <button
              type="button"
              onClick={() => onConfirmar(cita)}
              className="min-h-[44px] px-4 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              Confirmar
            </button>
            <button type="button" onClick={() => onRechazar(cita)} className={BOTON_SECUNDARIO}>
              No se puede
            </button>
          </>
        ) : null}
        <LugarDeCita cita={cita} quien="bam" />
        <BotonCalendario cita={cita} titulo={`Cita con ${cliente.nombre}`} />
        {cita.puedeDecidir && cita.estado === "confirmada" ? (
          <button type="button" onClick={() => onConfirmar(cita)} className={BOTON_SECUNDARIO}>
            Cambiar
          </button>
        ) : null}
        {cita.puedeCancelar ? (
          <button
            type="button"
            onClick={() => onCancelar(cita)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-bold text-bam-crimson hover:bg-red-50 inline-flex items-center justify-center cursor-pointer"
          >
            Cancelar la cita
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function CitasClient({
  citas,
  coordina,
  responsables,
  usuarioId,
  ahora,
  hoy
}: {
  citas: CitaVista[];
  coordina: boolean;
  responsables: Responsable[];
  usuarioId: string;
  ahora: string;
  hoy: string;
}) {
  const router = useRouter();
  const grupos = useMemo(() => {
    const t = new Date(ahora).getTime();
    return {
      "por-confirmar": citas.filter((c) => c.estado === "solicitada"),
      proximas: citas.filter((c) => c.estado === "confirmada" && !yaQuedoAtras(c, t)),
      anteriores: citas.filter((c) => yaQuedoAtras(c, t)).reverse()
    } satisfies Record<Vista, CitaVista[]>;
  }, [citas, ahora]);
  const [vista, setVista] = useState<Vista>(grupos["por-confirmar"].length > 0 ? "por-confirmar" : "proximas");
  const [aConfirmar, setAConfirmar] = useState<CitaVista | null>(null);
  const [aRechazar, setARechazar] = useState<CitaVista | null>(null);
  const [aCancelar, setACancelar] = useState<CitaVista | null>(null);
  const lista = grupos[vista];

  const terminar = (texto: string) => {
    setAConfirmar(null);
    setARechazar(null);
    setACancelar(null);
    avisar(texto, "exito");
    router.refresh();
  };

  return (
    <div className="workspace-page max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
      <header className="workspace-hero rounded-3xl p-6 sm:p-8 space-y-2">
        <p className="nx-kicker nx-kicker--claro">Equipo · BAM NEXUS</p>
        <h1 className="text-3xl font-bold text-white leading-tight">Citas con clientes</h1>
        <p className="text-[15px] text-[#C9D4DB] max-w-[60ch]">
          {coordina
            ? "Los clientes piden videollamadas, llamadas o reuniones en persona. Confírmalas con fecha, responsable y enlace, o diles que no se puede."
            : "Las citas de los pedidos que trabajas y las que atiendes. Puedes confirmarlas tú; administración y PM ven todas."}{" "}
          Horario del centro de México.
        </p>
      </header>

      <div className="flex items-center gap-1.5 bg-white border border-bam-line p-1 rounded-2xl overflow-x-auto" role="group" aria-label="Qué citas ver">
        {([
          { id: "por-confirmar" as const, label: `Por confirmar (${grupos["por-confirmar"].length})` },
          { id: "proximas" as const, label: `Próximas (${grupos.proximas.length})` },
          { id: "anteriores" as const, label: `Anteriores (${grupos.anteriores.length})` }
        ]).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={vista === item.id}
            onClick={() => setVista(item.id)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
              vista === item.id ? "bg-bam-night text-white shadow-sm" : "text-bam-muted hover:bg-bam-paper"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {lista.length === 0 ? (
        <div className="bg-white rounded-3xl border border-bam-line p-8 text-center space-y-2">
          <CalendarClock size={28} className="mx-auto text-bam-petrol" aria-hidden="true" />
          <p className="text-base font-bold text-bam-night">
            {vista === "por-confirmar" ? "No hay citas por confirmar." : vista === "proximas" ? "No hay citas próximas." : "Todavía no hay citas anteriores."}
          </p>
          <p className="text-sm text-bam-muted max-w-md mx-auto">Los clientes las piden desde «Mis citas» en su portal o desde la ficha de un pedido.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {(vista === "anteriores" ? lista.slice(0, 50) : lista).map((c) => (
            <TarjetaCitaBam key={c.id} cita={c} onConfirmar={setAConfirmar} onRechazar={setARechazar} onCancelar={setACancelar} />
          ))}
        </ul>
      )}

      {aConfirmar ? (
        <HojaConfirmar
          key={aConfirmar.id}
          cita={aConfirmar}
          responsables={responsables}
          usuarioId={usuarioId}
          hoy={hoy}
          onCerrar={() => setAConfirmar(null)}
          onHecho={(cambio) => {
            // Recién confirmada, ya no está «por confirmar»: se enseña donde quedó.
            setVista("proximas");
            terminar(cambio ? "Cita actualizada. El cliente ya ve el cambio." : "Cita confirmada. El cliente ya la ve con el horario.");
          }}
        />
      ) : null}
      {aRechazar ? (
        <HojaConMotivo
          key={aRechazar.id}
          cita={aRechazar}
          accion="rechazar"
          motivoObligatorio
          titulo="No se puede en ese horario"
          ayuda="El cliente lo verá en «Mis citas» y podrá pedir otra fecha."
          boton="Avisar al cliente"
          onCerrar={() => setARechazar(null)}
          onHecho={() => terminar("Listo: el cliente verá que no se pudo.")}
        />
      ) : null}
      {aCancelar ? (
        <HojaConMotivo
          key={aCancelar.id}
          cita={aCancelar}
          accion="cancelar"
          motivoObligatorio
          titulo="¿Cancelar esta cita?"
          ayuda="El cliente verá que BAM la canceló y el motivo."
          boton="Sí, cancelar la cita"
          onCerrar={() => setACancelar(null)}
          onHecho={() => terminar("Cita cancelada.")}
        />
      ) : null}
    </div>
  );
}
