"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarPlus } from "lucide-react";

import {
  BotonCalendario,
  ChipEstadoCita,
  ChipModalidad,
  EnlaceAlPedido,
  HojaConMotivo,
  HorarioDeCita,
  LugarDeCita,
  yaQuedoAtras
} from "@/components/citas/PiezasDeCita";
import { avisar } from "@/lib/avisos";
import { MAXIMO_CITAS_ABIERTAS, MODALIDADES_CITA } from "@/lib/citas";
import type { CitaVista } from "@/lib/citas-servicio";

function TarjetaCita({ cita, onCancelar }: { cita: CitaVista; onCancelar: (cita: CitaVista) => void }) {
  return (
    <li className="bg-white rounded-3xl border border-bam-line p-4 sm:p-5 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <ChipEstadoCita estado={cita.estado} />
        <ChipModalidad modalidad={cita.modalidad} duracion={cita.duracion} />
      </div>
      <HorarioDeCita cita={cita} quien="cliente" />
      <p className="text-sm text-slate-700 whitespace-pre-line line-clamp-4">{cita.motivo}</p>
      <EnlaceAlPedido pedido={cita.pedido} />

      {cita.estado === "solicitada" ? (
        <p className="text-sm text-bam-muted">BAM revisa tu solicitud y te confirma el horario aquí mismo.</p>
      ) : null}
      {cita.estado === "confirmada" && cita.atiende ? (
        <p className="text-sm text-bam-petrol">
          Te atiende <span className="font-extrabold">{cita.atiende.nombre}</span>.
        </p>
      ) : null}
      {cita.nota && cita.estado === "confirmada" ? (
        <p className="text-sm text-bam-petrol bg-bam-paper border border-bam-line rounded-2xl p-3 whitespace-pre-line">
          <span className="font-extrabold">Nota de BAM: </span>
          {cita.nota}
        </p>
      ) : null}
      {cita.estado === "rechazada" ? (
        <div className="text-sm text-bam-petrol bg-bam-paper border border-bam-line rounded-2xl p-3 space-y-2">
          <p>
            <span className="font-extrabold">BAM no pudo en ese horario</span>
            {cita.motivoCancelacion ? `: ${cita.motivoCancelacion}` : "."}
          </p>
          <Link href="/mis-citas/nueva" className="inline-flex items-center gap-1.5 font-extrabold underline underline-offset-2 min-h-[44px]">
            Pedir otra fecha
          </Link>
        </div>
      ) : null}
      {cita.estado === "cancelada" ? (
        <p className="text-sm text-bam-muted">
          {cita.canceladaPorCliente ? "La cancelaste" : "BAM la canceló"}
          {cita.motivoCancelacion ? `: ${cita.motivoCancelacion}` : "."}
        </p>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
        <LugarDeCita cita={cita} quien="cliente" />
        <BotonCalendario cita={cita} titulo={`Cita con BAM (${MODALIDADES_CITA[cita.modalidad].etiqueta.toLowerCase()})`} />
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

export function MisCitasClient({ citas, ahora }: { citas: CitaVista[]; ahora: string }) {
  const router = useRouter();
  const [aCancelar, setACancelar] = useState<CitaVista | null>(null);

  const { proximas, anteriores } = useMemo(() => {
    const t = new Date(ahora).getTime();
    const proximas = citas.filter((c) => !yaQuedoAtras(c, t));
    // Lo más reciente primero: lo que acaba de pasar es lo que se busca.
    const anteriores = citas.filter((c) => yaQuedoAtras(c, t)).reverse();
    return { proximas, anteriores };
  }, [citas, ahora]);
  const abiertas = proximas.length;

  return (
    <div className="workspace-page max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
      <header className="workspace-hero rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-2">
          <p className="nx-kicker nx-kicker--claro">Tu portal · BAM NEXUS</p>
          <h1 className="text-3xl font-bold text-white leading-tight">Mis citas</h1>
          <p className="text-[15px] text-[#C9D4DB] max-w-[52ch]">
            Pide una videollamada, una llamada o una reunión en persona con el equipo de BAM. Los horarios son del centro de México.
          </p>
        </div>
        {abiertas < MAXIMO_CITAS_ABIERTAS ? (
          <Link href="/mis-citas/nueva" className="nx-boton nx-boton--primario shrink-0">
            <CalendarPlus size={18} aria-hidden="true" /> Pedir una cita
          </Link>
        ) : (
          <p className="text-sm font-semibold text-[#EAE2B7] max-w-[28ch]">
            Tienes {MAXIMO_CITAS_ABIERTAS} citas abiertas: cancela alguna para pedir otra.
          </p>
        )}
      </header>

      <section aria-labelledby="proximas-titulo" className="space-y-3">
        <h2 id="proximas-titulo" className="text-base font-bold text-bam-night">
          Por confirmar y próximas
        </h2>
        {proximas.length === 0 ? (
          <div className="bg-white rounded-3xl border border-bam-line p-8 text-center space-y-3">
            <CalendarClock size={28} className="mx-auto text-bam-petrol" aria-hidden="true" />
            <p className="text-base font-bold text-bam-night">No tienes citas por venir.</p>
            <p className="text-sm text-bam-muted max-w-md mx-auto">
              ¿Quieres revisar un avance, explicar un cambio o resolver una duda en vivo? Pide una cita y BAM te confirma el horario.
            </p>
            <Link href="/mis-citas/nueva" className="nx-boton nx-boton--primario mt-1">
              <CalendarPlus size={17} aria-hidden="true" /> Pedir una cita
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {proximas.map((c) => (
              <TarjetaCita key={c.id} cita={c} onCancelar={setACancelar} />
            ))}
          </ul>
        )}
      </section>

      {anteriores.length > 0 ? (
        <section aria-labelledby="anteriores-titulo" className="space-y-3">
          <h2 id="anteriores-titulo" className="text-base font-bold text-bam-night">
            Anteriores
          </h2>
          <ul className="space-y-3">
            {anteriores.slice(0, 30).map((c) => (
              <TarjetaCita key={c.id} cita={c} onCancelar={setACancelar} />
            ))}
          </ul>
        </section>
      ) : null}

      {aCancelar ? (
        <HojaConMotivo
          key={aCancelar.id}
          cita={aCancelar}
          accion="cancelar"
          motivoObligatorio={false}
          titulo="¿Cancelar esta cita?"
          ayuda="BAM verá que la cancelaste. Puedes pedir otra cuando quieras."
          boton="Sí, cancelar la cita"
          onCerrar={() => setACancelar(null)}
          onHecho={() => {
            setACancelar(null);
            avisar("Cancelaste la cita.", "exito");
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
