"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  LifeBuoy,
  Loader2,
  Lock,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  UserCheck,
  Users
} from "lucide-react";

import { MediaGallery } from "@/components/MediaGallery";
import { MediaUploader, type MediaFile } from "@/components/MediaUploader";
import { QrDelTicket } from "@/components/QrDelTicket";
import { avisar } from "@/lib/avisos";
import {
  CATEGORIAS_INCIDENCIA,
  CATEGORIA_DESCONOCIDA,
  CLAVES_PRIORIDAD,
  PRIORIDADES_TICKET,
  type PrioridadTicket
} from "@/lib/categorias-incidencia";
import { ESTADOS_INCIDENCIA, ESTADO_DESCONOCIDO } from "@/lib/estados-incidencia";
import type { RespuestaDetalleTicket } from "@/lib/tickets-detalle";

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City"
  });

export function TicketDetalleClient({
  inicial,
  personas,
  equipos,
  clientes
}: {
  inicial: RespuestaDetalleTicket;
  personas: Array<{ id: string; nombre: string }>;
  equipos: Array<{ id: string; nombre: string }>;
  clientes: Array<{ id: string; nombre: string; empresa: string | null }>;
}) {
  const router = useRouter();
  const [datos, setDatos] = useState(inicial);
  const { ticket, comentarios, permisos } = datos;

  // Controles de gestión (solo equipo BAM)
  const [estado, setEstado] = useState(ticket.estado);
  const [prioridad, setPrioridad] = useState(ticket.prioridad);
  const [asignadoId, setAsignadoId] = useState(ticket.asignadaAId ?? "");
  const [equipoId, setEquipoId] = useState(ticket.equipoId ?? "");
  const [clienteId, setClienteId] = useState(ticket.clienteId ?? "");
  const [fechaCompromiso, setFechaCompromiso] = useState(
    ticket.fechaCompromiso ? ticket.fechaCompromiso.slice(0, 10) : ""
  );
  const [guardandoMeta, setGuardandoMeta] = useState(false);

  // Entregables adicionales (equipo BAM)
  const [nuevosEntregables, setNuevosEntregables] = useState<MediaFile[]>([]);
  const [guardandoEntregables, setGuardandoEntregables] = useState(false);

  // Flujo de revisión del cliente
  const [pidiendoCambios, setPidiendoCambios] = useState(false);
  const [notaCambios, setNotaCambios] = useState("");
  const [accionClienteOcupada, setAccionClienteOcupada] = useState(false);

  // Hilo de comentarios
  const [mensaje, setMensaje] = useState("");
  const [visibilidad, setVisibilidad] = useState<"public" | "internal">("public");
  const [adjuntosComentario, setAdjuntosComentario] = useState<MediaFile[]>([]);
  const [enviandoComentario, setEnviandoComentario] = useState(false);

  const cat = CATEGORIAS_INCIDENCIA[ticket.categoria] ?? CATEGORIA_DESCONOCIDA;
  const est = ESTADOS_INCIDENCIA[ticket.estado] ?? ESTADO_DESCONOCIDO;
  const prio = PRIORIDADES_TICKET[(ticket.prioridad as PrioridadTicket) || "media"] ?? PRIORIDADES_TICKET.media;

  async function recargar() {
    const res = await fetch(`/api/incidencias/${ticket.id}`, { cache: "no-store" });
    if (res.ok) {
      const fresco = (await res.json()) as RespuestaDetalleTicket;
      setDatos(fresco);
      setEstado(fresco.ticket.estado);
      setPrioridad(fresco.ticket.prioridad);
      setAsignadoId(fresco.ticket.asignadaAId ?? "");
      setEquipoId(fresco.ticket.equipoId ?? "");
      setClienteId(fresco.ticket.clienteId ?? "");
      setFechaCompromiso(fresco.ticket.fechaCompromiso ? fresco.ticket.fechaCompromiso.slice(0, 10) : "");
    }
    router.refresh();
  }

  async function guardarGestion() {
    setGuardandoMeta(true);
    try {
      const body: Record<string, unknown> = {
        status: estado,
        priority: prioridad
      };
      if (permisos.puedeAsignar) {
        body.assignedToUserId = asignadoId || null;
        body.assignedTeamId = equipoId || null;
        body.clientUserId = clienteId || null;
        body.dueAt = fechaCompromiso ? new Date(`${fechaCompromiso}T18:00:00`).toISOString() : null;
      }
      const res = await fetch(`/api/incidencias/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const r = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        avisar(r.error || "No se pudieron guardar los cambios.");
        return;
      }
      avisar("Ticket actualizado.", "exito");
      await recargar();
    } finally {
      setGuardandoMeta(false);
    }
  }

  async function guardarEntregables() {
    if (nuevosEntregables.length === 0) return;
    setGuardandoEntregables(true);
    try {
      const combinados = [...ticket.adjuntos, ...nuevosEntregables];
      const res = await fetch(`/api/incidencias/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaUrls: combinados })
      });
      const r = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        avisar(r.error || "No se pudieron adjuntar los entregables.");
        return;
      }
      setNuevosEntregables([]);
      avisar("Entregables agregados al ticket.", "exito");
      await recargar();
    } finally {
      setGuardandoEntregables(false);
    }
  }

  async function accionCliente(nuevoEstado: "resolved" | "cambios_solicitados" | "rechazada") {
    if (nuevoEstado === "cambios_solicitados" && !notaCambios.trim()) {
      avisar("Escribe qué cambios necesitas para que el equipo de BAM lo atienda.");
      return;
    }
    if (nuevoEstado === "rechazada" && !window.confirm("¿Retirar este pedido? Quedará cerrado como rechazado.")) {
      return;
    }
    setAccionClienteOcupada(true);
    try {
      const res = await fetch(`/api/incidencias/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nuevoEstado,
          ...(nuevoEstado === "cambios_solicitados" ? { statusNote: notaCambios.trim() } : {})
        })
      });
      const r = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        avisar(r.error || "No se pudo actualizar el pedido.");
        return;
      }
      setPidiendoCambios(false);
      setNotaCambios("");
      avisar(
        nuevoEstado === "resolved"
          ? "¡Entrega aprobada y cerrada!"
          : nuevoEstado === "cambios_solicitados"
            ? "Solicitud de cambios enviada al equipo BAM."
            : "Pedido retirado.",
        "exito"
      );
      await recargar();
    } finally {
      setAccionClienteOcupada(false);
    }
  }

  async function enviarComentario(e: React.FormEvent) {
    e.preventDefault();
    if (enviandoComentario) return;
    if (!mensaje.trim() && adjuntosComentario.length === 0) {
      avisar("Escribe un comentario o adjunta un archivo.");
      return;
    }
    setEnviandoComentario(true);
    try {
      const res = await fetch(`/api/incidencias/${ticket.id}/comentarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: mensaje.trim(),
          visibility: permisos.puedeComentarInterno ? visibilidad : "public",
          attachments: adjuntosComentario
        })
      });
      const r = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        avisar(r.error || "No se pudo enviar el comentario.");
        return;
      }
      setMensaje("");
      setAdjuntosComentario([]);
      await recargar();
    } finally {
      setEnviandoComentario(false);
    }
  }

  const volverHref = permisos.esCliente ? "/mis-tickets" : "/admin-incidencias";

  return (
    <div className="workspace-page max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={volverHref}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-bam-petrol hover:text-bam-crimson"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {permisos.esCliente ? "Volver a Mis pedidos" : "Volver a la bandeja de pedidos"}
        </Link>
        <div className="flex items-center gap-2">
          {ticket.folio ? (
            <span className="px-3 py-1 rounded-lg bg-bam-petrol text-white font-mono text-xs font-extrabold">
              {ticket.folio}
            </span>
          ) : null}
          <QrDelTicket ticketId={ticket.id} folio={ticket.folio} departamento={cat.label} />
        </div>
      </div>

      {/* Encabezado principal del ticket */}
      <section className="bg-white rounded-3xl border border-bam-line p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="px-2.5 py-1 text-xs font-bold rounded-lg border"
            style={{ background: cat.bg, color: cat.color, borderColor: cat.border }}
          >
            {cat.label}
          </span>
          <span
            className="px-2.5 py-1 text-xs font-bold rounded-lg border"
            style={{ background: est.bg, color: est.color, borderColor: est.border }}
          >
            {est.label}
          </span>
          <span
            className="px-2.5 py-1 text-xs font-bold rounded-lg border"
            style={{ background: prio.bg, color: prio.color, borderColor: prio.border }}
          >
            Prioridad {prio.label}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-bam-petrol leading-tight">{ticket.titulo}</h1>
        <p className="text-sm sm:text-base text-slate-700 whitespace-pre-wrap leading-relaxed">{ticket.descripcion}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-bam-line text-xs">
          <div className="rounded-xl bg-bam-paper p-3 space-y-0.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Cliente / Solicitante</span>
            <p className="font-extrabold text-bam-petrol text-sm flex items-center gap-1.5">
              <Building2 size={14} className="text-bam-flameDark shrink-0" aria-hidden="true" />
              {ticket.clienteNombre ?? ticket.creadorNombre ?? "—"}
            </p>
            {ticket.clienteEmpresa ? <p className="text-slate-600">{ticket.clienteEmpresa}</p> : null}
          </div>

          <div className="rounded-xl bg-bam-paper p-3 space-y-0.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Atiende en BAM</span>
            <p className="font-extrabold text-bam-petrol text-sm flex items-center gap-1.5">
              {ticket.asignadaNombre ? (
                <UserCheck size={14} className="text-bam-petrol shrink-0" aria-hidden="true" />
              ) : (
                <Users size={14} className="text-bam-flameDark shrink-0" aria-hidden="true" />
              )}
              {[ticket.equipoNombre, ticket.asignadaNombre].filter(Boolean).join(" · ") || "Por asignar"}
            </p>
          </div>

          <div className="rounded-xl bg-bam-paper p-3 space-y-0.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Fechas</span>
            <p className="font-semibold text-bam-petrol flex items-center gap-1">
              <Clock size={12} aria-hidden="true" /> Creado: {fechaHora(ticket.creada)}
            </p>
            {ticket.fechaCompromiso ? (
              <p className="font-bold text-bam-flameDark flex items-center gap-1">
                <Calendar size={12} aria-hidden="true" /> Entrega meta: {new Date(ticket.fechaCompromiso).toLocaleDateString("es-MX", { dateStyle: "medium" })}
              </p>
            ) : null}
          </div>
        </div>

        {/* Adjuntos / Entregables */}
        {ticket.adjuntos.length > 0 ? (
          <div className="pt-3 border-t border-bam-line">
            <MediaGallery media={ticket.adjuntos} title="Archivos y entregables" />
          </div>
        ) : null}
      </section>

      {/* Banner de aprobación para Cliente cuando BAM marca «En revisión» */}
      {permisos.puedeAprobarORechazarEntrega ? (
        <section className="rounded-3xl border-2 border-[#F07F12] bg-[#FEF6E4] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-bam-petrol text-[#FBBF48] flex items-center justify-center shrink-0">
              <Eye size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-bam-petrol">Entregable listo para tu revisión</h2>
              <p className="text-sm text-slate-700 mt-0.5">
                Revisa los archivos o comentarios de BAM. Puedes aprobar para cerrar el pedido o solicitar ajustes.
              </p>
            </div>
          </div>

          {pidiendoCambios ? (
            <div className="space-y-3 bg-white rounded-2xl p-4 border border-bam-line">
              <label htmlFor="nota-cambios" className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol">
                Indica los ajustes que necesitas *
              </label>
              <textarea
                id="nota-cambios"
                rows={3}
                value={notaCambios}
                onChange={(e) => setNotaCambios(e.target.value)}
                placeholder="Ej. Cambiar el texto de la portada y ajustar el color del botón…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-bam-line text-sm text-bam-petrol outline-none focus:border-bam-petrol"
              />
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setPidiendoCambios(false)}
                  className="px-4 py-2 rounded-xl border border-bam-line text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={accionClienteOcupada}
                  onClick={() => { void accionCliente("cambios_solicitados"); }}
                  className="px-4 py-2 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  Enviar solicitud de cambios
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={accionClienteOcupada}
                onClick={() => { void accionCliente("resolved"); }}
                className="min-h-[44px] px-5 rounded-xl bg-[#1C6B4D] hover:bg-[#15533b] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 size={17} aria-hidden="true" /> Aprobar y cerrar entrega
              </button>
              <button
                type="button"
                disabled={accionClienteOcupada}
                onClick={() => setPidiendoCambios(true)}
                className="min-h-[44px] px-5 rounded-xl bg-white border border-bam-crimson text-bam-crimson hover:bg-red-50 text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw size={16} aria-hidden="true" /> Solicitar cambios
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* Mientras el pedido sigue abierto, el cliente puede pedir una reunión sobre él (`/mis-citas/nueva`). */}
      {permisos.esCliente && !est.cerrada ? (
        <section className="rounded-3xl border border-bam-line bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-start gap-3 flex-1">
            <span className="w-10 h-10 rounded-xl bg-bam-paper text-bam-petrol flex items-center justify-center shrink-0">
              <CalendarClock size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-bam-petrol">¿Prefieres verlo en vivo?</h2>
              <p className="text-sm text-slate-700 mt-0.5">Pide una videollamada, llamada o reunión con BAM sobre este pedido.</p>
            </div>
          </div>
          <Link
            href={`/mis-citas/nueva?ticket=${ticket.id}`}
            className="min-h-[44px] px-5 rounded-xl border border-bam-petrol text-bam-petrol hover:bg-bam-paper text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
          >
            Agendar una reunión sobre este pedido
          </Link>
        </section>
      ) : null}

      {/* Quien llega por el QR de un pedido ya cerrado («volvió a fallar»): uno nuevo que dice de cuál sale. */}
      {permisos.esCliente && est.cerrada ? (
        <section className="rounded-3xl border border-bam-line bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-start gap-3 flex-1">
            <span className="w-10 h-10 rounded-xl bg-bam-paper text-bam-petrol flex items-center justify-center shrink-0">
              <LifeBuoy size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-bam-petrol">¿Volvió a fallar o necesitas algo más sobre esto?</h2>
              <p className="text-sm text-slate-700 mt-0.5">Abre un pedido nuevo: BAM verá de cuál viene.</p>
            </div>
          </div>
          <Link
            href={`/mis-tickets/nuevo?relacionado=${ticket.id}`}
            className="min-h-[44px] px-5 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
          >
            Pedir soporte otra vez
          </Link>
        </section>
      ) : null}

      {permisos.puedeRetirar ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={accionClienteOcupada}
            onClick={() => { void accionCliente("rechazada"); }}
            className="px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-bold cursor-pointer"
          >
            Retirar pedido pendiente
          </button>
        </div>
      ) : null}

      {/* Panel de gestión interna (SOLO equipo BAM: Admin, PM, Especialista) */}
      {permisos.esEquipoBam && permisos.puedeCambiarEstado ? (
        <section className="bg-white rounded-3xl border border-bam-line p-5 sm:p-6 shadow-sm space-y-5">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-bam-petrol">
            Gestión operativa BAM
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="gestion-estado" className="block text-xs font-bold text-slate-600 mb-1">Estado</label>
              <select
                id="gestion-estado"
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-bold text-bam-petrol"
              >
                {Object.entries(ESTADOS_INCIDENCIA)
                  .filter(([k]) => k !== "cancelada" && permisos.estadosPermitidos.includes(k))
                  .map(([k, info]) => (
                    <option key={k} value={k}>{info.label}</option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="gestion-prioridad" className="block text-xs font-bold text-slate-600 mb-1">Prioridad</label>
              <select
                id="gestion-prioridad"
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-bold text-bam-petrol"
              >
                {CLAVES_PRIORIDAD.map((p) => (
                  <option key={p} value={p}>{PRIORIDADES_TICKET[p].label}</option>
                ))}
              </select>
            </div>

            {permisos.puedeAsignar ? (
              <>
                <div>
                  <label htmlFor="gestion-due" className="block text-xs font-bold text-slate-600 mb-1">Fecha compromiso</label>
                  <input
                    id="gestion-due"
                    type="date"
                    value={fechaCompromiso}
                    onChange={(e) => setFechaCompromiso(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
                  />
                </div>

                <div>
                  <label htmlFor="gestion-equipo" className="block text-xs font-bold text-slate-600 mb-1">Departamento / Equipo</label>
                  <select
                    id="gestion-equipo"
                    value={equipoId}
                    onChange={(e) => setEquipoId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
                  >
                    <option value="">Sin equipo</option>
                    {equipos.map((eq) => (
                      <option key={eq.id} value={eq.id}>{eq.nombre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="gestion-persona" className="block text-xs font-bold text-slate-600 mb-1">Especialista asignado</label>
                  <select
                    id="gestion-persona"
                    value={asignadoId}
                    onChange={(e) => setAsignadoId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
                  >
                    <option value="">Sin asignar</option>
                    {personas.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="gestion-cliente" className="block text-xs font-bold text-slate-600 mb-1">Cliente dueño del ticket</label>
                  <select
                    id="gestion-cliente"
                    value={clienteId}
                    onChange={(e) => setClienteId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
                  >
                    <option value="">Sin cliente vinculado</option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}{c.empresa ? ` (${c.empresa})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={guardandoMeta}
              onClick={() => { void guardarGestion(); }}
              className="min-h-[44px] px-5 rounded-xl bg-bam-petrol hover:bg-bam-petrolMid text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {guardandoMeta ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
              {guardandoMeta ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>

          <div className="pt-4 border-t border-bam-line space-y-3">
            <MediaUploader
              value={nuevosEntregables}
              onChange={setNuevosEntregables}
              maxFiles={8}
              permitirDocumentos
              label="Subir entregables al ticket"
              helperText="Imágenes, video, PDF, ZIP u Office visibles para el cliente"
            />
            {nuevosEntregables.length > 0 ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={guardandoEntregables}
                  onClick={() => { void guardarEntregables(); }}
                  className="min-h-[40px] px-4 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Paperclip size={14} aria-hidden="true" />
                  {guardandoEntregables ? "Adjuntando…" : `Adjuntar ${nuevosEntregables.length} archivo(s)`}
                </button>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Hilo de conversación y actividad */}
      <section className="bg-white rounded-3xl border border-bam-line p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-bam-petrol flex items-center gap-2">
            <MessageSquare size={18} aria-hidden="true" />
            Seguimiento y conversación ({comentarios.length})
          </h2>
        </div>

        {comentarios.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            Aún no hay mensajes en este ticket. Escribe el primer comentario abajo.
          </p>
        ) : (
          <ul className="space-y-3">
            {comentarios.map((c) => {
              const esInterna = c.visibility === "internal";
              return (
                <li
                  key={c.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    esInterna
                      ? "bg-[#FEF6E4] border-[#F3CF85]"
                      : c.actorRol === "cliente"
                        ? "bg-white border-bam-line"
                        : "bg-[#EFF4F7]/70 border-[#B5CEDC]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <strong className="text-bam-petrol font-extrabold">{c.actorNombre}</strong>
                      {esInterna ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-bam-petrol text-[#FBBF48] text-[10px] font-extrabold uppercase">
                          <Lock size={10} aria-hidden="true" /> Nota interna BAM
                        </span>
                      ) : c.actorRol === "cliente" ? (
                        <span className="px-2 py-0.5 rounded-md bg-bam-paper border border-bam-line text-slate-600 text-[10px] font-bold uppercase">
                          Cliente
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-bam-petrol text-white text-[10px] font-bold uppercase">
                          Equipo BAM
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500">{fechaHora(c.createdAt)}</span>
                  </div>

                  {c.note ? <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{c.note}</p> : null}

                  {c.attachments.length > 0 ? (
                    <MediaGallery media={c.attachments} title="Adjuntos del mensaje" />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {/* Formulario de nuevo comentario */}
        <form onSubmit={(e) => { void enviarComentario(e); }} className="pt-4 border-t border-bam-line space-y-3">
          {permisos.puedeComentarInterno ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibilidad("public")}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer transition-colors ${
                  visibilidad === "public"
                    ? "bg-bam-petrol text-white border-bam-petrol"
                    : "bg-white text-slate-600 border-bam-line"
                }`}
              >
                Respuesta visible al cliente
              </button>
              <button
                type="button"
                onClick={() => setVisibilidad("internal")}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  visibilidad === "internal"
                    ? "bg-[#FEF6E4] text-bam-flameDark border-[#F07F12]"
                    : "bg-white text-slate-600 border-bam-line"
                }`}
              >
                <Lock size={12} aria-hidden="true" /> Nota interna (oculta al cliente)
              </button>
            </div>
          ) : null}

          <textarea
            rows={3}
            maxLength={2000}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder={
              visibilidad === "internal" && permisos.puedeComentarInterno
                ? "Escribe una nota interna para el equipo BAM (el cliente nunca la verá)…"
                : "Escribe una actualización, duda o comentario…"
            }
            className={`w-full px-4 py-3 rounded-2xl border text-sm text-bam-petrol outline-none ${
              visibilidad === "internal" && permisos.puedeComentarInterno
                ? "bg-[#FEF6E4]/60 border-[#F3CF85] focus:border-[#F07F12]"
                : "bg-bam-paper/60 border-bam-line focus:bg-white focus:border-bam-petrol"
            }`}
          />

          <MediaUploader
            value={adjuntosComentario}
            onChange={setAdjuntosComentario}
            maxFiles={4}
            permitirDocumentos
            label="Adjuntar archivo al comentario (opcional)"
            helperText="Imágenes, videos, PDF, ZIP u Office"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={enviandoComentario}
              className="min-h-[44px] px-5 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {enviandoComentario ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              {enviandoComentario
                ? "Enviando…"
                : visibilidad === "internal" && permisos.puedeComentarInterno
                  ? "Guardar nota interna"
                  : "Enviar comentario"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
