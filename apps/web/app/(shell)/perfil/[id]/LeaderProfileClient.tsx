"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  User, Shield, Mail, Calendar, MapPin, CheckCircle, Clock, Search, Users,
  Building2, Key, ListChecks, Inbox, Flame, Archive, XCircle
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { puedeAbrir } from "@tonala/ui";

import { AvatarPersona } from "@/components/AvatarPersona";
import { FotoDePerfilEditable } from "@/components/FotoDePerfilEditable";
import { ChipEstado } from "@/components/nexus/Chips";
import { BotonEnlace } from "@/components/ui/Boton";
import { Vacio } from "@/components/ui/EstadosDeBloque";
import { FilaDePedido } from "@/components/ui/FilaDePedido";
import { Segmentado } from "@/components/ui/Segmentado";
import { TarjetaKpi } from "@/components/ui/TarjetaKpi";
import { avisar } from "@/lib/avisos";
import type { EquipoDePersona } from "@/lib/equipos-de-persona";
import { ESTADO_DESCONOCIDO, ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";
import type { ActividadDelPerfil, CargaDePedidos, ResumenDeActividades } from "@/lib/perfil";
import type { PestanaDelPerfil } from "@/lib/perfil-pestanas";

export type LeaderUser = {
  id: string;
  displayName: string;
  email: string;
  status: string;
  createdAt: string;
  roleKey: string;
  roleName: string;
  /** Foto de perfil (3.6); sin ella, iniciales. */
  photoUrl: string | null;
};

/**
 * El perfil: quién es, su carga de pedidos y su Agenda (`lib/perfil.ts`). Los ciudadanos que registró y sus
 * colonias y secciones salieron en la Fase 3 del plan de limpieza; el nombre y la contraseña, en «Seguridad».
 */
export default function LeaderProfileClient({
  user,
  equipos,
  esCliente,
  pedidos,
  activities,
  resumenActividades,
  isCurrentUser,
  pestanaInicial = "pedidos",
  currentUserRole
}: {
  user: LeaderUser;
  equipos: EquipoDePersona[];
  /** Un cliente: sus pedidos son los que pidió, y no tiene Agenda. */
  esCliente: boolean;
  /** Abiertos por estado, cerrados y los 20 abiertos más urgentes; el resto, en la Bandeja de pedidos. */
  pedidos: CargaDePedidos;
  /** Las últimas 30, con el tipo de la Agenda; el resto, en la Agenda. */
  activities: ActividadDelPerfil[];
  resumenActividades: ResumenDeActividades;
  isCurrentUser: boolean;
  /** La que pide `?pestana=` (`lib/perfil-pestanas.ts`); `/settings` lleva a «seguridad». */
  pestanaInicial?: PestanaDelPerfil;
  currentUserRole: string;
}) {
  const router = useRouter();

  // «Ver todos» solo lleva a pantallas que quien mira puede abrir (`capacidades.ts`). El filtro por cliente de la
  // Bandeja es de la dirección y los PM; el especialista no lo tiene.
  const puedeBandeja = puedeAbrir("/admin-incidencias", currentUserRole);
  const enBandeja = esCliente
    ? isCurrentUser
      ? "/mis-tickets"
      : puedeBandeja && currentUserRole !== "especialista"
        ? `/admin-incidencias?cliente=${user.id}`
        : null
    : puedeBandeja
      ? `/admin-incidencias?responsable=${user.id}`
      : null;
  const nombreBandeja = enBandeja === "/mis-tickets" ? "Mis pedidos" : "la Bandeja de pedidos";
  const enAgenda = !esCliente && puedeAbrir("/equipo", currentUserRole) ? `/equipo?vista=todas&scope=equipo&responsable=${user.id}` : null;

  // Active Tab
  const [activeTab, setActiveTab] = useState<PestanaDelPerfil>(pestanaInicial);
  // Quien llega a una pestaña concreta (desde lo que fue Ajustes, por ejemplo) la ve sin buscarla: en el
  // teléfono, las pestañas quedan debajo de la cabecera y de las cifras.
  const refPestanas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Sin animación: con el desplazamiento suave de toda la página, al cargar se quedaba a medio camino.
    if (pestanaInicial !== "pedidos") refPestanas.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [pestanaInicial]);

  // Filtro de actividades: por el tipo de la Agenda.
  const [activityCategoryFilter, setActivityCategoryFilter] = useState("todas");
  const [activitySearch, setActivitySearch] = useState("");

  // Password change state (for current user)
  const [passwordForm, setPasswordForm] = useState({ current: "", new: "", confirm: "" });
  const [passwordStatus, setPasswordStatus] = useState<{ error?: string; success?: string }>({});
  const [savingPassword, setSavingPassword] = useState(false);

  // Name edit state (for current user)
  const [displayName, setDisplayName] = useState(user.displayName);
  const [savingName, setSavingName] = useState(false);

  // Los tipos de las actividades que se ven, para los filtros.
  const tiposEnLista = useMemo(() => [...new Set(activities.map((a) => a.tipo))].sort((a, b) => a.localeCompare(b, "es")), [activities]);

  // Filtered activities
  const filteredActivities = useMemo(() => {
    return activities.filter(a => {
      if (activityCategoryFilter !== "todas" && a.tipo !== activityCategoryFilter) return false;
      if (!activitySearch.trim()) return true;
      const q = activitySearch.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.location ?? "").toLowerCase().includes(q)
      );
    });
  }, [activities, activityCategoryFilter, activitySearch]);

  // Cifras de la Agenda: contadas en la base sobre todas sus actividades, no sobre las 30 de la lista. Las
  // canceladas no cuentan para el cumplimiento.
  const totalActividades = resumenActividades.total;
  const completedCount = resumenActividades.hechas;
  const porCumplir = totalActividades - resumenActividades.canceladas;
  const completionRate = porCumplir > 0 ? Math.round((completedCount / porCumplir) * 100) : 0;

  async function handleSaveName() {
    if (!displayName.trim() || displayName.trim() === user.displayName) return;
    setSavingName(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        avisar("No se pudo cambiar el nombre. Revisa tu señal y vuelve a intentarlo.");
      }
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (passwordForm.new !== passwordForm.confirm) {
      setPasswordStatus({ error: "Las contraseñas nuevas no coinciden." });
      return;
    }
    if (passwordForm.new.length < 6) {
      setPasswordStatus({ error: "La contraseña debe tener al menos 6 caracteres." });
      return;
    }

    setSavingPassword(true);
    setPasswordStatus({});
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: passwordForm.current, newPassword: passwordForm.new }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordStatus({ success: "Contraseña actualizada exitosamente." });
        setPasswordForm({ current: "", new: "", confirm: "" });
      } else {
        setPasswordStatus({ error: data.error || "Error al cambiar la contraseña." });
      }
    } catch {
      setPasswordStatus({ error: "Error de red al actualizar la contraseña." });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-7">
      {/* 1. CABECERA */}
      <div className="bg-gradient-to-r from-bam-petrolDark via-bam-petrol to-bam-petrolMid rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-[#F07F12]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            {/* Foto de perfil: la propia se cambia desde aquí; la de los demás solo se ve. */}
            {isCurrentUser ? (
              <FotoDePerfilEditable nombre={user.displayName} fotoUrl={user.photoUrl} tamano={80} />
            ) : (
              <AvatarPersona nombre={user.displayName} fotoUrl={user.photoUrl} tamano={80} className="border-2 border-[#FBBF48]/40 shadow-lg" />
            )}

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold bg-luz/10 text-[#FBBF48] px-3 py-0.5 rounded-full border border-[#FBBF48]/35 flex items-center gap-1">
                  <Shield size={12} /> {user.roleName}
                </span>
                {isCurrentUser && (
                  <span className="text-xs font-bold bg-[#F07F12]/25 text-[#EAE2B7] px-2.5 py-0.5 rounded-full border border-[#F07F12]/40">
                    Tu Cuenta
                  </span>
                )}
              </div>

              <h1 className="nx-nombre text-2xl md:text-3xl font-bold text-white tracking-tight break-words">{user.displayName}</h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#EAE2B7] font-medium pt-0.5">
                <span className="flex items-center gap-1 min-w-0 break-all">
                  <Mail size={13} className="text-[#FBBF48] shrink-0" /> {user.email}
                </span>
                {/* Un cliente no forma parte de los equipos de BAM: decirle «Sin equipo todavía» no le sirve. */}
                {!(esCliente && equipos.length === 0) && (
                  <span className="flex items-center gap-1">
                    <Building2 size={13} className="text-[#FBBF48] shrink-0" />{" "}
                    {equipos.length === 0 ? "Sin equipo todavía" : equipos.map((e) => (e.lidera ? `Dirige ${e.nombre}` : e.nombre)).join(" · ")}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar size={13} className="text-[#FBBF48] shrink-0" /> Miembro desde {new Date(user.createdAt).toLocaleDateString("es-MX", { month: "short", year: "numeric" })}
                </span>
              </div>
            </div>
          </div>

          {/* Accesos: solo a pantallas que quien mira puede abrir. */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {enAgenda && (
              <Link
                href={enAgenda}
                className="min-h-[40px] px-4 py-2 bg-luz/10 hover:bg-luz/20 text-white font-bold rounded-xl text-xs backdrop-blur-sm border border-white/15 transition-all flex items-center gap-1.5"
              >
                <Calendar size={14} /> Ver en Agenda
              </Link>
            )}

            {/* Solo equipos que existen y que quien mira puede abrir en «Equipos». */}
            {equipos.filter((e) => e.enlazable).map((e, i, lista) => (
              <Link
                key={e.id}
                href={`/admin-equipos/${e.id}`}
                className="min-h-[40px] px-4 py-2 bg-luz/10 hover:bg-luz/20 text-white font-bold rounded-xl text-xs backdrop-blur-sm border border-white/15 transition-all flex items-center gap-1.5"
              >
                <Users size={14} /> {lista.length === 1 ? "Ver su equipo" : `Ver ${e.nombre}`}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 2. CIFRAS: pedidos y, de alguien de BAM, su Agenda. */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${esCliente ? "" : "lg:grid-cols-5"}`}>
        <TarjetaKpi etiqueta="Pedidos abiertos" valor={pedidos.abiertos} contexto={esCliente ? "Pedidos en curso" : "Asignados a su nombre"} icono={Inbox} />
        <TarjetaKpi etiqueta="Alta o urgente" valor={pedidos.prioritarios} contexto="De los abiertos" icono={Flame} />
        <TarjetaKpi etiqueta="Cerrados" valor={pedidos.cerrados} contexto="Entregados, archivados o rechazados" icono={Archive} />
        {!esCliente && (
          <>
            <TarjetaKpi etiqueta="Actividades" valor={totalActividades} contexto="En la Agenda" icono={Calendar} />
            <TarjetaKpi etiqueta="Cumplimiento" valor={completionRate} sufijo="%" contexto={`${completedCount} de ${porCumplir}`} icono={CheckCircle} />
          </>
        )}
      </div>

      {/* 3. PESTAÑAS */}
      <div ref={refPestanas} className="scroll-mt-20">
        <Segmentado<PestanaDelPerfil>
          etiqueta="Secciones del perfil"
          pestanas
          valor={activeTab}
          onCambio={setActiveTab}
          opciones={[
            { clave: "pedidos", texto: esCliente ? "Pedidos" : "Pedidos asignados", icono: <Inbox size={14} aria-hidden="true" />, cuenta: pedidos.abiertos },
            ...(esCliente ? [] : [{ clave: "agenda" as const, texto: "Agenda", icono: <Calendar size={14} aria-hidden="true" />, cuenta: totalActividades }]),
            ...(isCurrentUser ? [{ clave: "seguridad" as const, texto: "Seguridad y contraseña", icono: <Key size={14} aria-hidden="true" /> }] : [])
          ]}
        />
      </div>

      {/* 4. PEDIDOS: abiertos por estado y los más urgentes. */}
      {activeTab === "pedidos" && (
        <div className="space-y-4">
          {pedidos.porEstado.length > 0 && (
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
              <h2 className="text-xs font-bold text-gray-500 mb-2.5">Abiertos por estado</h2>
              <ul className="flex flex-wrap gap-2">
                {pedidos.porEstado.map(({ estado, cantidad }) => (
                  <li key={estado}>
                    <ChipEstado estado={estado} etiqueta={`${(ESTADOS_INCIDENCIA[estado] ?? ESTADO_DESCONOCIDO).label}: ${cantidad.toLocaleString("es-MX")}`} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pedidos.lista.length === 0 ? (
            <Vacio
              icono={Inbox}
              titulo="Sin pedidos abiertos"
              texto={
                <>
                {esCliente
                  ? isCurrentUser
                    ? "Cuando pidas algo a BAM, saldrá aquí con su avance."
                    : "Este cliente no tiene pedidos abiertos que tú puedas ver."
                  : isCurrentUser
                    ? "No tienes pedidos asignados por atender."
                    : "Esta persona no tiene pedidos abiertos asignados que tú puedas ver."}
                {pedidos.cerrados > 0 && ` ${pedidos.cerrados.toLocaleString("es-MX")} ${pedidos.cerrados === 1 ? "cerrado" : "cerrados"} en el historial.`}
                </>
              }
              accion={enBandeja ? <BotonEnlace href={enBandeja} icono={<Inbox size={14} aria-hidden="true" />}>Ir a {nombreBandeja}</BotonEnlace> : undefined}
            />
          ) : (
            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-100 text-xs font-bold text-gray-500">
                {pedidos.abiertos > pedidos.lista.length
                  ? `Los ${pedidos.lista.length} más urgentes de ${pedidos.abiertos.toLocaleString("es-MX")} abiertos`
                  : `${pedidos.lista.length} ${pedidos.lista.length === 1 ? "abierto" : "abiertos"}`}
                {" · primero lo urgente y lo más antiguo"}
              </div>
              <ul className="divide-y divide-gray-100">
                {pedidos.lista.map((p) => (
                  <li key={p.id} className="px-2">
                    <FilaDePedido
                      ahora={new Date()}
                      pedido={{
                        id: p.id,
                        folio: p.folio,
                        titulo: p.title,
                        estado: p.status,
                        prioridad: p.priority,
                        fechaCompromiso: null,
                        nota: `${p.otraPersona ? `${esCliente ? "Lo atiende" : "De"} ${p.otraPersona} · ` : esCliente ? "Sin asignar todavía · " : ""}Pedido el ${new Date(p.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" })}`
                      }}
                    />
                  </li>
                ))}
              </ul>
              {enBandeja && (
                <Link href={enBandeja} className="block p-4 border-t border-gray-100 text-center text-sm font-bold text-blue-700 hover:bg-blue-50">
                  {pedidos.abiertos > pedidos.lista.length
                    ? `Ver los ${pedidos.abiertos.toLocaleString("es-MX")} en ${nombreBandeja} →`
                    : `Ver en ${nombreBandeja} →`}
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. AGENDA: sus últimas actividades. */}
      {activeTab === "agenda" && !esCliente && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 w-full">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                aria-label="Buscar actividad"
                placeholder="Buscar actividad, lugar o notas..."
                value={activitySearch}
                onChange={e => setActivitySearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {["todas", ...tiposEnLista].map(tipo => (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={activityCategoryFilter === tipo}
                  onClick={() => setActivityCategoryFilter(tipo)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    activityCategoryFilter === tipo
                      ? "bg-blue-900 text-white shadow-sm"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {tipo === "todas" ? "Todas" : tipo}
                </button>
              ))}
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <Vacio
              icono={Calendar}
              titulo={activities.length === 0 ? "Sin actividades en la Agenda" : "No hay actividades con estos filtros"}
              texto={
                activities.length === 0
                  ? "Cuando tenga actividades asignadas o creadas, saldrán aquí."
                  : `No hay actividades así entre las últimas ${activities.length}. En la Agenda están todas.`
              }
              accion={enAgenda ? <BotonEnlace href={enAgenda} icono={<Calendar size={14} aria-hidden="true" />}>Ir a la Agenda</BotonEnlace> : undefined}
            />
          ) : (
            <div className="grid gap-3.5">
              {filteredActivities.map(act => (
                <div
                  key={act.id}
                  className={`bg-white p-5 rounded-2xl border transition-all hover:shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    act.hecha ? "border-emerald-200 bg-emerald-50/15" : "border-gray-200 shadow-sm"
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                        <ListChecks size={12} /> {act.tipo}
                      </span>
                      <span className="text-gray-500 text-xs font-semibold flex items-center gap-1 ml-auto">
                        <Clock size={12} />
                        {new Date(act.scheduledAt).toLocaleString("es-MX", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-gray-900 break-words">{act.title}</h4>

                    {act.description && (
                      <p className="text-xs text-gray-600 line-clamp-2 whitespace-pre-line font-medium">{act.description}</p>
                    )}

                    {act.location && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 pt-0.5">
                        <MapPin size={12} className="text-rose-500 shrink-0" />
                        <span className="break-words">{act.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {act.hecha ? (
                      <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-200 px-3 py-1.5 rounded-xl">
                        <CheckCircle size={14} />
                        <span>Completada</span>
                      </div>
                    ) : act.status === "cancelada" ? (
                      <div className="flex items-center gap-1 text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-xl">
                        <XCircle size={14} />
                        <span>Cancelada</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-100/70 border border-amber-200 px-3 py-1.5 rounded-xl">
                        <Clock size={14} />
                        <span>Programada</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {enAgenda && totalActividades > activities.length && (
            <Link
              href={enAgenda}
              className="block p-4 bg-white rounded-2xl border border-blue-200 text-center text-sm font-bold text-blue-700 hover:bg-blue-50"
            >
              Las últimas {activities.length} de {totalActividades.toLocaleString("es-MX")}: ver todas en la Agenda →
            </Link>
          )}
        </div>
      )}

      {/* 6. SEGURIDAD: nombre y contraseña, solo en el perfil propio. */}
      {isCurrentUser && activeTab === "seguridad" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Modificar Nombre */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="nx-titulo font-bold text-base text-gray-900 flex items-center gap-2">
              <User size={18} className="text-blue-600" />
              <span>Nombre y Visualización</span>
            </h3>
            <p className="text-xs text-gray-500 font-medium">
              Este es el nombre visible en tus reportes, equipo y bitácoras operativas.
            </p>

            <div className="space-y-3">
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleSaveName}
                disabled={savingName}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {savingName ? "Guardando..." : "Actualizar Nombre"}
              </button>
            </div>
          </div>

          {/* Cambiar Contraseña */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="nx-titulo font-bold text-base text-gray-900 flex items-center gap-2">
              <Key size={18} className="text-indigo-600" />
              <span>Cambiar Contraseña</span>
            </h3>

            {passwordStatus.error && (
              <div className="p-3 bg-red-50 text-red-700 text-xs font-bold rounded-xl border border-red-200">
                {passwordStatus.error}
              </div>
            )}
            {passwordStatus.success && (
              <div className="p-3 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-xl border border-emerald-200">
                {passwordStatus.success}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">Contraseña Actual</label>
                <input
                  type="password"
                  required
                  aria-label="Contraseña actual"
                  value={passwordForm.current}
                  onChange={e => setPasswordForm({ ...passwordForm, current: e.target.value })}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">Nueva Contraseña</label>
                <input
                  type="password"
                  required
                  aria-label="Nueva contraseña"
                  value={passwordForm.new}
                  onChange={e => setPasswordForm({ ...passwordForm, new: e.target.value })}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">Confirmar Nueva Contraseña</label>
                <input
                  type="password"
                  required
                  aria-label="Confirmar nueva contraseña"
                  value={passwordForm.confirm}
                  onChange={e => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {savingPassword ? "Actualizando..." : "Cambiar Contraseña"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
