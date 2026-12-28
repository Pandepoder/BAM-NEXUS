import Link from "next/link";
import { ChevronDown, CircleCheck, Hourglass, Inbox, PackageCheck, Plus } from "lucide-react";

import { BotonEnlace } from "@/components/ui/Boton";
import { Vacio } from "@/components/ui/EstadosDeBloque";
import { Panel } from "@/components/ui/Panel";
import { ReintentarBloque } from "@/components/ui/ReintentarBloque";
import { TarjetaKpi } from "@/components/ui/TarjetaKpi";
import type { AnalisisDemografico } from "@/lib/analisis-demografico";
import type { AnalisisDeClientes, AnalisisDePedidos, CargaDeDepartamento } from "@/lib/analisis-pedidos";
import { contextoDelAnalisis, detalleDeEstados, ETAPAS_DE_CARGA, etapasDe, porcentajeATiempo } from "@/lib/analisis-textos";
import { CATEGORIAS_INCIDENCIA } from "@/lib/categorias-incidencia";
import { direccionDeCorte } from "@/lib/incidencias-filtros";
import type { Resultado } from "@/lib/intentar";

import { TITULO_CARGA, TITULO_SEMANAS } from "./AnalisisCargando";
import AnalyticsClient from "./AnalyticsClient";
import { ClientesClient } from "./ClientesClient";
import { SemanasClient } from "./SemanasClient";

const CrearPedido = () => (
  <BotonEnlace href="/reportes" variante="contorno" icono={<Plus size={16} aria-hidden="true" />}>Crear un pedido</BotonEnlace>
);

export async function CifrasDePedidos({ analisis }: Readonly<{ analisis: Promise<Resultado<AnalisisDePedidos>> }>) {
  const r = await analisis;
  if (!r.ok) return <ReintentarBloque mensaje="No se pudieron cargar las cifras." />;
  const a = r.datos;
  if (a.total === 0) return <Vacio titulo="Todavía no hay pedidos que analizar" texto="Las cifras aparecen con el primer pedido." accion={<CrearPedido />} />;
  const nota = contextoDelAnalisis(a);
  const { aTiempo, tarde } = a.puntualidad;
  return (
    <section aria-label="Pedidos del periodo">
      <div className="nx-kpis">
        <TarjetaKpi
          etiqueta="Recibidos"
          valor={a.recibidos}
          contexto={nota.recibidos}
          icono={Inbox}
          href={direccionDeCorte("recibidos", a.semanas)}
          serie={a.porSemana.map((s) => s.recibidos)}
          serieEtiqueta="Recibidos por semana"
        />
        <TarjetaKpi
          etiqueta="Cerrados"
          valor={a.cerrados}
          contexto={nota.cerrados}
          icono={PackageCheck}
          href={direccionDeCorte("cerrados", a.semanas)}
          serie={a.cerrados ? a.porSemana.map((s) => s.cerrados) : undefined}
          serieEtiqueta="Cerrados por semana"
        />
        <TarjetaKpi
          etiqueta="A tiempo"
          valor={porcentajeATiempo(a.puntualidad)}
          sufijo="%"
          contexto={nota.aTiempo}
          alerta={tarde > 0}
          icono={CircleCheck}
          // La lista explica lo que falló; si nada falló, enseña lo entregado.
          href={direccionDeCorte(tarde === 0 && aTiempo > 0 ? "entregados" : "tarde", a.semanas)}
        />
        <TarjetaKpi etiqueta="Días para entregar" valor={a.medianaDeDias} contexto={nota.dias} icono={Hourglass} href={direccionDeCorte("entregados", a.semanas)} />
      </div>
      {a.cerradosSinFecha ? (
        <p className="nx-analisis__nota">
          {a.cerradosSinFecha === 1 ? "1 pedido cerrado no guarda cuándo se cerró y no entra" : `${a.cerradosSinFecha} pedidos cerrados no guardan cuándo se cerraron y no entran`} en estas cifras.
        </p>
      ) : null}
    </section>
  );
}

export async function SemanaASemana({ analisis }: Readonly<{ analisis: Promise<Resultado<AnalisisDePedidos>> }>) {
  const r = await analisis;
  const id = "analisis-semanas";
  if (!r.ok) return <Panel id={id} titulo={TITULO_SEMANAS}><ReintentarBloque mensaje="No se pudo cargar esta gráfica." /></Panel>;
  if (r.datos.total === 0) return null;
  return (
    <Panel id={id} titulo={TITULO_SEMANAS}>
      <SemanasClient semanas={r.datos.porSemana} />
    </Panel>
  );
}

