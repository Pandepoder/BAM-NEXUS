"use client";

import Link from "next/link";
import { CircleHelp, UserCheck, UserX } from "lucide-react";

import { ChipPrioridad, ICONO_DE_ESTADO } from "@/components/nexus/Chips";
import { FechaDeEntrega } from "@/components/ui/FechaDeEntrega";
import { CATEGORIAS_INCIDENCIA } from "@/lib/categorias-incidencia";
import { ESTADOS_INCIDENCIA } from "@/lib/estados-incidencia";
import type { FilaDeIncidencia } from "@/lib/incidencias-consulta";

/** El recorrido de un pedido, de la llegada a la entrega. Lo cerrado solo aparece si la vista lo trae. */
const ORDEN_DEL_FLUJO = ["pendiente", "active", "in_progress", "cambios_solicitados", "en_revision", "resolved", "rechazada", "archived"];
const ABIERTOS = new Set(["pendiente", "active", "in_progress", "cambios_solicitados", "en_revision"]);
const NOMBRE_EN_FLUJO: Record<string, string> = { en_revision: "Con el cliente" };
const PESO_DE_PRIORIDAD: Record<string, number> = { urgente: 0, alta: 1, media: 2, baja: 3 };

/** Dentro de cada columna, primero lo urgente y luego lo que vence antes. */
function enOrden(a: FilaDeIncidencia, b: FilaDeIncidencia): number {
  const prioridad = (PESO_DE_PRIORIDAD[a.prioridad] ?? 2) - (PESO_DE_PRIORIDAD[b.prioridad] ?? 2);
  if (prioridad !== 0) return prioridad;
  const vence = (f: FilaDeIncidencia) => (f.fechaCompromiso ? new Date(f.fechaCompromiso).getTime() : Number.POSITIVE_INFINITY);
  return vence(a) - vence(b);
}

/**
 * Vista «Flujo» de la bandeja: los pedidos de la página actual, en columnas por estado. Cada tarjeta abre
 * el detalle, donde se cambia el estado; aquí no se arrastra nada para no mover un pedido por accidente.
 */
export function FlujoDePedidos({ filas, ahora }: { filas: FilaDeIncidencia[]; ahora: Date }) {
  const presentes = new Set(filas.map((f) => f.estado));
  const columnas = ORDEN_DEL_FLUJO.filter((e) => ABIERTOS.has(e) || presentes.has(e));
  const otras = [...presentes].filter((e) => !ORDEN_DEL_FLUJO.includes(e));

  return (
    <div className="nx-flujo" role="region" aria-label="Pedidos por estado">
      {[...columnas, ...otras].map((estado) => {
        const info = ESTADOS_INCIDENCIA[estado];
        const Icono = ICONO_DE_ESTADO[estado] ?? CircleHelp;
        const propias = filas.filter((f) => f.estado === estado).sort(enOrden);
        return (
          <section key={estado} className="nx-flujo__columna" aria-labelledby={`flujo-${estado}`}>
            <header className="nx-flujo__cabeza">
              <Icono size={15} style={info ? { color: `color-mix(in srgb, ${info.color} var(--tinte-propio), white)` } : undefined} aria-hidden="true" />
              <h2 id={`flujo-${estado}`}>{NOMBRE_EN_FLUJO[estado] ?? info?.label ?? estado}</h2>
              <span className="nx-flujo__cuenta">{propias.length}</span>
            </header>
            {propias.length === 0 ? (
              <p className="nx-flujo__vacio">Nada aquí.</p>
            ) : (
              <ul className="nx-flujo__lista">
                {propias.map((f) => {
                  return (
                    <li key={f.id}>
                      <Link href={`/tickets/${f.id}`} className="nx-flujo__tarjeta">
                        <span className="nx-flujo__fila">
                          <span className="nx-folio">{f.folio ?? "Sin folio"}</span>
                          <ChipPrioridad prioridad={f.prioridad} />
                        </span>
                        <span className="nx-flujo__titulo">{f.titulo}</span>
                        <span className="nx-flujo__dato">
                          {CATEGORIAS_INCIDENCIA[f.categoria]?.label ?? f.categoria}
                          {f.clienteNombre ? ` · ${f.clienteNombre}` : ""}
                        </span>
                        <span className="nx-flujo__fila nx-flujo__pie">
                          {f.sinAsignar ? (
                            <span className="nx-flujo__sin"><UserX size={13} aria-hidden="true" /> Sin asignar</span>
                          ) : (
                            <span><UserCheck size={13} aria-hidden="true" /> {f.atiendePersona ?? f.atiendeEquipo ?? "Asignado"}</span>
                          )}
                          <FechaDeEntrega fecha={f.fechaCompromiso} ahora={ahora} cerrado={info?.cerrada ?? false} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
