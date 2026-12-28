"use client";

import { CalendarClock, CheckCircle2, Inbox, LayoutList, Columns3, Plus, Sparkles, Zap } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ChipEstadoCita } from "@/components/citas/PiezasDeCita";
import { HojaInferior } from "@/components/HojaInferior";
import { ChipCategoria, ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { AnilloDeProgreso } from "@/components/ui/AnilloDeProgreso";
import { Boton, BotonEnlace, type VarianteDeBoton } from "@/components/ui/Boton";
import { ErrorDeBloque, Esqueleto, Vacio } from "@/components/ui/EstadosDeBloque";
import { FilaDePedido, type DatosDeFila } from "@/components/ui/FilaDePedido";
import { Segmentado } from "@/components/ui/Segmentado";
import { TarjetaAgenda } from "@/components/ui/TarjetaAgenda";
import { TarjetaCliente } from "@/components/ui/TarjetaCliente";
import { TarjetaHero } from "@/components/ui/TarjetaHero";
import { TarjetaKpi } from "@/components/ui/TarjetaKpi";
import { CATEGORIAS_INCIDENCIA, PRIORIDADES_TICKET } from "@/lib/categorias-incidencia";
import { ESTADOS_CITA, type EstadoCita } from "@/lib/citas";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";

import { EtiquetaEstado } from "../(shell)/equipo/componentes/presentacion";

const VARIANTES: VarianteDeBoton[] = ["primario", "secundario", "contorno", "fantasma", "peligro"];
const DIA = 24 * 60 * 60 * 1000;

function Seccion({ titulo, nota, children }: Readonly<{ titulo: string; nota?: string; children: ReactNode }>) {
  return (
    <section className="space-y-3" aria-label={titulo}>
      <h2 className="m-0 text-lg font-bold text-bam-petrol">{titulo}</h2>
      {nota ? <p className="m-0 text-sm text-bam-muted">{nota}</p> : null}
      {children}
    </section>
  );
}

export function Catalogo({ ahora }: Readonly<{ ahora: string }>) {
  const momento = new Date(ahora);
  const enDias = (n: number) => new Date(momento.getTime() + n * DIA).toISOString();
  const [forma, setForma] = useState<"lista" | "flujo">("lista");
  const [pestana, setPestana] = useState<"atender" | "revision" | "cerradas">("atender");
  const [hoja, setHoja] = useState(false);
  const [reintentos, setReintentos] = useState(0);

  const pedido = (extra: Partial<DatosDeFila>): DatosDeFila => ({
    id: "ejemplo",
    folio: "BAM-0001",
    titulo: "Landing de la campaña de enero",
    estado: "in_progress",
    prioridad: "alta",
    categoria: "Diseño",
    cliente: "Cliente de ejemplo",
    responsable: "Persona de ejemplo",
    fechaCompromiso: enDias(5),
    ...extra
  });

  return (
    <main className="content mx-auto w-full max-w-[1100px] gap-8">
      <header>
        <h1 className="m-0 text-2xl font-bold text-bam-petrol">Componentes</h1>
        <p className="m-0 mt-1 text-sm text-bam-muted">Datos de ejemplo. Pasa el puntero, recorre con Tab y presiona para ver cada estado.</p>
      </header>

      <Seccion titulo="Botones" nota="Normal, deshabilitado y cargando. El rojo, una sola vez por zona.">
        <div className="nx-tarjeta p-5 space-y-3">
          {VARIANTES.map((v) => (
            <div key={v} className="flex flex-wrap gap-3">
              <Boton variante={v} icono={<Plus size={16} aria-hidden="true" />} onClick={() => setHoja(true)}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </Boton>
              <Boton variante={v} disabled onClick={() => setHoja(true)}>Deshabilitado</Boton>
              <Boton variante={v} cargando onClick={() => setHoja(true)}>Guardando</Boton>
            </div>
          ))}
          <div className="flex flex-wrap gap-3 rounded-2xl p-4" style={{ background: "var(--surface-nav)" }}>
            <BotonEnlace href="#claro" variante="claro">Claro, sobre petróleo</BotonEnlace>
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Pastillas" nota="Siempre icono y texto: nunca solo color.">
        <div className="nx-tarjeta p-5 space-y-3">
          <div className="flex flex-wrap gap-2">{Object.keys(ESTADOS_INCIDENCIA).map((e) => <ChipEstado key={e} estado={e} />)}</div>
          <div className="flex flex-wrap gap-2">{Object.keys(PRIORIDADES_TICKET).map((p) => <ChipPrioridad key={p} prioridad={p} />)}</div>
          <div className="flex flex-wrap gap-2">{Object.keys(CATEGORIAS_INCIDENCIA).map((c) => <ChipCategoria key={c} categoria={c} />)}</div>
          <div className="flex flex-wrap gap-2">{(Object.keys(ESTADOS_CITA) as EstadoCita[]).map((e) => <ChipEstadoCita key={e} estado={e} />)}</div>
          <div className="flex flex-wrap gap-2">
            {(["programada", "en_curso", "vencida", "completada", "cancelada", "archivada"] as const).map((e) => <EtiquetaEstado key={e} estado={e} />)}
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Control segmentado" nota="Como filtro y como pestañas (flechas, Inicio y Fin).">
        <Segmentado
          etiqueta="Forma de ver"
          valor={forma}
          onCambio={setForma}
          opciones={[
            { clave: "lista", texto: "Lista", icono: <LayoutList size={16} aria-hidden="true" /> },
            { clave: "flujo", texto: "Flujo", icono: <Columns3 size={16} aria-hidden="true" /> }
          ]}
        />
        <Segmentado
          etiqueta="Vistas"
          pestanas
          ancho
          valor={pestana}
          onCambio={setPestana}
          opciones={[
            { clave: "atender", texto: "Por atender", cuenta: 12 },
            { clave: "revision", texto: "Con el cliente", cuenta: 3, alerta: true },
            { clave: "cerradas", texto: "Cerradas", deshabilitada: true }
          ]}
        />
      </Seccion>

      <Seccion titulo="Cargando" nota="El hueco tiene la forma de lo que viene.">
        <Esqueleto forma="cifras" />
        <Esqueleto forma="filas" cuantas={2} />
        <Esqueleto forma="tabla" cuantas={3} />
        <Esqueleto forma="tarjetas" cuantas={3} />
      </Seccion>

      <Seccion titulo="Vacío y error">
        <Vacio
          icono={Inbox}
          titulo="No hay pedidos abiertos"
          texto="Cuando entre uno, aparecerá aquí."
          accion={<Boton onClick={() => setHoja(true)} icono={<Plus size={16} aria-hidden="true" />}>Nuevo pedido</Boton>}
        />
        <Vacio compacto titulo="Sin resultados" texto="Prueba con otra palabra o quita un filtro." />
        <ErrorDeBloque mensaje={`Sin conexión: no se pudieron leer los pedidos.${reintentos ? ` Intentos: ${reintentos}.` : ""}`} onReintentar={() => setReintentos((n) => n + 1)} />
      </Seccion>

      <Seccion titulo="Cifras" nota="Toda la tarjeta lleva a su lista. La línea solo sale con historial real.">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TarjetaKpi etiqueta="Recibidos" valor={7} contexto="Esta semana; la pasada, 5" icono={Sparkles} href="#nuevos" serie={[2, 4, 3, 6, 5, 7]} serieEtiqueta="Recibidos por semana" />
          <TarjetaKpi etiqueta="En curso" valor={14} contexto="1 sin asignar" icono={Zap} href="#curso" elegida />
          <TarjetaKpi etiqueta="Con el cliente" valor={0} contexto="Esperan su aprobación" icono={CheckCircle2} />
          <TarjetaKpi etiqueta="Vencidos" valor={3} contexto="El más atrasado, hace 5 días" alerta icono={CalendarClock} href="#semana" />
        </div>
      </Seccion>

      <Seccion titulo="Portada y anillo de la semana">
        <TarjetaHero
          titulo="Buenos días, Persona"
          resumen="2 pedidos esperan revisión y 1 vence esta semana."
          accion={<BotonEnlace href="#bandeja" variante="sobre-rojo" icono={<Inbox size={16} aria-hidden="true" />}>Abrir la bandeja</BotonEnlace>}
          lateral={<AnilloDeProgreso cumplidos={6} total={8} etiqueta="Entregas de la semana" />}
        />
        <div className="nx-tarjeta flex flex-wrap justify-around gap-4 p-5">
          <AnilloDeProgreso cumplidos={0} total={0} etiqueta="Sin nada comprometido" />
          <AnilloDeProgreso cumplidos={2} total={8} etiqueta="Un cuarto" />
          <AnilloDeProgreso cumplidos={8} total={8} etiqueta="Completo" />
        </div>
      </Seccion>

      <Seccion titulo="Agenda del día">
        <div className="grid gap-3 md:grid-cols-2">
          <TarjetaAgenda
            ahora={momento}
            asuntos={[
              { id: "1", tipo: "cita", titulo: "Revisión de avances", hora: "10:30", detalle: "Cliente de ejemplo", href: "#cita" },
              { id: "2", tipo: "vencimiento", titulo: "BAM-0001 · Landing de la campaña de enero", href: "#vence" }
            ]}
          />
          <TarjetaAgenda ahora={momento} asuntos={[]} accion={<BotonEnlace href="#agenda" variante="contorno">Ver la agenda</BotonEnlace>} />
        </div>
      </Seccion>

      <Seccion titulo="Fila de pedido">
        <ul className="nx-tarjeta nx-movimientos p-3">
          <li><FilaDePedido ahora={momento} pedido={pedido({})} /></li>
          <li><FilaDePedido ahora={momento} pedido={pedido({ folio: "BAM-0002", prioridad: "urgente", estado: "pendiente", responsable: null, fechaCompromiso: enDias(-3) })} /></li>
          <li><FilaDePedido ahora={momento} elegida pedido={pedido({ folio: "BAM-0003", prioridad: "media", estado: "en_revision", fechaCompromiso: enDias(1) })} /></li>
          <li><FilaDePedido ahora={momento} pedido={pedido({ folio: "BAM-0004", prioridad: "baja", estado: "resolved", fechaCompromiso: enDias(-10) })} /></li>
        </ul>
      </Seccion>

      <Seccion titulo="Cliente">
        <div className="grid gap-3 md:grid-cols-3">
          <TarjetaCliente href="#cliente" cliente={{ nombre: "Cliente de ejemplo", abiertos: 4, vencidos: 1, proximaEntrega: enDias(2) }} />
          <TarjetaCliente href="#otro" elegida cliente={{ nombre: "Otro cliente de ejemplo", abiertos: 1, vencidos: 0, proximaEntrega: enDias(9) }} />
          <TarjetaCliente cliente={{ nombre: "Sin destino", abiertos: 0, vencidos: 0, proximaEntrega: null }} />
          <TarjetaCliente href="#medida" medida={{ texto: "12 pedidos", parte: 0.6 }} cliente={{ nombre: "En una lista de más a menos", abiertos: 3, vencidos: 1, proximaEntrega: enDias(4) }} />
        </div>
      </Seccion>

      <HojaInferior abierta={hoja} titulo="Hoja de ejemplo" subtitulo="Se cierra con Escape o tocando fuera." onCerrar={() => setHoja(false)}>
        <p className="m-0 text-sm text-bam-muted">En teléfono sube desde abajo; en escritorio se centra.</p>
      </HojaInferior>
    </main>
  );
}
