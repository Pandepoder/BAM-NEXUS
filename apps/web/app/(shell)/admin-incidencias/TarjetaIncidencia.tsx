"use client";

import Link from "next/link";
import { Building2, Calendar, Clock, ExternalLink, MoreHorizontal, UserCheck, Users } from "lucide-react";

import { MediaGallery } from "@/components/MediaGallery";
import { ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { CATEGORIAS_INCIDENCIA, CATEGORIA_DESCONOCIDA } from "@/lib/categorias-incidencia";
import { ESTADOS_INCIDENCIA, ESTADO_DESCONOCIDO } from "@/lib/estados-incidencia";
import type { FilaDeIncidencia } from "@/lib/incidencias-consulta";
import { haceCuanto, urgenciaPorDias } from "@/lib/incidencias-filtros";

import { StatusSelector } from "./StatusSelector";

const TONO_DE_DIAS = {
  reciente: "bg-[#DDF3EA] text-[#0F5E45] border-[#9FD9C1]",
  atencion: "bg-[#FDE6CF] text-[#8A4300] border-[#F6C28E]",
  urgente: "bg-[#FBE0E0] text-[#A11B1B] border-[#F2B3B3]"
} as const;

export function TarjetaIncidencia({
  fila,
  puedeAsignar,
  onAsignar,
  onMas,
  onCambio
}: {
  fila: FilaDeIncidencia;
  puedeAsignar: boolean;
  onAsignar: () => void;
  onMas: () => void;
  onCambio: () => void;
}) {
  const categoria = CATEGORIAS_INCIDENCIA[fila.categoria] ?? CATEGORIA_DESCONOCIDA;
  const estado = ESTADOS_INCIDENCIA[fila.estado] ?? ESTADO_DESCONOCIDO;
  const abierta = !estado.cerrada;
  const urgencia = urgenciaPorDias(fila.dias);

  const clienteEtiqueta = fila.clienteNombre
    ? `${fila.clienteNombre}${fila.clienteEmpresa ? ` · ${fila.clienteEmpresa}` : ""}`
    : null;
  const reporto = fila.reporto ?? "Otro equipo";
  const atiende =
    fila.sinAsignar
      ? null
      : [fila.atiendeEquipo ?? (fila.atiendeEquipoAjeno ? "Otro equipo" : null), fila.atiendePersona ?? (fila.atiendePersonaAjena ? "Otra estructura" : null)]
          .filter(Boolean)
          .join(" · ");

  return (
    <li
      className="nx-ticket rounded-2xl border border-bam-line bg-white p-4 md:grid md:grid-cols-[minmax(0,1fr)_14rem] 2xl:grid-cols-[minmax(0,1fr)_14rem_auto] md:gap-x-5 md:gap-y-3 md:items-start space-y-3 md:space-y-0"
      style={{ ["--nx-ticket-acento" as string]: estado.punto }}
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {fila.folio ? (
            <Link
              href={`/tickets/${fila.id}`}
              className="nx-folio px-2 py-0.5 text-[12px] rounded-md bg-bam-night text-white hover:bg-bam-petrolMid"
            >
              {fila.folio}
            </Link>
          ) : null}
          <span className="px-2 py-0.5 text-[11px] font-bold rounded-md border" style={{ background: categoria.bg, color: categoria.color, borderColor: categoria.border }}>
            {categoria.label}
          </span>
          <ChipPrioridad prioridad={fila.prioridad} />
          <ChipEstado estado={fila.estado} />
          {abierta ? (
            <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border inline-flex items-center gap-1 ${TONO_DE_DIAS[urgencia]}`} title={new Date(fila.creada).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}>
              <Clock size={11} aria-hidden="true" /> {haceCuanto(fila.dias)}
            </span>
          ) : fila.cerrada ? (
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-slate-50 text-slate-600 border-slate-200">
              Cerrado el {new Date(fila.cerrada).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" })}
            </span>
          ) : null}
        </div>

        <Link
          href={`/tickets/${fila.id}`}
          className="block text-base md:text-[15px] font-extrabold text-bam-night hover:text-bam-crimsonDark leading-snug transition-colors"
        >
          {fila.titulo}
        </Link>
        {fila.descripcion && <p className="text-sm text-slate-600 line-clamp-2">{fila.descripcion}</p>}

        {fila.fechaCompromiso ? (
          <p className={`text-xs font-bold inline-flex items-center gap-1 ${abierta && new Date(fila.fechaCompromiso).getTime() < Date.now() ? "text-bam-crimsonDark" : "text-[#8A4300]"}`}>
            <Calendar size={12} aria-hidden="true" />
            Fecha compromiso: {new Date(fila.fechaCompromiso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" })}
          </p>
        ) : null}

        {fila.fotos.length > 0 && (
          <div className="max-w-xs">
            <MediaGallery media={fila.fotos} title="Adjuntos" />
          </div>
        )}
      </div>

      <div className="text-xs space-y-1 md:pt-1">
        {clienteEtiqueta ? (
          <p className="text-slate-600 flex items-start gap-1">
            <Building2 size={12} className="text-bam-flameDark shrink-0 mt-0.5" aria-hidden="true" />
            <span>Cliente: <strong className="text-bam-petrol">{clienteEtiqueta}</strong></span>
          </p>
        ) : (
          <p className="text-slate-600">
            Solicitó: <strong className="text-bam-petrol">{reporto}</strong>
          </p>
        )}
        <p className="text-slate-600 flex items-center gap-1">
          {atiende ? <UserCheck size={12} className="text-bam-petrol shrink-0" aria-hidden="true" /> : <Users size={12} className="text-bam-flameDark shrink-0" aria-hidden="true" />}
          Atiende:{" "}
          {atiende ? <strong className="text-bam-petrol">{atiende}</strong> : <strong className="text-bam-flameDark">Sin asignar</strong>}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end md:border-t md:border-bam-line md:pt-3 2xl:col-span-1 2xl:border-0 2xl:pt-0 2xl:min-w-[16rem]">
        <Link
          href={`/tickets/${fila.id}`}
          className="min-h-[44px] px-3.5 rounded-xl border border-bam-line bg-bam-paper hover:bg-[#FAF3E3] text-xs font-extrabold text-bam-petrol inline-flex items-center gap-1.5"
        >
          Abrir <ExternalLink size={13} aria-hidden="true" />
        </Link>

        {fila.puedeTrabajar ? (
          <>
            <StatusSelector key={fila.estado} reportId={fila.id} currentStatus={fila.estado} modo="acciones" onCambio={onCambio} puedeAceptar={fila.puedeAceptar} esSuyo={fila.esSuya} />
            {puedeAsignar && abierta && (
              <button type="button" onClick={onAsignar} className="min-h-[44px] px-3.5 rounded-xl border border-bam-line bg-white text-sm font-bold text-bam-petrol hover:bg-bam-paper cursor-pointer">
                Asignar
              </button>
            )}
          </>
        ) : (
          <p className="text-xs font-semibold text-slate-600 md:text-right">
            Solo consulta: la atiende {fila.atiendeEquipo ? `el equipo ${fila.atiendeEquipo}` : "quien la tiene a su cargo"}.
          </p>
        )}
        {fila.puedeTrabajar && (
          <button type="button" onClick={onMas} aria-label="Más opciones" title="Cambiar estado" className="w-11 h-11 rounded-xl border border-bam-line bg-white text-bam-petrol hover:bg-bam-paper inline-flex items-center justify-center cursor-pointer">
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}
