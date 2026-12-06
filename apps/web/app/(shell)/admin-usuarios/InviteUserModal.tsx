"use client";

import { useState } from "react";
import { Building2, Check, Copy, Link2, Loader2, Mail, MessageSquare, Phone, Send, ShieldCheck, User, X } from "lucide-react";

import { PredictiveCombobox } from "@/components/PredictiveCombobox";

import { inviteUserAction } from "./actions";

interface RoleOption {
  id: string;
  key?: string;
  name: string;
}

export function InviteUserModal({
  roles,
  municipioFijo = null,
  sedes = []
}: {
  roles: RoleOption[];
  municipioFijo?: string | null;
  /** Solo para el administrador maestro: sedes posibles de un nuevo administrador. */
  sedes?: readonly string[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [created, setCreated] = useState<{
    token: string;
    email: string;
    displayName: string;
    roleName: string;
    expiresAt: string;
  } | null>(null);

  const defaultRoleId =
    roles.find((r) => r.key === "cliente" || r.name.toLowerCase().includes("cliente"))?.id ?? roles[0]?.id;

  const inviteUrl =
    created && typeof window !== "undefined"
      ? `${window.location.origin}/register?token=${encodeURIComponent(created.token)}`
      : created
        ? `/register?token=${encodeURIComponent(created.token)}`
        : "";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    try {
      const r = await inviteUserAction(formData);
      if (r.ok) {
        setCreated({
          token: r.token,
          email: r.email,
          displayName: r.displayName,
          roleName: r.roleName,
          expiresAt: r.expiresAt
        });
      } else {
        setError(r.error);
      }
    } catch {
      setError("No se pudo crear la invitación. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!inviteUrl) return;
    void navigator.clipboard?.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  function handleClose() {
    setIsOpen(false);
    setCreated(null);
    setError("");
    setCopied(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setCreated(null);
          setIsOpen(true);
        }}
        className="flex items-center gap-2 bg-bam-crimson hover:bg-bam-crimsonDark text-white font-bold py-2.5 px-4 rounded-xl text-sm transition-all shadow-sm hover:shadow active:scale-95 cursor-pointer"
      >
        <Send size={17} />
        Invitar usuario
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm" onClick={handleClose}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden border border-bam-line" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-bam-line bg-bam-paper shrink-0">
              <div className="flex items-center gap-2.5 font-extrabold text-bam-petrol text-base sm:text-lg">
                <div className="p-2 bg-bam-petrol text-[#FBBF48] rounded-xl">
                  <Link2 size={18} />
                </div>
                {created ? "Enlace de invitación listo" : "Invitar a BAM NEXUS"}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-10 h-10 shrink-0 rounded-full bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Cerrar ventana"
              >
                <X size={18} />
              </button>
            </div>

            {created ? (
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 space-y-1">
                  <p className="font-extrabold">Invitación personal creada para {created.displayName}</p>
                  <p className="text-xs text-emerald-800">
                    Correo: <strong>{created.email}</strong> · Rol: <strong>{created.roleName}</strong>
                  </p>
                  <p className="text-xs text-emerald-700">
                    Vigencia de un solo uso hasta el{" "}
                    {new Date(created.expiresAt).toLocaleDateString("es-MX", { dateStyle: "medium" })}.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Enlace único de activación
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={inviteUrl}
                      className="w-full p-2.5 bg-bam-paper border border-bam-line rounded-xl text-xs font-mono text-bam-petrol select-all"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                        copied ? "bg-emerald-600 text-white" : "bg-bam-petrol hover:bg-bam-petrolMid text-white"
                      }`}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Por seguridad el enlace completo solo se muestra una vez. Si se pierde, puedes revocarlo y emitir uno nuevo.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Hola ${created.displayName}, te invito a activar tu acceso a BAM NEXUS (${created.roleName}) con este enlace único:\n${inviteUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 bg-[#1C6B4D] hover:bg-[#15533b] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2"
                  >
                    <MessageSquare size={16} />
                    Enviar invitación por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full py-2.5 border border-bam-line rounded-xl text-xs font-bold text-bam-petrol hover:bg-bam-paper cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => { void handleSubmit(e); }} className="p-5 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1">
                {error && (
                  <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed">
                  Genera un enlace único de activación (vigente 7 días). El usuario definirá su propia contraseña y quedará activo con el rol elegido.
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Nombre completo *
                  </label>
                  <div className="relative">
                    <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="displayName"
                      required
                      maxLength={120}
                      placeholder="Ej. Laura Méndez"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-bam-paper border border-bam-line rounded-xl text-sm text-bam-petrol focus:bg-white focus:border-bam-petrol outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Correo electrónico *
                  </label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      name="email"
                      required
                      maxLength={160}
                      placeholder="cliente@empresa.com"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-bam-paper border border-bam-line rounded-xl text-sm text-bam-petrol focus:bg-white focus:border-bam-petrol outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Empresa / Marca (opcional)
                  </label>
                  <div className="relative">
                    <Building2 size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="companyName"
                      maxLength={120}
                      placeholder="Ej. Cafetería Sol, Grupo Norte..."
                      className="w-full pl-10 pr-3.5 py-2.5 bg-bam-paper border border-bam-line rounded-xl text-sm text-bam-petrol focus:bg-white focus:border-bam-petrol outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Teléfono (opcional)
                  </label>
                  <div className="relative">
                    <Phone size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      name="phone"
                      inputMode="tel"
                      maxLength={20}
                      placeholder="33 1122 3344"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-bam-paper border border-bam-line rounded-xl text-sm text-bam-petrol focus:bg-white focus:border-bam-petrol outline-none"
                    />
                  </div>
                </div>

                <div>
                  <PredictiveCombobox
                    name="roleId"
                    label="Rol en BAM NEXUS"
                    required
                    allowCustom={false}
                    placeholder="Selecciona rol (Cliente, Especialista, PM...)"
                    defaultValue={defaultRoleId}
                    options={roles.map((r) => ({
                      value: r.id,
                      label: r.name,
                      badge: r.key === "cliente" ? "Portal cliente" : r.key === "pm" || r.key === "especialista" ? "Equipo BAM" : "Acceso"
                    }))}
                    icon={<ShieldCheck size={14} className="text-bam-petrol" />}
                  />
                </div>

                {municipioFijo ? (
                  <input type="hidden" name="municipality" value={municipioFijo} />
                ) : sedes.length > 0 ? (
                  <div>
                    <label htmlFor="sede-invitacion" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                      Sede (solo para administradores)
                    </label>
                    <select
                      id="sede-invitacion"
                      name="municipality"
                      defaultValue=""
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-bam-paper border border-bam-line rounded-xl text-sm text-bam-petrol focus:bg-white focus:border-bam-petrol outline-none"
                    >
                      <option value="">Sin sede</option>
                      {sedes.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-xs text-slate-600">Un administrador necesita sede para poder activar su cuenta.</p>
                  </div>
                ) : null}

                <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-bam-line">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl border border-bam-line text-sm font-bold text-slate-700 hover:bg-bam-paper cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-bam-crimson hover:bg-bam-crimsonDark text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    {loading ? "Generando…" : "Crear invitación"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
