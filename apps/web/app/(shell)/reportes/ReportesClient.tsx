"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, Calendar, CheckCircle, ChevronRight, FileText, Sparkles, UserCheck, Users } from "lucide-react";

import { MediaUploader, type MediaFile } from "@/components/MediaUploader";
import { PredictiveCombobox } from "@/components/PredictiveCombobox";
import { CLAVES_PRIORIDAD, OPCIONES_CATEGORIA, PRIORIDADES_TICKET, type PrioridadTicket } from "@/lib/categorias-incidencia";
import { enviarOEncolar, nuevaClave, TEXTO_DE_ESPERA } from "@/lib/cola-de-envios";
import type { ClienteActivo } from "@/lib/tickets-detalle";

export default function ReportesClient({
  users,
  teams = [],
  clientes = [],
  usuarioActualId,
  pedidosEsperan = false
}: {
  users: Array<{ id: string; displayName: string; email: string }>;
  teams?: Array<{ id: string; name: string; zone: string | null; memberCount: number }>;
  clientes?: ClienteActivo[];
  usuarioActualId: string;
  /** El especialista con «Abre pedidos» pero sin «Acepta sus propios pedidos»: lo suyo entra «por aceptar». */
  pedidosEsperan?: boolean;
}) {
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [porAceptar, setPorAceptar] = useState(false);
  const [enEspera, setEnEspera] = useState<string | null>(null);
  const [clave, setClave] = useState(() => nuevaClave());
  const [saving, setSaving] = useState(false);
  const [adjuntos, setAdjuntos] = useState<MediaFile[]>([]);

  const [form, setForm] = useState({
    title: "",
    category: "diseno",
    priority: "media" as PrioridadTicket,
    description: "",
    clientUserId: "",
    assignedToUserId: "",
    assignedTeamId: "",
    dueAt: ""
  });

  const categoryOptions = OPCIONES_CATEGORIA.map((o) => ({ value: o.value, label: o.label, badge: "" }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSuccess(false);
    setCreatedId(null);
    setEnEspera(null);
    if (!categoryOptions.some((option) => option.value === form.category)) {
      setError("Selecciona un departamento de la lista.");
      return;
    }

    setSaving(true);
    try {
      const r = await enviarOEncolar({
        clave,
        tipo: "incidencia",
        url: "/api/incidencias",
        descripcion: `Ticket: ${form.title.trim() || "sin título"}`,
        usuarioId: usuarioActualId,
        cuerpo: {
          clientRequestId: clave,
          title: form.title,
          description: form.description,
          category: form.category,
          priority: form.priority,
          clientUserId: form.clientUserId || undefined,
          assignedToUserId: form.assignedToUserId || undefined,
          assignedTeamId: form.assignedTeamId || undefined,
          dueAt: form.dueAt ? new Date(`${form.dueAt}T18:00:00`).toISOString() : undefined,
          mediaUrls: adjuntos
        }
      });

      if (r.estado === "enviado" || r.estado === "encolado") {
        if (r.estado === "enviado") {
          setSuccess(true);
          const datos = (r as { datos?: { id?: string; status?: string } }).datos;
          if (datos?.id) setCreatedId(datos.id);
          // Lo dice el servidor, no la pantalla: quien no acepta lo suyo lo deja «por aceptar».
          setPorAceptar(datos?.status === "pendiente");
        } else {
          setEnEspera(TEXTO_DE_ESPERA[r.motivo]);
        }
        setClave(nuevaClave());
        setAdjuntos([]);
        setForm({
          title: "",
          category: "diseno",
          priority: "media",
          description: "",
          clientUserId: "",
          assignedToUserId: "",
          assignedTeamId: "",
          dueAt: ""
        });
      } else {
        setError(`${r.error} Tus datos siguen aquí.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const userOptions = users.map((u) => ({
    value: u.id,
    label: u.displayName,
    badge: "Equipo BAM"
  }));

  const teamOptions = teams.map((t) => ({
    value: t.id,
    label: t.name,
    ...(t.zone ? { sublabel: t.zone } : {}),
    badge: t.memberCount > 0 ? `${t.memberCount} integrantes` : "Sin integrantes"
  }));

  const clientOptions = clientes.map((c) => ({
    value: c.id,
    label: c.nombre,
    sublabel: c.empresa || c.email,
    badge: "Cliente"
  }));

  return (
    <div className="workspace-page incident-page p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <div className="workspace-hero flex items-center gap-4">
        <div className="w-12 h-12 bg-white/10 border border-[#FBBF48]/40 text-[#FBBF48] rounded-2xl flex items-center justify-center shadow-sm shrink-0">
          <FileText size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white flex flex-wrap items-center gap-2">
            Nuevo ticket BAM
            <span className="text-xs bg-white/10 border border-[#FBBF48]/35 text-[#FBBF48] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles size={12} /> Alta interna
            </span>
          </h1>
          <p className="text-sm text-[#EAE2B7]">Registra un pedido para un cliente o tarea interna, asigna departamento y fija fecha compromiso.</p>
        </div>
      </div>

      {pedidosEsperan && !success && (
        <p className="p-4 bg-[#EAE2B7]/40 border border-bam-line text-bam-petrol text-sm rounded-2xl">
          Los pedidos que abras entran <strong>«por aceptar»</strong>: administración o un PM los revisa antes de que se trabajen.
        </p>
      )}
      {enEspera && (
        <div role="status" className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl flex items-center gap-3">
          <AlertTriangle className="text-amber-600 shrink-0" size={20} />
          <div>
            <p className="font-bold">El ticket está guardado en este dispositivo</p>
            <p className="text-sm">{enEspera}</p>
          </div>
        </div>
      )}
      {success && (
        <div role="status" className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle className="text-emerald-600 shrink-0" size={20} />
            <div>
              <p className="font-bold">{porAceptar ? "¡Pedido enviado!" : "¡Ticket creado correctamente!"}</p>
              <p className="text-sm">
                {porAceptar
                  ? "Queda «por aceptar»: administración o un PM lo revisa antes de que se trabaje."
                  : "Ya está disponible en la bandeja de BAM."}
              </p>
            </div>
          </div>
          <Link
            href={createdId ? `/tickets/${createdId}` : "/admin-incidencias"}
            className="px-4 py-2 rounded-xl bg-bam-petrol text-white text-xs font-extrabold"
          >
            {createdId ? "Abrir ticket →" : "Ir a bandeja →"}
          </Link>
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-bam-line p-6 md:p-8">
        <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-6">
          <section>
            <div className="flex items-center gap-2 mb-4 border-b border-bam-line pb-2">
              <FileText className="text-bam-crimson" size={18} />
              <h2 className="text-lg font-bold text-bam-petrol">1. Detalle del ticket</h2>
            </div>

            {/* Un solo control para el departamento (Fase 4 del plan de limpieza): antes había botones y,
                más abajo, una lista «Categoría / Departamento» que decía lo mismo. */}
            <fieldset className="mb-5">
              <legend className="text-sm font-semibold text-slate-600 mb-3">Departamento *</legend>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {categoryOptions.map((c) => (
                  <button
                    type="button"
                    key={c.value}
                    aria-pressed={form.category === c.value}
                    onClick={() => setForm((prev) => ({ ...prev, category: c.value }))}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                      form.category === c.value
                        ? "bg-bam-petrol text-white border-bam-petrol shadow-sm"
                        : "bg-bam-paper text-bam-petrol border-bam-line hover:border-bam-petrol/40"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label htmlFor="incident-title" className="block text-xs font-bold text-bam-petrol uppercase tracking-wider mb-1.5">
                  Título del ticket *
                </label>
                <input
                  id="incident-title"
                  type="text"
                  required
                  maxLength={200}
                  placeholder="Ej. Rediseño de identidad para campaña de lanzamiento"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full p-3 bg-bam-paper/60 border border-bam-line rounded-xl focus:bg-white focus:border-bam-petrol outline-none text-bam-petrol text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="incident-priority" className="block text-xs font-bold text-bam-petrol uppercase tracking-wider mb-1.5">
                  Prioridad
                </label>
                <select
                  id="incident-priority"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as PrioridadTicket })}
                  className="w-full p-3 bg-white border border-bam-line rounded-xl text-sm font-semibold text-bam-petrol"
                >
                  {CLAVES_PRIORIDAD.map((p) => (
                    <option key={p} value={p}>{PRIORIDADES_TICKET[p].label}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="incident-description" className="block text-xs font-bold text-bam-petrol uppercase tracking-wider mb-1.5">
                  Brief / Descripción completa *
                </label>
                <textarea
                  id="incident-description"
                  required
                  rows={4}
                  maxLength={4000}
                  placeholder="Describe objetivos, entregables esperados, accesos y criterios de aceptación."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-3 bg-bam-paper/60 border border-bam-line rounded-xl focus:bg-white focus:border-bam-petrol outline-none text-bam-petrol text-sm font-medium"
                />
              </div>

              <div className="md:col-span-2">
                <MediaUploader
                  value={adjuntos}
                  onChange={setAdjuntos}
                  maxFiles={8}
                  permitirDocumentos
                  label="Insumos o archivos iniciales (opcional)"
                  helperText="Imágenes, videos, PDF, ZIP u Office"
                />
              </div>
            </div>
          </section>

          <details className="optional-fields" open>
            <summary>Cliente, asignación y entrega <span>Opcional</span></summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-5">
              {clientOptions.length > 0 ? (
                <div className="md:col-span-2">
                  <PredictiveCombobox
                    label="Cliente dueño del pedido"
                    allowCustom={false}
                    placeholder="Buscar cliente por nombre o empresa…"
                    value={form.clientUserId}
                    onChange={(val) => setForm({ ...form, clientUserId: val })}
                    options={clientOptions}
                    icon={<Building2 size={13} className="text-bam-flameDark" />}
                    helperText="Si eliges un cliente, el pedido aparece en su «Mis pedidos» y puede seguir su avance."
                  />
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-bold text-bam-petrol uppercase tracking-wider mb-1.5">
                  <span className="inline-flex items-center gap-1"><Calendar size={12} /> Fecha compromiso</span>
                </label>
                <input
                  type="date"
                  value={form.dueAt}
                  onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                  className="w-full p-3 bg-bam-paper/60 border border-bam-line rounded-xl text-sm font-semibold text-bam-petrol"
                />
              </div>

              <div className="md:col-span-2">
                <PredictiveCombobox
                  label="Equipo responsable"
                  allowCustom={false}
                  placeholder="Buscar equipo BAM…"
                  value={form.assignedTeamId}
                  onChange={(val) => setForm({ ...form, assignedTeamId: val })}
                  options={teamOptions}
                  icon={<Users size={13} className="text-bam-petrol" />}
                  helperText="El equipo responde por el ticket aunque cambie el especialista asignado."
                />
              </div>

              <div className="md:col-span-2">
                <PredictiveCombobox
                  label="Especialista responsable"
                  allowCustom={false}
                  placeholder="Busca por nombre…"
                  value={form.assignedToUserId}
                  onChange={(val) => setForm({ ...form, assignedToUserId: val })}
                  options={userOptions}
                  icon={<UserCheck size={13} className="text-bam-petrol" />}
                />
              </div>
            </div>
          </details>

          {error && <div role="alert" className="form-error">{error}</div>}

          <div className="form-savebar">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-3 w-full md:w-auto bg-bam-crimson hover:bg-bam-crimsonDark disabled:opacity-50 text-white font-bold py-4 px-10 rounded-2xl transition-all shadow-md text-base cursor-pointer"
            >
              {saving ? "Creando ticket…" : "Crear ticket"} <ChevronRight size={20} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
