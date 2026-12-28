"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Calendar, Check, ChevronRight, Clock, Eye, FilePlus2, MessageSquare, Paperclip } from "lucide-react";

import { ChipCategoria, ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { MosaicoDepartamentos } from "@/components/nexus/MosaicoDepartamentos";
import { Saludo } from "@/components/nexus/Saludo";
import { Boton } from "@/components/ui/Boton";
import { Vacio } from "@/components/ui/EstadosDeBloque";
import { Segmentado } from "@/components/ui/Segmentado";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";
import type { TicketDeCliente } from "@/lib/tickets-detalle";

type FiltroTab = "activos" | "revision" | "cerrados" | "todos";

/** El recorrido que ve el cliente, sin los pasos internos de BAM. */
const PASOS = ["Recibido", "En curso", "En revisión", "Entregado"] as const;

/** En qué paso va un pedido; `null` si no sigue el recorrido (rechazado o cancelado). */
function pasoDelPedido(estado: string): number | null {
  if (estado === "pendiente") return 0;
  if (estado === "active" || estado === "in_progress" || estado === "cambios_solicitados") return 1;
  if (estado === "en_revision") return 2;
  if (estado === "resolved" || estado === "archived") return 4;
  return null;
}

function Seguimiento({ estado }: { estado: string }) {
  const paso = pasoDelPedido(estado);
  if (paso === null) return null;
  return (
    <div className="nx-seguimiento-bloque" aria-label={`Avance: ${PASOS[Math.min(paso, 3)]}`}>
      <div className="nx-seguimiento" aria-hidden="true">
        {PASOS.map((nombre, i) => (
          <span key={nombre} className="contents">
            {i > 0 ? <span className={`nx-seguimiento__tramo ${i < paso ? "nx-seguimiento__tramo--hecho" : i === paso ? "nx-seguimiento__tramo--actual" : ""}`} /> : null}
            <span className={`nx-seguimiento__punto ${i < paso ? "nx-seguimiento__punto--hecho" : i === paso ? "nx-seguimiento__punto--actual" : ""}`}>
              {i < paso ? <Check size={14} strokeWidth={3} /> : null}
            </span>
          </span>
        ))}
      </div>
      <div className="nx-seguimiento__etiquetas" aria-hidden="true">
        {PASOS.map((nombre, i) => (
          <span key={nombre} className={i === paso ? "es-actual" : undefined}>{estado === "cambios_solicitados" && i === 1 ? "Ajustando" : nombre}</span>
        ))}
      </div>
    </div>
  );
}

export function MisTicketsClient({
  tickets,
  nombreCliente,
  empresaCliente
}: {
  tickets: TicketDeCliente[];
  nombreCliente: string;
  empresaCliente: string | null;
}) {
  const [tab, setTab] = useState<FiltroTab>("activos");

  const primerNombre = nombreCliente.trim().split(/\s+/)[0] || nombreCliente;
  const porRevisar = useMemo(() => tickets.filter((t) => t.estado === "en_revision"), [tickets]);

  const conteos = useMemo(() => {
    let activos = 0;
    let cerrados = 0;
    for (const t of tickets) {
      if (ESTADOS_INCIDENCIA[t.estado]?.cerrada) cerrados += 1;
      else activos += 1;
    }
    return { activos, revision: porRevisar.length, cerrados, todos: tickets.length };
  }, [tickets, porRevisar]);

  const filtrados = useMemo(() => {
    return tickets.filter((t) => {
      const cerrada = Boolean(ESTADOS_INCIDENCIA[t.estado]?.cerrada);
      if (tab === "activos") return !cerrada;
      if (tab === "revision") return t.estado === "en_revision";
      if (tab === "cerrados") return cerrada;
      return true;
    });
  }, [tickets, tab]);

  const mosaico = (
    <section aria-labelledby="atajos-titulo" className="space-y-4">
      <div>
        <h2 id="atajos-titulo" className="nx-titular-doble nx-titular-doble--derecha">
          <span>¿Qué necesitas</span> <span>hoy?</span>
        </h2>
        {tickets.length === 0 ? (
          <p className="mt-2 text-sm text-bam-muted md:text-right">Todavía no has enviado ningún pedido. Elige un área para empezar.</p>
        ) : null}
      </div>
      <MosaicoDepartamentos href={(clave) => `/mis-tickets/nuevo?categoria=${clave}`} detalle={(_, descripcion) => descripcion} />
    </section>
  );

  return (
    <div className="workspace-page max-w-5xl mx-auto p-4 sm:p-6 space-y-8">
      <Saludo
        id="portal-saludo"
        saludo="Hola"
        nombre={primerNombre}
        foto="/brand/fotos/portada.webp"
        texto="Sigue el avance de tus pedidos, descarga entregables y escríbele directo al equipo de BAM."
        extra={
          empresaCliente ? (
            <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#eae2b7]/30 text-xs font-bold text-[#eae2b7]">
              <Building2 size={13} className="text-[#FBBF48]" aria-hidden="true" />
              {empresaCliente}
            </span>
          ) : null
        }
      >
        <Link href="/mis-tickets/nuevo" className="nx-boton nx-boton--primario shrink-0">
          <FilePlus2 size={18} aria-hidden="true" /> Nuevo pedido
        </Link>
      </Saludo>

      {porRevisar.length > 0 ? (
        <section className="nx-revision" aria-labelledby="revision-titulo">
          <div className="nx-revision__icono" aria-hidden="true"><Eye size={20} /></div>
          <div className="min-w-0 flex-1">
            <h2 id="revision-titulo">
              {porRevisar.length === 1 ? "Tienes una entrega esperando tu visto bueno" : `Tienes ${porRevisar.length} entregas esperando tu visto bueno`}
            </h2>
            <p>Revísala y apruébala, o pide ajustes desde el mismo pedido.</p>
            <ul className="nx-revision__lista">
              {porRevisar.slice(0, 3).map((t) => (
                <li key={t.id}>
                  <Link href={`/tickets/${t.id}`} className="nx-revision__enlace">
                    <span className="nx-folio">{t.folio ?? "Pedido"}</span>
                    <span className="min-w-0 flex-1 truncate">{t.titulo}</span>
                    <span className="nx-revision__accion">Revisar entrega <ChevronRight size={15} aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {tickets.length === 0 ? (
        mosaico
      ) : (
        <>
          <section aria-labelledby="pedidos-titulo" className="space-y-4">
            <h2 id="pedidos-titulo" className="nx-titular-doble">
              <span>Tus</span> <span>pedidos</span>
            </h2>

            <Segmentado
              etiqueta="Qué pedidos ver"
              valor={tab}
              onCambio={setTab}
              opciones={[
                { clave: "activos", texto: "Activos", cuenta: conteos.activos },
                { clave: "revision", texto: "En revisión", cuenta: conteos.revision },
                { clave: "cerrados", texto: "Entregados", cuenta: conteos.cerrados },
                { clave: "todos", texto: "Todos", cuenta: conteos.todos }
              ]}
            />

            {filtrados.length === 0 ? (
              <Vacio
                titulo="No hay pedidos en esta vista"
                accion={tab === "todos" ? undefined : <Boton variante="contorno" onClick={() => setTab("todos")}>Ver todos</Boton>}
              />
            ) : (
              <ul className="space-y-3">
                {filtrados.map((t) => {
                  return (
                    <li key={t.id}>
                      <Link href={`/tickets/${t.id}`} className="nx-pedido group">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {t.folio ? <span className="nx-folio text-xs text-bam-muted mr-1">{t.folio}</span> : null}
                          <ChipCategoria categoria={t.categoria} />
                          <ChipEstado estado={t.estado} />
                          <ChipPrioridad prioridad={t.prioridad} />
                        </div>

                        <h3 className="text-base font-bold text-bam-night group-hover:text-bam-crimsonDark transition-colors">{t.titulo}</h3>
                        <p className="text-sm text-bam-muted line-clamp-2">{t.descripcion}</p>

                        <Seguimiento estado={t.estado} />

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-bam-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} aria-hidden="true" />
                            Enviado el {new Date(t.creada).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" })}
                          </span>
                          {t.fechaCompromiso ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-bam-night">
                              <Calendar size={13} aria-hidden="true" />
                              Entrega estimada: {new Date(t.fechaCompromiso).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" })}
                            </span>
                          ) : null}
                          {t.adjuntosCount > 0 ? (
                            <span className="inline-flex items-center gap-1"><Paperclip size={13} aria-hidden="true" /> {t.adjuntosCount}</span>
                          ) : null}
                          {t.comentariosCount > 0 ? (
                            <span className="inline-flex items-center gap-1"><MessageSquare size={13} aria-hidden="true" /> {t.comentariosCount}</span>
                          ) : null}
                          <span className="ml-auto inline-flex items-center gap-1 font-bold text-bam-night group-hover:translate-x-0.5 transition-transform">
                            {t.estado === "en_revision" ? "Revisar entrega" : "Abrir"} <ChevronRight size={15} aria-hidden="true" />
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {mosaico}
        </>
      )}
    </div>
  );
}
