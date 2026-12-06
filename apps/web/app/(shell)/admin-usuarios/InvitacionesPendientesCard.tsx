"use client";

import { useState } from "react";
import { Building2, Clock, Link2, Loader2, Trash2 } from "lucide-react";

import { avisar } from "@/lib/avisos";
import type { InvitacionPendiente } from "@/lib/invitaciones";

import { revokeInvitationAction } from "./actions";

export function InvitacionesPendientesCard({ invitaciones }: { invitaciones: InvitacionPendiente[] }) {
  const [revocandoId, setRevocandoId] = useState<string | null>(null);

  if (invitaciones.length === 0) return null;

  async function revocar(inv: InvitacionPendiente) {
    if (!window.confirm(`¿Revocar la invitación de ${inv.displayName} (${inv.email})? El enlace dejará de funcionar de inmediato.`)) {
      return;
    }
    setRevocandoId(inv.id);
    try {
      const r = await revokeInvitationAction(inv.id);
      if (r.ok) avisar("Invitación revocada.", "exito");
      else avisar(r.error);
    } finally {
      setRevocandoId(null);
    }
  }

  return (
    <section className="bg-white border border-bam-line rounded-2xl p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#FEF6E4] text-bam-flameDark">
            <Link2 size={18} />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-bam-petrol">
              Invitaciones vigentes ({invitaciones.length})
            </h2>
            <p className="text-xs text-slate-500">
              Enlaces únicos pendientes de activación por el invitado.
            </p>
          </div>
        </div>
      </div>

      <ul className="divide-y divide-bam-line/70">
        {invitaciones.map((inv) => (
          <li key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-sm text-bam-petrol truncate">{inv.displayName}</p>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#EFF4F7] text-bam-petrol border border-[#B5CEDC]">
                  {inv.roleName}
                </span>
                {inv.companyName ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-bam-paper text-slate-700 border border-bam-line">
                    <Building2 size={11} /> {inv.companyName}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                <span>{inv.email}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} /> Vence {new Date(inv.expiresAt).toLocaleDateString("es-MX", { dateStyle: "medium" })}
                </span>
              </p>
            </div>

            <button
              type="button"
              disabled={revocandoId === inv.id}
              onClick={() => { void revocar(inv); }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
            >
              {revocandoId === inv.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Revocar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
