"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Columns3, LayoutList, Loader2, Plus, Search, SlidersHorizontal, X } from "lucide-react";

import { CLAVES_PRIORIDAD, OPCIONES_CATEGORIA, PRIORIDADES_TICKET } from "@/lib/categorias-incidencia";
import type { FilaDeIncidencia, ResultadoDeIncidencias } from "@/lib/incidencias-consulta";
import { direccionDeFiltros, type FiltrosDeIncidencias, type VistaDeIncidencias } from "@/lib/incidencias-filtros";

import { FlujoDePedidos } from "./FlujoDePedidos";
import { HojaAsignar, HojaMas } from "./HojasDeIncidencia";
import { TarjetaIncidencia } from "./TarjetaIncidencia";

type Opcion = { id: string; nombre: string };
type ClienteOpcion = { id: string; nombre: string; empresa: string | null };

type FormaDeVer = "lista" | "flujo";
const CLAVE_FORMA = "nexus.bandeja.forma";

const VISTAS: Array<{ clave: VistaDeIncidencias; nombre: string }> = [
  { clave: "atender", nombre: "Por atender" },
  { clave: "cerradas", nombre: "Cerrados" },
  { clave: "todas", nombre: "Todos" }
];

export default function IncidenciasClient({
  inicial,
  filtrosIniciales,
  personas,
  equipos,
  clientes = [],
  puedeAsignar,
  puedeCrearTicket = true
}: {
  inicial: ResultadoDeIncidencias;
  filtrosIniciales: FiltrosDeIncidencias;
  personas: Opcion[];
  equipos: Opcion[];
  clientes?: ClienteOpcion[];
  puedeAsignar: boolean;
  puedeCrearTicket?: boolean;
}) {
  const [filtros, setFiltros] = useState<FiltrosDeIncidencias>(filtrosIniciales);
  const [datos, setDatos] = useState<ResultadoDeIncidencias>(inicial);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [masFiltros, setMasFiltros] = useState(Boolean(filtrosIniciales.categoria || filtrosIniciales.prioridad || filtrosIniciales.cliente));
  const [asignando, setAsignando] = useState<FilaDeIncidencia | null>(null);
  const [masDe, setMasDe] = useState<FilaDeIncidencia | null>(null);
  const [forma, setForma] = useState<FormaDeVer>("lista");
  const primeraVez = useRef(true);
  const pedido = useRef(0);

  // La forma de ver (lista o flujo) es preferencia de cada quien en su dispositivo.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(CLAVE_FORMA) === "flujo") setForma("flujo");
    } catch {
      /* almacenamiento bloqueado: se queda en lista */
    }
  }, []);
  const elegirForma = (f: FormaDeVer) => {
    setForma(f);
    try {
      window.localStorage.setItem(CLAVE_FORMA, f);
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
  };

  const consultar = useCallback(async (f: FiltrosDeIncidencias) => {
    const numero = ++pedido.current;
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/incidencias/consulta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f)
      });
      const d = await res.json().catch(() => null);
      if (numero !== pedido.current) return;
      if (!res.ok || !d) {
        setError(d?.error || "No se pudieron leer los tickets. Vuelve a intentarlo.");
        return;
      }
      setDatos(d as ResultadoDeIncidencias);
    } catch {
      if (numero === pedido.current) setError("Sin conexión: no se pudieron leer los tickets.");
    } finally {
      if (numero === pedido.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + direccionDeFiltros(filtros));
    const t = setTimeout(() => void consultar(filtros), filtros.q ? 300 : 0);
    return () => clearTimeout(t);
  }, [filtros, consultar]);

  const cambiar = (parcial: Partial<FiltrosDeIncidencias>) => setFiltros((f) => ({ ...f, pagina: 1, ...parcial }));
  const recargar = () => void consultar(filtros);

  const i = datos.indicadores;
  const chips: Array<{ clave: string; texto: string; activo: boolean; alternar: () => void; tono: string }> = [
    { clave: "por_aceptar", texto: `Por revisar ${i.porAceptar}`, activo: filtros.porAceptar, alternar: () => cambiar({ porAceptar: !filtros.porAceptar, vista: "atender" }), tono: "amber" },
    { clave: "sin", texto: `Sin asignar ${i.sinAsignar}`, activo: filtros.responsable === "sin", alternar: () => cambiar({ responsable: filtros.responsable === "sin" ? null : "sin", vista: "atender" }), tono: "amber" },
    { clave: "siete", texto: `Más de 7 días ${i.masDeSieteDias}`, activo: filtros.antiguedad === 7, alternar: () => cambiar({ antiguedad: filtros.antiguedad === 7 ? null : 7, vista: "atender" }), tono: "rose" },
    { clave: "mias", texto: `Asignados a mí ${i.mias}`, activo: filtros.responsable === "mias", alternar: () => cambiar({ responsable: filtros.responsable === "mias" ? null : "mias" }), tono: "blue" }
  ];
  const hayFiltros = Boolean(
    filtros.q || filtros.categoria || filtros.prioridad || filtros.cliente || filtros.seccion || filtros.responsable || filtros.antiguedad || filtros.porAceptar || filtros.sinSeccion
  );

  return (
    <div className="max-w-6xl mx-auto px-4 pt-3 pb-6 md:p-6 space-y-4">
      <header className="nx-bandeja__cabeza">
        <div className="min-w-0">
          <h1 className="sr-only">Bandeja de pedidos</h1>
          <p className="nx-bandeja__cifra">
            <strong>{i.abiertas.toLocaleString("es-MX")}</strong> {i.abiertas === 1 ? "pedido abierto" : "pedidos abiertos"} en tu alcance
          </p>
          <p className="text-sm text-bam-muted mt-0.5">Del pedido a la entrega: revisa, asigna y entrega sin perder el hilo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="nx-segmento" role="group" aria-label="Forma de ver">
            <button type="button" aria-pressed={forma === "lista"} onClick={() => elegirForma("lista")}>
              <LayoutList size={16} aria-hidden="true" /> Lista
            </button>
            <button type="button" aria-pressed={forma === "flujo"} onClick={() => elegirForma("flujo")}>
              <Columns3 size={16} aria-hidden="true" /> Flujo
            </button>
          </div>
          {puedeCrearTicket ? (
            <Link href="/reportes" className="nx-boton nx-boton--primario">
              <Plus size={16} aria-hidden="true" /> Nuevo pedido
            </Link>
          ) : null}
        </div>
      </header>

      <nav aria-label="Vistas" className="grid grid-cols-3 gap-1 p-1 bg-white border border-bam-line rounded-2xl">
        {VISTAS.map((v) => (
          <button
            key={v.clave}
            type="button"
            aria-pressed={filtros.vista === v.clave}
            onClick={() => cambiar({ vista: v.clave, porAceptar: v.clave === "atender" ? filtros.porAceptar : false, antiguedad: v.clave === "atender" ? filtros.antiguedad : null })}
            className={`min-h-[44px] rounded-xl text-sm font-extrabold cursor-pointer transition-colors ${filtros.vista === v.clave ? "bg-bam-night text-white shadow-sm" : "text-bam-muted hover:text-bam-night"}`}
          >
            {v.nombre}
          </button>
        ))}
      </nav>

      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
        <input
          type="search"
          value={filtros.q}
          onChange={(e) => cambiar({ q: e.target.value })}
          placeholder="Buscar por folio (BAM-0001), título o descripción…"
          aria-label="Buscar tickets"
          className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl border border-bam-line bg-white text-base text-bam-petrol outline-none focus:ring-2 focus:ring-bam-petrol"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap" aria-label="Filtros rápidos">
        {chips.map((c) => (
          <button
            key={c.clave}
            type="button"
            aria-pressed={c.activo}
            onClick={c.alternar}
            className={`shrink-0 min-h-[40px] px-3.5 rounded-full border text-sm font-bold whitespace-nowrap cursor-pointer ${
              c.activo
                ? "bg-bam-night text-white border-bam-night"
                : c.tono === "rose"
                  ? "bg-[#FBE0E0] text-[#A11B1B] border-[#F2B3B3]"
                  : c.tono === "blue"
                    ? "bg-[#E6EDF2] text-bam-petrol border-[#B9CCD8]"
                    : "bg-[#FDE6CF] text-[#8A4300] border-[#F6C28E]"
            }`}
          >
            {c.activo && <X size={13} className="inline mr-1 -mt-0.5" aria-hidden="true" />}
            {c.texto}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={masFiltros}
          onClick={() => setMasFiltros((m) => !m)}
          className="shrink-0 min-h-[40px] px-3.5 rounded-full border border-bam-line bg-white text-sm font-bold text-bam-petrol whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
        >
          <SlidersHorizontal size={14} aria-hidden="true" /> Más filtros
        </button>
      </div>

      {masFiltros && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-bam-line bg-white p-3.5">
          <label className="text-xs font-bold text-bam-petrol space-y-1">
            <span className="block">Departamento</span>
            <select
              value={filtros.categoria ?? ""}
              onChange={(e) => cambiar({ categoria: e.target.value || null })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
            >
              <option value="">Todos los departamentos</option>
              {OPCIONES_CATEGORIA.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-bold text-bam-petrol space-y-1">
            <span className="block">Prioridad</span>
            <select
              value={filtros.prioridad ?? ""}
              onChange={(e) => cambiar({ prioridad: e.target.value || null })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
            >
              <option value="">Todas</option>
              {CLAVES_PRIORIDAD.map((p) => (
                <option key={p} value={p}>{PRIORIDADES_TICKET[p].label}</option>
              ))}
            </select>
          </label>

          {clientes.length > 0 ? (
            <label className="text-xs font-bold text-bam-petrol space-y-1">
              <span className="block">Cliente</span>
              <select
                value={filtros.cliente ?? ""}
                onChange={(e) => cambiar({ cliente: e.target.value || null })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-bam-line bg-bam-paper/60 text-sm font-semibold text-bam-petrol"
              >
                <option value="">Todos los clientes</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}{c.empresa ? ` (${c.empresa})` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      )}

      {hayFiltros && (
        <button
          type="button"
          onClick={() =>
            setFiltros({
              ...filtros,
              q: "",
              categoria: null,
              prioridad: null,
              cliente: null,
              seccion: null,
              responsable: null,
              antiguedad: null,
              porAceptar: false,
              sinSeccion: false,
              pagina: 1
            })
          }
          className="min-h-[40px] text-sm font-bold text-bam-crimson hover:text-bam-crimsonDark cursor-pointer"
        >
          Quitar filtros
        </button>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-sm font-bold text-rose-800">
          {error}
        </p>
      )}

      <div aria-live="polite" className="text-sm font-semibold text-slate-600 flex items-center gap-2">
        {cargando && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {datos.total === 0 ? null : `${datos.total.toLocaleString("es-MX")} ${datos.total === 1 ? "pedido" : "pedidos"}`}
      </div>

      {datos.filas.length > 0 && forma === "flujo" ? (
        <div className={`transition-opacity ${cargando ? "opacity-60" : ""}`}>
          {datos.totalPaginas > 1 ? (
            <p className="mb-2 text-sm text-bam-muted">Se muestran los {datos.filas.length} pedidos de esta página; usa las flechas de abajo para ver más.</p>
          ) : null}
          <FlujoDePedidos filas={datos.filas} ahora={new Date()} />
        </div>
      ) : datos.filas.length === 0 && !cargando ? (
        <div className="rounded-3xl border border-bam-line bg-white p-10 text-center space-y-3">
          <AlertTriangle size={32} className="mx-auto text-slate-300" aria-hidden="true" />
          <p className="font-bold text-bam-petrol">
            {hayFiltros ? "Sin pedidos con esos filtros." : filtros.vista === "cerradas" ? "Todavía no hay pedidos cerrados." : "No hay pedidos abiertos en tu bandeja."}
          </p>
          <p className="text-sm text-slate-600">
            {hayFiltros ? "Prueba con otra palabra o quita algún filtro." : "Cuando un cliente envíe un pedido o tu equipo abra uno, aparecerá aquí."}
          </p>
        </div>
      ) : (
        <ul className={`space-y-3 transition-opacity ${cargando ? "opacity-60" : ""}`}>
          {datos.filas.map((fila) => (
            <TarjetaIncidencia
              key={fila.id}
              fila={fila}
              puedeAsignar={puedeAsignar}
              onAsignar={() => setAsignando(fila)}
              onMas={() => setMasDe(fila)}
              onCambio={recargar}
            />
          ))}
        </ul>
      )}

      {datos.totalPaginas > 1 && (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={datos.pagina <= 1}
            onClick={() => setFiltros((f) => ({ ...f, pagina: datos.pagina - 1 }))}
            className="min-h-[44px] px-4 rounded-xl border border-bam-line bg-white text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft size={16} aria-hidden="true" /> Anteriores
          </button>
          <span className="text-sm font-semibold text-slate-600">Página {datos.pagina} de {datos.totalPaginas}</span>
          <button
            type="button"
            disabled={datos.pagina >= datos.totalPaginas}
            onClick={() => setFiltros((f) => ({ ...f, pagina: datos.pagina + 1 }))}
            className="min-h-[44px] px-4 rounded-xl border border-bam-line bg-white text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            Siguientes <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}

      <HojaAsignar fila={asignando} personas={personas} equipos={equipos} onCerrar={() => setAsignando(null)} onGuardado={() => { setAsignando(null); recargar(); }} />
      <HojaMas fila={masDe} onCerrar={() => setMasDe(null)} onGuardado={() => { setMasDe(null); recargar(); }} />
    </div>
  );
}