export async function CargaDeTrabajo({ carga, analisis }: Readonly<{ carga: Promise<Resultado<CargaDeDepartamento[]>>; analisis: Promise<Resultado<AnalisisDePedidos>> }>) {
  const r = await carga;
  const id = "analisis-carga";
  if (!r.ok) return <Panel id={id} titulo={TITULO_CARGA}><ReintentarBloque mensaje="No se pudo cargar esta parte." /></Panel>;
  const maximo = Math.max(...r.datos.map((d) => d.total));
  if (maximo === 0) {
    // Sin ningún pedido, el aviso de arriba ya lo dice y ya ofrece crear uno.
    const a = await analisis;
    if (a.ok && a.datos.total === 0) return null;
    return (
      <Panel id={id} titulo={TITULO_CARGA}>
        <Vacio compacto titulo="No hay pedidos abiertos" accion={<CrearPedido />} />
      </Panel>
    );
  }
  return (
    <Panel id={id} titulo={TITULO_CARGA}>
      <ul className="nx-leyenda" aria-hidden="true">
        {ETAPAS_DE_CARGA.map((e, i) => (
          <li key={e.clave}><span className={`nx-muestra nx-serie--${i + 1}`} />{e.texto}</li>
        ))}
      </ul>
      <ul className="nx-carga">
        {r.datos.map((d) => {
          const nombre = CATEGORIAS_INCIDENCIA[d.categoria]?.label ?? d.categoria;
          const fila = (
            <>
              <span>{nombre}</span>
              <strong>{d.total} {d.total === 1 ? "abierto" : "abiertos"}</strong>
              {d.total ? (
                <>
                  <span className="nx-carga__barra" aria-hidden="true">
                    {etapasDe(d).map((e, i) => (e.total ? <span key={e.clave} className={`nx-serie--${i + 1}`} style={{ width: `${(e.total / maximo) * 100}%` }} /> : null))}
                  </span>
                  <span className="nx-carga__detalle">{detalleDeEstados(d)}</span>
                </>
              ) : null}
            </>
          );
          return (
            <li key={d.categoria}>
              {d.total ? <Link href={`/admin-incidencias?categoria=${d.categoria}`} className="nx-carga__fila">{fila}</Link> : <div className="nx-carga__fila">{fila}</div>}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export async function ClientesEnNumeros({ clientes }: Readonly<{ clientes: Promise<Resultado<AnalisisDeClientes>> }>) {
  const r = await clientes;
  if (!r.ok) return <ReintentarBloque mensaje="No se pudieron cargar los clientes." />;
  if (r.datos.clientes.length === 0) return <Vacio titulo="Ningún cliente tiene pedidos todavía" texto="Al crear un pedido puedes elegir de qué cliente es." accion={<CrearPedido />} />;
  return <ClientesClient {...r.datos} />;
}

export async function ContactosEnNumeros({ contactos }: Readonly<{ contactos: Promise<Resultado<AnalisisDemografico>> }>) {
  const r = await contactos;
  if (!r.ok) return <ReintentarBloque mensaje="No se pudieron cargar los contactos." />;
  return <AnalyticsClient analisis={r.datos} />;
}

const DEFINICIONES = [
  ["Periodo", "Semanas completas de lunes a domingo, en hora de Ciudad de México. La última es la actual, que sigue abierta."],
  ["Cerrados", "Pedidos que salieron de la bandeja: entregados, rechazados o archivados. Cuenta el día en que salieron, no el día en que se archivaron."],
  ["A tiempo", "De los pedidos cuya fecha ya pasó, los que BAM envió a revisión ese día o antes. Lo que tarde el cliente en aprobar no cuenta en contra. Los rechazados y los archivados sin entregar no entran."],
  ["Días para entregar", "Días de calendario entre que llega el pedido y se entrega. Es la mediana: la mitad tardó menos y la mitad, más."]
] as const;

export function ComoSeMide() {
  return (
    <details className="nx-tarjeta nx-panel nx-detalle">
      <summary>Cómo se mide <ChevronDown size={16} aria-hidden="true" /></summary>
      <dl>
        {DEFINICIONES.map(([termino, texto]) => (
          <div key={termino}><dt>{termino}</dt><dd>{texto}</dd></div>
        ))}
      </dl>
    </details>
  );
}
