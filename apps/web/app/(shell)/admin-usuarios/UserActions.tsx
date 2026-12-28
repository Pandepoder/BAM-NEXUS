"use client";

import { useState } from "react";
import { MoreVertical, Ban, Edit2, Check, KeyRound, UserCheck, X, Loader2, LogOut, Trash2, ShieldCheck } from "lucide-react";
import {
  deactivateUserAction,
  activateUserAction,
  updateUserAction,
  resetUserPasswordAction,
  closeSessionsAction,
  deleteUserWithoutDataAction,
  updatePermissionsAction
} from "./actions";
import { GuardaFoco } from "@tonala/ui";
import { avisar } from "@/lib/avisos";
import type { InterruptoresDeLaFila } from "@/lib/usuarios-consulta";

type ClaveDePermiso = keyof InterruptoresDeLaFila;

/**
 * Los permisos extra que da administración (Fase 4 del plan de limpieza), con las palabras de la pantalla.
 * Cada uno existe para un rol: el de equipos, para PM; los de pedidos, para especialista.
 */
const PERMISOS: ReadonlyArray<{ clave: ClaveDePermiso; rol: string; nombre: string; corto: string; explica: string }> = [
  {
    clave: "editaEquipos",
    rol: "pm",
    nombre: "Edita equipos",
    corto: "Edita equipos",
    explica: "Crea equipos, cambia su líder y suma o quita integrantes. Borrar un equipo sigue siendo de administración."
  },
  {
    clave: "abrePedidos",
    rol: "especialista",
    nombre: "Abre pedidos y registra actividades",
    corto: "Abre pedidos",
    explica: "Abre pedidos a nombre de BAM, registra actividades en la Agenda y los asigna. Sus pedidos esperan a que BAM los acepte."
  },
  {
    clave: "aceptaSusPedidos",
    rol: "especialista",
    nombre: "Acepta sus propios pedidos",
    corto: "Acepta los suyos",
    explica: "Los pedidos que abre empiezan aceptados, sin esperar a administración o a un PM. Necesita el permiso de abrir pedidos."
  }
];

/** Los permisos encendidos que cuentan con el rol de hoy, con su nombre corto (para la tabla). */
export function permisosVisibles(roleKey: string, permisos: InterruptoresDeLaFila): string[] {
  return PERMISOS.filter((p) => p.rol === roleKey && permisos[p.clave] && (p.clave !== "aceptaSusPedidos" || permisos.abrePedidos)).map((p) => p.corto);
}

/**
 * Las acciones sobre una cuenta que esta sesión gobierna. Con una sola sede (Fase 4 del plan de limpieza)
 * ya no se cambia a nadie de municipio. Las acciones devuelven el motivo cuando no se puede.
 */
