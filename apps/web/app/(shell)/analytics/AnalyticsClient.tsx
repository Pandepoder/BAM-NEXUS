"use client";

import { useMemo, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  BadgeCheck,
  Building2,
  CalendarClock,
  Cake,
  ClipboardList,
  Flame,
  Map as IconoMapa,
  MessageCircle,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UsersRound
} from "lucide-react";

import { Segmentado } from "@/components/ui/Segmentado";
import type { AnalisisDemografico } from "@/lib/analisis-demografico";

import {
  BarrasConEtiqueta,
  Columnas,
  Dona,
  MapaDeCalor,
  NumeroAnimado,
  SinDatos,
  useMovimientoReducido,
  Tarjeta,
  estiloDelTooltip,
  formatoNumero,
  porcentaje
} from "./graficas";

const ZONA = "America/Mexico_City";

const PERIODOS = [
  { clave: "30", etiqueta: "30 días", dias: 30 },
  { clave: "90", etiqueta: "90 días", dias: 90 },
  { clave: "365", etiqueta: "12 meses", dias: 365 },
  { clave: "todo", etiqueta: "Todo", dias: Infinity }
] as const;
type Periodo = (typeof PERIODOS)[number]["clave"];

/** Fecha AAAA-MM-DD (día de Jalisco) como texto corto. */
const fechaCorta = (dia: string, conAnio = false) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", ...(conAnio ? { year: "2-digit" } : {}), timeZone: "UTC" });

/** Lunes de la semana de un día AAAA-MM-DD. */
function lunesDe(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  const desplazamiento = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - desplazamiento * 86_400_000).toISOString().slice(0, 10);
}

function serieDelPeriodo(a: AnalisisDemografico, periodo: Periodo) {
  const dias = PERIODOS.find((p) => p.clave === periodo)!.dias;
  const serie = a.crecimiento;
  const desde = Number.isFinite(dias) ? Math.max(0, serie.length - dias) : 0;
  let acumulado = a.previosAlCrecimiento + serie.slice(0, desde).reduce((n, x) => n + x.nuevos, 0);
  const tramo = serie.slice(desde);
  const semanal = tramo.length > 120;
  const puntos: { etiqueta: string; nuevos: number; acumulado: number }[] = [];
  for (const x of tramo) {
    acumulado += x.nuevos;
    const clave = semanal ? lunesDe(x.dia) : x.dia;
    const ultimo = puntos.at(-1);
    const etiqueta = semanal ? `Sem. ${fechaCorta(clave, true)}` : fechaCorta(clave);
    if (ultimo && ultimo.etiqueta === etiqueta) {
      ultimo.nuevos += x.nuevos;
      ultimo.acumulado = acumulado;
    } else puntos.push({ etiqueta, nuevos: x.nuevos, acumulado });
  }
  return { puntos, semanal, nuevosEnPeriodo: tramo.reduce((n, x) => n + x.nuevos, 0) };
}

