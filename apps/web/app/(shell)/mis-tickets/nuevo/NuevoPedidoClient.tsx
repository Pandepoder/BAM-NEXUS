"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Calendar, FilePlus2, Link2, Loader2, Send } from "lucide-react";

import { MediaUploader, type MediaFile } from "@/components/MediaUploader";
import { avisar } from "@/lib/avisos";
import {
  CATEGORIAS_INCIDENCIA,
  CLAVES_PRIORIDAD,
  OPCIONES_CATEGORIA,
  PRIORIDADES_TICKET,
  type PrioridadTicket
} from "@/lib/categorias-incidencia";
import { celebrar } from "@/lib/celebraciones";
import { nuevaClave } from "@/lib/cola-de-envios";

/** Lo que admite la API en la descripción (`campos-incidencia.ts`). */
const LARGO_DESCRIPCION = 4000;

export function NuevoPedidoClient({
  usuarioId: _usuarioId,
  categoriaInicial = "diseno",
  relacionado = null
}: {
  usuarioId: string;
  categoriaInicial?: string;
  /** El pedido del que sale este («¿Volvió a fallar?»); va como última línea de la descripción. */
  relacionado?: { id: string; folio: string | null; titulo: string } | null;
}) {
  const router = useRouter();
  const referencia = relacionado ? `Sale del pedido ${relacionado.folio ?? "anterior"}: «${relacionado.titulo}».` : "";
  const [categoria, setCategoria] = useState(categoriaInicial);
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [prioridad, setPrioridad] = useState<PrioridadTicket>("media");
  const [fechaDeseada, setFechaDeseada] = useState("");
  const [adjuntos, setAdjuntos] = useState<MediaFile[]>([]);
  const [clave] = useState(() => nuevaClave());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError("");

    if (!titulo.trim() || !descripcion.trim()) {
      setError("Escribe el título y describe lo que necesitas para que BAM pueda atender tu pedido.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch("/api/incidencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequestId: clave,
          title: titulo.trim(),
          description: referencia ? `${descripcion.trim()}

${referencia}` : descripcion.trim(),
          category: categoria,
          priority: prioridad,
          dueAt: fechaDeseada ? new Date(`${fechaDeseada}T18:00:00`).toISOString() : null,
          mediaUrls: adjuntos
        })
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "No se pudo registrar tu pedido. Intenta de nuevo.");
        return;
      }
      celebrar({ tipo: "otro", titulo: "Pedido enviado a BAM" });
      avisar("Tu pedido quedó registrado. El equipo de BAM lo revisará pronto.", "exito");
      router.push(data.id ? `/tickets/${data.id}` : "/mis-tickets");
      router.refresh();
    } catch {
      setError("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="workspace-page max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/mis-tickets"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-bam-petrol hover:text-bam-crimson"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Volver a Mis pedidos
        </Link>
      </div>

      <header className="workspace-hero rounded-3xl p-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-[#FBBF48]/40 text-[#FBBF48] flex items-center justify-center shrink-0">
          <FilePlus2 size={24} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Nuevo pedido</h1>
          <p className="text-sm text-[#EAE2B7] mt-0.5">
            Elige el departamento de BAM, describe tu solicitud y adjunta referencias o archivos.
          </p>
        </div>
      </header>

      <form onSubmit={(e) => { void enviar(e); }} className="bg-white rounded-3xl border border-bam-line p-5 sm:p-7 shadow-sm space-y-6">
        {error ? (
          <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-start gap-2.5">
            <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {relacionado ? (
          <div className="p-4 rounded-2xl bg-bam-paper border border-bam-line text-sm text-bam-petrol flex items-start gap-2.5">
            <Link2 size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Este pedido sale de{" "}
              <Link href={`/tickets/${relacionado.id}`} className="font-extrabold underline underline-offset-2">
                {relacionado.folio ?? "un pedido anterior"}
              </Link>
              . Al final de tu descripción se agrega: <span className="font-semibold">{referencia}</span>
            </p>
          </div>
        ) : null}

        {/* 1. Departamento BAM */}
        <div className="space-y-2.5">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol">
            1. ¿Qué departamento de BAM necesitas? *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {OPCIONES_CATEGORIA.map((op) => {
              const info = CATEGORIAS_INCIDENCIA[op.value];
              const activo = categoria === op.value;
              return (
                <button
                  key={op.value}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setCategoria(op.value)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    activo
                      ? "bg-[#FAF5E8] border-bam-petrol ring-1 ring-bam-petrol shadow-sm"
                      : "bg-bam-paper/60 border-bam-line hover:bg-bam-paper"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-bam-petrol">{op.label}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: info?.color ?? "#0C3148" }}
                      aria-hidden="true"
                    />
                  </div>
                  {op.descripcion ? (
                    <p className="text-xs text-slate-600 mt-1 leading-snug">{op.descripcion}</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Título y Brief */}
        <div className="space-y-4">
          <div>
            <label htmlFor="ticket-title" className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol mb-1.5">
              2. Título del pedido *
            </label>
            <input
              id="ticket-title"
              type="text"
              required
              maxLength={200}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Diseño de catálogo digital de temporada o ajuste en landing web"
              className="w-full px-4 py-3 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm font-semibold text-bam-petrol outline-none"
            />
          </div>

          <div>
            <label htmlFor="ticket-desc" className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol mb-1.5">
              3. Detalle / Brief *
            </label>
            <textarea
              id="ticket-desc"
              required
              rows={5}
              maxLength={referencia ? LARGO_DESCRIPCION - referencia.length - 2 : LARGO_DESCRIPCION}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Cuéntanos objetivos, medidas, textos, accesos o cualquier detalle clave para entregarlo perfecto a la primera."
              className="w-full px-4 py-3 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm text-bam-petrol outline-none"
            />
          </div>
        </div>

        {/* 3. Prioridad y Fecha ideal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol mb-1.5">
              Prioridad
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CLAVES_PRIORIDAD.map((p) => {
                const info = PRIORIDADES_TICKET[p];
                const activo = prioridad === p;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => setPrioridad(p)}
                    className="min-h-[42px] px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-all"
                    style={
                      activo
                        ? { background: info.bg, color: info.color, borderColor: info.color, boxShadow: `inset 0 0 0 1px ${info.color}` }
                        : { background: "#fff", color: "#526575", borderColor: "#E2DDD0" }
                    }
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="ticket-due" className="block text-xs font-extrabold uppercase tracking-wider text-bam-petrol mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} aria-hidden="true" /> Fecha ideal de entrega (opcional)
              </span>
            </label>
            <input
              id="ticket-due"
              type="date"
              value={fechaDeseada}
              onChange={(e) => setFechaDeseada(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-bam-line bg-bam-paper/60 focus:bg-white focus:border-bam-petrol text-sm font-semibold text-bam-petrol outline-none"
            />
          </div>
        </div>

        {/* 4. Adjuntos */}
        <div>
          <MediaUploader
            value={adjuntos}
            onChange={setAdjuntos}
            maxFiles={8}
            permitirDocumentos
            label="4. Referencias o insumos (opcional)"
            helperText="Fotos, videos, PDF, ZIP o documentos Office"
          />
        </div>

        <div className="pt-4 border-t border-bam-line flex flex-col sm:flex-row justify-end gap-3">
          <Link
            href="/mis-tickets"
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
            {enviando ? "Enviando pedido…" : "Enviar pedido a BAM"}
          </button>
        </div>
      </form>
    </div>
  );
}
