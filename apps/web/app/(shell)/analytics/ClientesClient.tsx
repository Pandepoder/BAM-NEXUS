"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Cell, Pie, PieChart, Tooltip } from "recharts";

import { TITULO_REPARTO } from "./AnalisisCargando";
import { Boton } from "@/components/ui/Boton";
import { Vacio } from "@/components/ui/EstadosDeBloque";
import { Panel } from "@/components/ui/Panel";
import { Segmentado } from "@/components/ui/Segmentado";
import { TarjetaCliente } from "@/components/ui/TarjetaCliente";
import type { AnalisisDeClientes } from "@/lib/analisis-pedidos";
import { rescatarFoco } from "@/lib/foco";
import { direccionDeCliente, FILTROS_DE_CLIENTES, ordenarClientes, porcionesDeClientes, type FiltroDeClientes, type PorcionDeClientes } from "@/lib/analisis-textos";

const DE_ENTRADA = 8;
const contar = (n: number, filtro: FiltroDeClientes) => `${n.toLocaleString("es-MX")} ${n === 1 ? FILTROS_DE_CLIENTES[filtro].unidad.slice(0, -1) : FILTROS_DE_CLIENTES[filtro].unidad}`;

/** Los clientes de más a menos. El filtro decide a quién se ve y qué se cuenta, también en la dona. */
export function ClientesClient({ clientes, internos }: Readonly<AnalisisDeClientes>) {
  const [filtro, setFiltro] = useState<FiltroDeClientes>("pedidos");
  const [todos, setTodos] = useState(false);
  const refLista = useRef<HTMLElement>(null);
  const lista = ordenarClientes(clientes, filtro);
  const maximo = lista[0]?.[filtro] ?? 1;
  const visibles = todos ? lista : lista.slice(0, DE_ENTRADA);

  return (
    <div className="nx-analisis__clientes">
      <div className="nx-analisis__filtro">
        <Segmentado
          etiqueta="Qué clientes ver"
          valor={filtro}
          onCambio={(f) => {
            setFiltro(f);
            setTodos(false);
          }}
          opciones={(Object.keys(FILTROS_DE_CLIENTES) as FiltroDeClientes[]).map((f) => ({
            clave: f,
            texto: FILTROS_DE_CLIENTES[f].texto,
            cuenta: ordenarClientes(clientes, f).length,
            alerta: f === "vencidos"
          }))}
        />
      </div>
      <section ref={refLista} tabIndex={-1} className="nx-analisis__lista" aria-label="Clientes, de más a menos">
        {lista.length === 0 ? (
          <Vacio
            titulo={filtro === "vencidos" ? "Ningún cliente tiene pedidos vencidos" : "Ningún cliente tiene pedidos abiertos"}
            accion={<Boton variante="contorno" onClick={() => { setFiltro("pedidos"); rescatarFoco(refLista.current); }}>Ver todos los clientes</Boton>}
          />
        ) : (
          <ol className="nx-clientes">
            {visibles.map((c) => (
              <li key={c.id}>
                <TarjetaCliente cliente={c} href={direccionDeCliente(c.id, filtro)} medida={{ texto: contar(c[filtro], filtro), parte: c[filtro] / maximo }} />
              </li>
            ))}
          </ol>
        )}
        {lista.length > visibles.length || internos[filtro] ? (
          <div className="nx-clientes__pie">
            {lista.length > visibles.length ? <Boton variante="contorno" onClick={() => { setTodos(true); rescatarFoco(refLista.current); }}>Ver los {lista.length} clientes</Boton> : null}
            {internos[filtro] ? (
              <Link href={direccionDeCliente("sin", filtro)} className="nx-enlace">
                {contar(internos[filtro], filtro)} de BAM, sin cliente <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
      {lista.length > 1 ? (
        <div className="nx-analisis__reparto">
          <Panel id="analisis-reparto" titulo={TITULO_REPARTO}>
            <Reparto porciones={porcionesDeClientes(clientes, filtro)} filtro={filtro} />
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function Reparto({ porciones, filtro }: Readonly<{ porciones: PorcionDeClientes[]; filtro: FiltroDeClientes }>) {
  const total = porciones.reduce((n, p) => n + p.total, 0);
  return (
    <div className="nx-dona">
      <div className="nx-dona__dibujo" aria-hidden="true">
        <PieChart width={200} height={200} accessibilityLayer={false}>
          <Pie data={porciones} dataKey="total" nameKey="nombre" innerRadius={68} outerRadius={98} paddingAngle={porciones.length > 1 ? 2 : 0} startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
            {porciones.map((p) => <Cell key={p.id} className={`nx-serie--${p.color}`} />)}
          </Pie>
          <Tooltip
            isAnimationActive={false}
            content={({ active, payload }) => {
              const p = active ? (payload?.[0]?.payload as PorcionDeClientes | undefined) : undefined;
              return p ? (
                <div className="nx-globo">
                  <p><span className={`nx-muestra nx-serie--${p.color}`} />{p.nombre}</p>
                  <p><strong>{contar(p.total, filtro)}</strong> {p.porcentaje}%</p>
                </div>
              ) : null;
            }}
          />
        </PieChart>
        <div className="nx-dona__centro"><strong>{total.toLocaleString("es-MX")}</strong>{FILTROS_DE_CLIENTES[filtro].unidad}</div>
      </div>
      <ul>
        {porciones.map((p) => (
          <li key={p.id}>
            <span className={`nx-muestra nx-serie--${p.color}`} aria-hidden="true" />
            <span className="nx-dona__nombre">{p.nombre}</span>
            <span>{contar(p.total, filtro)}</span>
            <span>{p.porcentaje}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