export default function AnalyticsClient({ analisis: a }: { analisis: AnalisisDemografico }) {
  const [periodo, setPeriodo] = useState<Periodo>("90");
  const quieto = useMovimientoReducido();
  const serie = useMemo(() => serieDelPeriodo(a, periodo), [a, periodo]);
  const t = a.totales;
  const cambio = t.nuevosPrevios30 > 0 ? Math.round(((t.nuevos30 - t.nuevosPrevios30) / t.nuevosPrevios30) * 100) : null;
  const ultimos30 = a.crecimiento.slice(-30);
  const actualizado = new Date(a.generadoEn).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: ZONA });
  // Sin `id`: la gráfica lo copiaba a cada barra y quedaban dos elementos con el mismo.
  const equipos = a.equipos.slice(0, 12).map((e) => ({ ...e, id: undefined }));

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* El título ya está arriba: aquí van las dos cifras que encabezan el análisis. */}
      <section className="nx-tarjeta flex flex-col sm:flex-row sm:items-end justify-between gap-4 p-5">
        <h2 className="sr-only">Contactos en números</h2>
        <p className="nx-encabezado__texto">Contactos visibles en tu directorio · Actualizado: {actualizado}</p>
        <div className="flex items-end gap-8">
          <div>
            <p className="text-xs font-bold text-slate-600">Contactos</p>
            <p className="voz-cifra text-5xl leading-none text-bam-night">
              <NumeroAnimado valor={t.ciudadanos} />
            </p>
          </div>
          <div className="pb-1">
            <p className="text-xs font-bold text-slate-600">Últimos 30 días</p>
            <p className="voz-cifra text-2xl text-bam-night">+{formatoNumero(t.nuevos30)}</p>
            {cambio !== null && (
              <p className={`inline-flex items-center gap-1 text-xs font-bold mt-0.5 ${cambio >= 0 ? "text-emerald-700" : "text-bam-crimsonDark"}`}>
                {cambio >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {cambio >= 0 ? "+" : ""}
                {cambio}% vs. los 30 anteriores
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Indicadores */}
      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${t.coloniasCubiertas > 0 ? "md:grid-cols-3" : ""}`}>
        {t.coloniasCubiertas > 0 && <Indicador icono={<Building2 size={18} />} color="text-emerald-600 bg-emerald-50" etiqueta="Colonias con contactos" valor={t.coloniasCubiertas} />}
        <Indicador icono={<IconoMapa size={18} />} color="text-blue-700 bg-blue-50" etiqueta="Ciudades" valor={t.municipios} />
        <Indicador icono={<Cake size={18} />} color="text-amber-600 bg-amber-50" etiqueta="Edad promedio" valor={t.edadPromedio ?? 0} decimales={1} sufijo=" años" nota={`Con edad: ${porcentaje(t.conEdad, t.ciudadanos)}%`} vacio={t.edadPromedio === null} />
      </div>

      {/* Crecimiento */}
      <Tarjeta
        titulo="Crecimiento del directorio"
        subtitulo={`${formatoNumero(serie.nuevosEnPeriodo)} nuevos en el periodo · ${serie.semanal ? "por semana" : "por día"}, en hora de Ciudad de México`}
        icono={<Activity size={18} />}
        accion={
          <Segmentado
            etiqueta="Periodo"
            valor={periodo}
            onCambio={setPeriodo}
            opciones={PERIODOS.map((p) => ({ clave: p.clave, texto: p.etiqueta }))}
          />
        }
      >
        {serie.puntos.length === 0 ? (
          <SinDatos />
        ) : (
          <div className="h-72 -ml-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie.puntos} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="relleno-acumulado" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--data-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--data-1)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} minTickGap={24} />
                <YAxis yAxisId="nuevos" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} allowDecimals={false} width={36} />
                <YAxis yAxisId="total" orientation="right" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} allowDecimals={false} width={44} />
                <Tooltip
                  contentStyle={estiloDelTooltip}
                  formatter={(v, nombre) => [formatoNumero(Number(v)), nombre === "acumulado" ? "Directorio acumulado" : serie.semanal ? "Nuevos en la semana" : "Nuevos del día"]}
                />
                <Area yAxisId="total" type="monotone" dataKey="acumulado" stroke="var(--data-1)" strokeWidth={2.5} fill="url(#relleno-acumulado)" isAnimationActive={!quieto} />
                <Bar yAxisId="nuevos" dataKey="nuevos" fill="var(--data-2)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={!quieto} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </Tarjeta>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <Tarjeta titulo="Edades" subtitulo={t.edadPromedio !== null ? `En años · promedio ${t.edadPromedio} · ${formatoNumero(t.conEdad)} con año de nacimiento` : "Sin año de nacimiento capturado"} icono={<Cake size={18} />}>
          <Columnas datos={a.edades} color="var(--data-2)" />
        </Tarjeta>
        <Tarjeta titulo="¿Cómo llegaron?" subtitulo="Origen del registro" icono={<Sparkles size={18} />}>
          <Dona datos={a.origen} />
        </Tarjeta>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-6">
        <Tarjeta titulo="¿Cómo prefieren que los contacten?" subtitulo="Canal y horario" icono={<MessageCircle size={18} />}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-bold text-slate-400 mb-3">Canal</p>
              <BarrasConEtiqueta datos={a.canal} color="var(--data-1)" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 mb-3">Horario</p>
              <BarrasConEtiqueta datos={a.horario} color="var(--data-4)" numerado={false} />
            </div>
          </div>
        </Tarjeta>
      </div>

      <Tarjeta titulo="¿Cuándo llegan los contactos?" subtitulo="Registros por día de la semana y hora, en hora de Ciudad de México" icono={<Flame size={18} />}>
        <MapaDeCalor matriz={a.calor} />
      </Tarjeta>

      {equipos.length > 0 && (
        <Tarjeta
          titulo="Avance por equipo"
          subtitulo={`Contactos que registró la gente de cada equipo (líder e integrantes)${a.equipos.length > equipos.length ? ` · los ${equipos.length} con más` : ""}. Quien está en dos equipos suma en los dos.`}
          icono={<UsersRound size={18} />}
        >
          <div style={{ height: Math.max(180, equipos.length * 44 + 40) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={equipos} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barGap={3}>
                <CartesianGrid horizontal={false} stroke="var(--border-subtle)" />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} allowDecimals={false} />
                <YAxis type="category" dataKey="nombre" width={132} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--text-primary)", fontWeight: 700 }} />
                <Tooltip
                  contentStyle={estiloDelTooltip}
                  cursor={{ fill: "var(--surface-hover)" }}
                  labelFormatter={(nombre) => {
                    const e = equipos.find((x) => x.nombre === nombre);
                    return e ? `${e.nombre} · ${e.municipio} · ${e.integrantes} ${e.integrantes === 1 ? "persona" : "personas"}` : typeof nombre === "string" ? nombre : "";
                  }}
                  formatter={(v, nombre) => [formatoNumero(Number(v)), nombre === "ciudadanos" ? "Contactos" : "Nuevos (30 días)"]}
                />
                <Legend formatter={(v) => (v === "ciudadanos" ? "Contactos" : "Nuevos en 30 días")} iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
                <Bar dataKey="ciudadanos" fill="var(--data-1)" radius={[0, 8, 8, 0]} maxBarSize={16} isAnimationActive={!quieto} />
                <Bar dataKey="nuevos30" fill="var(--data-2)" radius={[0, 8, 8, 0]} maxBarSize={16} isAnimationActive={!quieto} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Tarjeta>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {a.profesiones.length > 0 && (
          <Tarjeta titulo="Puestos y ocupaciones más comunes" icono={<ClipboardList size={18} />}>
            <BarrasConEtiqueta datos={a.profesiones} color="var(--data-1)" tope={8} />
          </Tarjeta>
        )}
        {a.perfiles.length > 0 && (
          <Tarjeta titulo="Habilidades" subtitulo="Perfiles que ofrecen" icono={<BadgeCheck size={18} />}>
            <BarrasConEtiqueta datos={a.perfiles} color="var(--data-2-strong)" tope={8} />
          </Tarjeta>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {t.coloniasCubiertas > 0 && (
          <Tarjeta titulo="Colonias con más contactos" subtitulo={`${formatoNumero(t.coloniasCubiertas)} colonias en total`} icono={<Building2 size={18} />} className={a.municipios.length > 1 ? "" : "lg:col-span-2"}>
            <BarrasConEtiqueta datos={a.colonias} color="var(--data-1)" />
          </Tarjeta>
        )}
        {a.municipios.length > 1 && (
          <Tarjeta titulo="Ciudades" subtitulo="Dónde están los contactos que ves" icono={<IconoMapa size={18} />} className={t.coloniasCubiertas > 0 ? "" : "lg:col-span-2"}>
            <BarrasConEtiqueta datos={a.municipios} color="var(--data-5)" />
          </Tarjeta>
        )}
      </div>

      <p className="text-center text-xs text-slate-400 flex items-center justify-center gap-1.5 pb-2">
        <CalendarClock size={13} /> Días y horas en hora de Ciudad de México. Últimos 30 días: {ultimos30.length ? `${fechaCorta(ultimos30[0]!.dia)} a hoy` : "—"}.
      </p>
    </div>
  );
}

function Indicador({
  icono,
  color,
  etiqueta,
  valor,
  nota,
  decimales = 0,
  sufijo = "",
  vacio = false
}: {
  icono: React.ReactNode;
  color: string;
  etiqueta: string;
  valor: number;
  nota?: string | undefined;
  decimales?: number;
  sufijo?: string;
  vacio?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl border border-bam-line/80 shadow-[0_10px_24px_rgba(12,49,72,.05)] p-4 flex flex-col gap-2 min-w-0">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>{icono}</span>
      <p className="text-xs font-bold text-slate-500 leading-tight">{etiqueta}</p>
      <p className="text-2xl font-bold text-slate-900 leading-none tabular-nums">
        {vacio ? "—" : <><NumeroAnimado valor={valor} decimales={decimales} /><span className="text-sm text-slate-400 font-bold">{sufijo}</span></>}
      </p>
      {nota && <p className="text-xs font-semibold text-slate-400 leading-tight">{nota}</p>}
    </div>
  );
}

