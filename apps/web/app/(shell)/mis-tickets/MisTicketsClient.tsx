"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Calendar, Check, CheckCircle2, ChevronRight, Clock, Eye, FilePlus2, MessageSquare, Paperclip } from "lucide-react";

import { ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { CATEGORIAS_INCIDENCIA, CATEGORIA_DESCONOCIDA, DEPARTAMENTOS_BAM } from "@/lib/categorias-incidencia";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";
import type { TicketDeCliente } from "@/lib/tickets-detalle";

type FiltroTab = "activos" | "revision" | "cerrados" | "todos";

/** El recorrido que ve el cliente, sin los pasos internos de BAM. */
const PASOS = ["Recibido", "En curso", "En revisión", "Entregado"] as const;

/** En qué paso va un pedido; `null` si no sigue el recorrido (rechazado o cancelado). */
function pasoDelPedido(estado: string): number | null {
  if (estado === "pendiente") return 0;
  if (estado === "active" || estado === "in_progress" || estado === "cambios_solicitados") return 1;
  if (estado === "en_revision") return 2;
  if (estado === "resolved" || estado === "archived") return 4;
  return null;
}

function Seguimiento({ estado }: { estado: string }) {
  const paso = pasoDelPedido(estado);
  if (paso === null) return null;
  return (
    <div className="nx-seguimiento-bloque" aria-label={`Avance: ${PASOS[Math.min(paso, 3)]}`}>
      <div className="nx-seguimiento" aria-hidden="true">
        {PASOS.map((nombre, i) => (
          <span key={nombre} className="contents">
            {i > 0 ? <span className={`nx-seguimiento__tramo ${i < paso ? "nx-seguimiento__tramo--hecho" : i === paso ? "nx-seguimiento__tramo--actual" : ""}`} /> : null}
            <span className={`nx-seguimiento__punto ${i < paso ? "nx-seguimiento__punto--hecho" : i === paso ? "nx-seguimiento__punto--actual" : ""}`}>
              {i < paso ? <Check size={14} strokeWidth={3} /> : null}
            </span>
          </span>
        ))}
      </div>
      <div className="nx-seguimiento__etiquetas" aria-hidden="true">
        {PASOS.map((nombre, i) => (
          <span key={nombre} className={i === paso ? "es-actual" : undefined}>{estado === "cambios_solicitados" && i === 1 ? "Ajustando" : nombre}</span>
        ))}
      </div>
    </div>
  );
}

export function MisTicketsClient({
  tickets,
  nombreCliente,
  empresaCliente
}: {
  tickets: TicketDeCliente[];
  nombreCliente: string;
  empresaCliente: string | null;
}) {
  const [tab, setTab] = useState<FiltroTab>("activos");

  const primerNombre = nombreCliente.trim().split(/\s+/)[0] || nombreCliente;
  const porRevisar = useMemo(() => tickets.filter((t) => t.estado === "en_revision"), [tickets]);

  const conteos = useMemo(() => {
    let activos = 0;
    let cerrados = 0;
    for (const t of tickets) {
      if (ESTADOS_INCIDENCIA[t.estado]?.cerrada) cerrados += 1;
      else activos += 1;
    }
    return { activos, revision: porRevisar.length, cerrados, todos: tickets.length };
  }, [tickets, porRevisar]);

  const filtrados = useMemo(() => {
    return tickets.filter((t) => {
      const cerrada = Boolean(ESTADOS_INCIDENCIA[t.estado]?.cerrada);
      if (tab === "activos") return !cerrada;
      if (tab === "revision") return t.estado === "en_revision";
      if (tab === "cerrados") return cerrada;
      return true;
    });
  }, [tickets, tab]);

  return (
    <div className="workspace-page max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
      <header className="workspace-hero rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <p className="nx-kicker nx-kicker--claro">Tu portal · BAM NEXUS</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight">Hola, {primerNombre}.</h1>
          <p className="text-[15px] text-[#C9D4DB] max-w-[52ch]">
            Sigue el avance de tus pedidos, descarga entregables y escríbele directo al equipo de BAM.
          </p>
          {empresaCliente ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white">
              <Building2 size={13} className="text-[#FBBF48]" aria-hidden="true" />
              {empresaCliente}
            </span>
          ) : null}
        </div>
        <Link href="/mis-tickets/nuevo" className="nx-boton nx-boton--primario shrink-0">
          <FilePlus2 size={18} aria-hidden="true" /> Nuevo pedido
        </Link>
      </header>

      {porRevisar.length > 0 ? (
        <section className="nx-revision" aria-labelledby="revision-titulo">
          <div className="nx-revision__icono" aria-hidden="true"><Eye size={20} /></div>
          <div className="min-w-0 flex-1">
            <h2 id="revision-titulo">
              {porRevisar.length === 1 ? "Tienes una entrega esperando tu visto bueno" : `Tienes ${porRevisar.length} entregas esperando tu visto bueno`}
            </h2>
            <p>Revísala y apruébala, o pide ajustes desde el mismo pedido.</p>
            <ul className="nx-revision__lista">
              {porRevisar.slice(0, 3).map((t) => (
                <li key={t.id}>
                  <Link href={`/tickets/${t.id}`} className="nx-revision__enlace">
                    <span className="nx-folio">{t.folio ?? "Pedido"}</span>
                    <span className="min-w-0 flex-1 truncate">{t.titulo}</span>
                    <span className="nx-revision__accion">Revisar entrega <ChevronRight size={15} aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="atajos-titulo" className="space-y-2.5">
        <h2 id="atajos-titulo" className="text-base font-bold text-bam-night">¿Qué necesitas hoy?</h2>
        <div className="nx-atajos">
          {DEPARTAMENTOS_BAM.map((d) => (
            <Link key={d.clave} href={`/mis-tickets/nuevo?categoria=${d.clave}`} className="nx-atajo" style={{ ["--nx-atajo" as string]: d.color }}>
              <span className="nx-atajo__nombre">{d.label}</span>
              {d.descripcion ? <span className="nx-atajo__ayuda">{d.descripcion}</span> : null}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <div className="nx-kpi">
          <span className="nx-kpi__titulo">En curso</span>
          <strong className="nx-kpi__valor">{conteos.activos}</strong>
          <span className="nx-kpi__barra" style={{ background: "#F07F12" }} aria-hidden="true" />
        </div>
        <div className="nx-kpi">
          <span className="nx-kpi__titulo">Para tu revisión</span>
          <strong className="nx-kpi__valor">{conteos.revision}</strong>
          <span className="nx-kpi__barra" style={{ background: "#FBBF48" }} aria-hidden="true" />
        </div>
        <div className="nx-kpi">
          <span className="nx-kpi__titulo inline-flex items-center gap-1"><CheckCircle2 size={13} className="text-bam-green" aria-hidden="true" /> Entregados</span>
          <strong className="nx-kpi__valor">{conteos.cerrados}</strong>
          <span className="nx-kpi__barra" style={{ background: "#157F5F" }} aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center gap-1.5 bg-white border border-bam-line p-1 rounded-2xl overflow-x-auto" role="group" aria-label="Qué pedidos ver">
        {([
          { id: "activos" as const, label: `Activos (${conteos.activos})` },
          { id: "revision" as const, label: `En revisión (${conteos.revision})` },
          { id: "cerrados" as const, label: `Entregados (${conteos.cerrados})` },
          { id: "todos" as const, label: `Todos (${conteos.todos})` }
        ]).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
              tab === item.id ? "bg-bam-night text-white shadow-sm" : "text-bam-muted hover:bg-bam-paper"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtrados.length === 0 ? (
        <div className="bg-white rounded-3xl border border-bam-line p-10 text-center space-y-3">
          <p className="text-base font-bold text-bam-night">
            {tickets.length === 0 ? "Todavía no has enviado ningún pedido." : "No hay pedidos en esta vista."}
          </p>
          <p className="text-sm text-bam-muted max-w-md mx-auto">
            Pide trabajo a Diseño, Marketing, Multimedia, Programación o Soporte IT y síguelo aquí, de la llegada a la entrega.
          </p>
          {tickets.length === 0 ? (
            <Link href="/mis-tickets/nuevo" className="nx-boton nx-boton--primario mt-2">
              <FilePlus2 size={17} aria-hidden="true" /> Crear mi primer pedido
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtrados.map((t) => {
            const cat = CATEGORIAS_INCIDENCIA[t.categoria] ?? CATEGORIA_DESCONOCIDA;
            return (
              <li key={t.id}>
                <Link href={`/tickets/${t.id}`} className="nx-pedido group">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.folio ? <span className="nx-folio text-[12.5px] text-bam-muted mr-1">{t.folio}</span> : null}
                    <span className="nx-chip" style={{ background: cat.bg, color: cat.color }}>{cat.label}</span>
                    <ChipEstado estado={t.estado} />
                    <ChipPrioridad prioridad={t.prioridad} />
                  </div>

                  <h3 className="text-base font-bold text-bam-night group-hover:text-bam-crimsonDark transition-colors">{t.titulo}</h3>
                  <p className="text-sm text-bam-muted line-clamp-2">{t.descripcion}</p>

                  <Seguimiento estado={t.estado} />

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-bam-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} aria-hidden="true" />
                      Enviado el {new Date(t.creada).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" })}
                    </span>
                    {t.fechaCompromiso ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-bam-night">
                        <Calendar size={13} aria-hidden="true" />
                        Entrega estimada: {new Date(t.fechaCompromiso).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" })}
                      </span>
                    ) : null}
                    {t.adjuntosCount > 0 ? (
                      <span className="inline-flex items-center gap-1"><Paperclip size={13} aria-hidden="true" /> {t.adjuntosCount}</span>
                    ) : null}
                    {t.comentariosCount > 0 ? (
                      <span className="inline-flex items-center gap-1"><MessageSquare size={13} aria-hidden="true" /> {t.comentariosCount}</span>
                    ) : null}
                    <span className="ml-auto inline-flex items-center gap-1 font-bold text-bam-night group-hover:translate-x-0.5 transition-transform">
                      {t.estado === "en_revision" ? "Revisar entrega" : "Abrir"} <ChevronRight size={15} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