export function UserActions({
  user,
  puedeEliminar = false
}: {
  user: { userId: string; displayName: string; status: string; roleKey: string; permisos: InterruptoresDeLaFila };
  puedeEliminar?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [newName, setNewName] = useState(user.displayName);
  const [editandoPermisos, setEditandoPermisos] = useState(false);
  const [permisos, setPermisos] = useState<InterruptoresDeLaFila>(user.permisos);
  const permisosDelRol = PERMISOS.filter((p) => p.rol === user.roleKey);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  /** Corre una acción y dice el motivo si no se pudo (o si falló la red). */
  const ejecutar = async (accion: () => Promise<{ ok: true; mensaje?: string } | { ok: false; error: string }>) => {
    setLoading(true);
    try {
      const r = await accion();
      if (!r.ok) avisar(r.error);
      else if (r.mensaje) avisar(r.mensaje, "exito");
      return r.ok;
    } catch {
      avisar("No se pudo completar. Revisa tu conexión e intenta de nuevo.");
      return false;
    } finally {
      setLoading(false);
      setIsOpen(false);
    }
  };

  const handleDeactivate = async () => {
    if (!confirm(`¿Dar de baja a ${user.displayName}? No podrá entrar y se cierran sus sesiones. No se borra nada de lo que registró.`)) return;
    await ejecutar(() => deactivateUserAction(user.userId));
  };

  const handleActivate = async () => {
    await ejecutar(() => activateUserAction(user.userId));
  };

  const handleCloseSessions = async () => {
    if (!confirm(`¿Cerrar todas las sesiones abiertas de ${user.displayName}? Tendrá que volver a entrar.`)) return;
    await ejecutar(() => closeSessionsAction(user.userId));
  };

  const handleDelete = async () => {
    if (!confirm(`¿Eliminar la cuenta de ${user.displayName}? Solo se puede si no tiene nada a su nombre; si tiene datos, se da de baja.`)) return;
    await ejecutar(() => deleteUserWithoutDataAction(user.userId));
  };

  const handleSaveName = async () => {
    const formData = new FormData();
    formData.append("userId", user.userId);
    formData.append("displayName", newName);
    if (await ejecutar(() => updateUserAction(formData))) setIsEditing(false);
  };

  const handleSavePermisos = async () => {
    const cambios = Object.fromEntries(permisosDelRol.map((p) => [p.clave, permisos[p.clave]]));
    if (await ejecutar(() => updatePermissionsAction(user.userId, cambios))) setEditandoPermisos(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const formData = new FormData();
    formData.append("userId", user.userId);
    formData.append("newPassword", newPassword);

    try {
      const r = await resetUserPasswordAction(formData);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setSuccess(r.mensaje ?? "Contraseña actualizada con éxito.");
      setTimeout(() => {
        setIsResettingPassword(false);
        setSuccess("");
        setNewPassword("");
      }, 1500);
    } catch {
      setError("No se pudo actualizar. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (isEditing) {
    return (
      <div className="flex items-center justify-end gap-2">
        <input 
          type="text" 
          value={newName} 
          onChange={(e) => setNewName(e.target.value)}
          className="border border-gray-200 rounded-md px-2 py-1 text-xs w-36 focus:ring-1 focus:ring-blue-500 outline-none"
          disabled={loading}
          autoFocus
        />
        <button onClick={handleSaveName} disabled={loading} className="text-emerald-600 p-1 hover:bg-emerald-50 rounded">
          <Check size={16} />
        </button>
        <button onClick={() => setIsEditing(false)} disabled={loading} className="text-gray-400 p-1 hover:bg-gray-100 rounded">
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="relative inline-block text-left">
        <button 
          onClick={() => setIsOpen(!isOpen)} 
          className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors text-gray-500 hover:text-gray-700"
          title="Acciones"
        >
          <MoreVertical size={18} />
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)}></div>
            <div className="origin-top-right absolute right-0 mt-1 w-52 rounded-xl shadow-lg bg-white ring-1 ring-black/5 focus:outline-none z-20 overflow-hidden border border-gray-100 divide-y divide-gray-50 animate-in fade-in zoom-in-95 duration-100">
              <GuardaFoco alCerrar={() => setIsOpen(false)} />
              <div className="py-1">
                <button
                  onClick={() => {
                    // Se parte de lo que muestra la fila ahora, no de lo que había al montar.
                    setNewName(user.displayName);
                    setIsEditing(true);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  <Edit2 size={14} className="mr-2.5 text-gray-400" /> Editar nombre
                </button>
                {permisosDelRol.length > 0 && (
                  <button
                    onClick={() => {
                      // Se parte de lo que muestra la fila ahora.
                      setPermisos(user.permisos);
                      setEditandoPermisos(true);
                      setIsOpen(false);
                    }}
                    className="w-full flex items-center px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                  >
                    <ShieldCheck size={14} className="mr-2.5 text-emerald-600" /> Permisos
                  </button>
                )}
                <button
                  onClick={() => { setIsResettingPassword(true); setIsOpen(false); }}
                  className="w-full flex items-center px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  <KeyRound size={14} className="mr-2.5 text-blue-500" /> Cambiar Contraseña
                </button>
                <button
                  onClick={() => { void handleCloseSessions(); }}
                  disabled={loading}
                  className="w-full flex items-center px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  <LogOut size={14} className="mr-2.5 text-gray-400" /> Cerrar sus sesiones
                </button>
              </div>

              <div className="py-1">
                {user.status === "active" ? (
                  <button
                    onClick={handleDeactivate}
                    disabled={loading}
                    className="w-full flex items-center px-4 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors font-medium"
                  >
                    <Ban size={14} className="mr-2.5 text-red-500" /> Desactivar Cuenta
                  </button>
                ) : (
                  <button
                    onClick={handleActivate}
                    disabled={loading}
                    className="w-full flex items-center px-4 py-2 text-xs text-emerald-600 hover:bg-emerald-50 transition-colors font-medium"
                  >
                    <UserCheck size={14} className="mr-2.5 text-emerald-500" /> Reactivar Cuenta
                  </button>
                )}
                {puedeEliminar && (
                  <button
                    onClick={() => { void handleDelete(); }}
                    disabled={loading}
                    className="w-full flex items-center px-4 py-2 text-xs text-red-700 hover:bg-red-50 transition-colors font-medium"
                  >
                    <Trash2 size={14} className="mr-2.5 text-red-500" /> Eliminar (solo sin datos)
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Permisos extra: solo los del rol de la persona. */}
      {editandoPermisos && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm" onClick={() => setEditandoPermisos(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`permisos-${user.userId}`}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden border border-gray-100 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <GuardaFoco alCerrar={() => setEditandoPermisos(false)} />
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100 bg-gray-50/50 shrink-0">
              <h2 id={`permisos-${user.userId}`} className="flex items-center gap-2 font-bold text-gray-900 text-sm">
                <ShieldCheck size={18} className="text-emerald-600" />
                Permisos de {user.displayName}
              </h2>
              <button
                type="button"
                onClick={() => setEditandoPermisos(false)}
                className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto overscroll-contain flex-1">
              <p className="text-xs text-gray-600">
                Solo administración los da, y nacen apagados. Liderar un equipo no da ninguno. Cuentan desde su siguiente clic.
              </p>
              {permisosDelRol.map((p) => {
                const bloqueado = p.clave === "aceptaSusPedidos" && !permisos.abrePedidos;
                return (
                  <label
                    key={p.clave}
                    className={`flex items-start gap-3 rounded-2xl border p-3 min-h-[44px] ${bloqueado ? "border-gray-100 bg-gray-50 opacity-60" : "border-gray-200 cursor-pointer hover:bg-gray-50"}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600"
                      checked={permisos[p.clave] && !bloqueado}
                      disabled={loading || bloqueado}
                      onChange={(e) => {
                        const encendido = e.target.checked;
                        setPermisos((antes) => ({
                          ...antes,
                          [p.clave]: encendido,
                          // Sin abrir pedidos no hay pedidos propios que aceptar.
                          ...(p.clave === "abrePedidos" && !encendido ? { aceptaSusPedidos: false } : {})
                        }));
                      }}
                    />
                    <span>
                      <span className="block text-sm font-bold text-gray-900">{p.nombre}</span>
                      <span className="block text-xs text-gray-600 mt-0.5">{p.explica}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-100 shrink-0">
              <button
                type="button"
                onClick={() => setEditandoPermisos(false)}
                disabled={loading}
                className="min-h-[44px] px-4 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => { void handleSavePermisos(); }}
                disabled={loading}
                className="min-h-[44px] flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-4 rounded-xl text-xs cursor-pointer"
              >
                {loading && <Loader2 size={12} className="animate-spin" />}
                Guardar permisos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para restablecer contraseña */}
      {isResettingPassword && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setIsResettingPassword(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Cambiar la contraseña de ${user.displayName}`} className="bg-white rounded-3xl shadow-2xl w-full max-w-sm max-h-[88dvh] flex flex-col overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <GuardaFoco alCerrar={() => setIsResettingPassword(false)} />
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/50 shrink-0">
              <div className="nx-titulo flex items-center gap-2 font-bold text-gray-900 text-sm">
                <KeyRound size={18} className="text-blue-600" />
                Cambiar Contraseña
              </div>
              <button 
                type="button"
                onClick={() => setIsResettingPassword(false)} 
                className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(e) => { void handleResetPassword(e); }} className="p-5 space-y-3.5 overflow-y-auto overscroll-contain flex-1 pb-16">
              <p className="text-xs text-gray-500">
                Define una nueva contraseña para <strong>{user.displayName}</strong>:
              </p>

              {error && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg font-medium">
                  {error}
                </div>
              )}

              {success && (
                <div className="p-2.5 bg-emerald-50 text-emerald-700 text-xs rounded-lg font-medium">
                  {success}
                </div>
              )}

              <div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nueva contraseña (mínimo 6 car.)"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:bg-white focus:border-blue-500 outline-none font-semibold"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsResettingPassword(false)}
                  disabled={loading}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
                >
                  {loading && <Loader2 size={12} className="animate-spin" />}
                  Guardar Contraseña
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
