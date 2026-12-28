import Link from "next/link";
import { ArrowRight, CalendarX2, CheckCircle2, Inbox, Plus, UserX, Zap } from "lucide-react";

import { AnilloDeProgreso } from "@/components/ui/AnilloDeProgreso";
import { BotonEnlace } from "@/components/ui/Boton";
import { Vacio } from "@/components/ui/EstadosDeBloque";
import { FilaDePedido } from "@/components/ui/FilaDePedido";
import { Panel } from "@/components/ui/Panel";
import { ReintentarBloque } from "@/components/ui/ReintentarBloque";
import { TarjetaAgenda, type AsuntoDelDia } from "@/components/ui/TarjetaAgenda";
import { TarjetaHero } from "@/components/ui/TarjetaHero";
import { TarjetaKpi } from "@/components/ui/TarjetaKpi";
import { CATEGORIAS_INCIDENCIA } from "@/lib/categorias-incidencia";
import { partesEnMexico } from "@/lib/citas";
import { direccionDeCorte } from "@/lib/incidencias-filtros";
import type { AgendaDeHoy, CifrasDelInicio, MovimientoPendiente, PulsoDelEquipo as Pulso } from "@/lib/inicio-nexo";
import { contextoDeCifras, nombrarLibres, portadaDelDia } from "@/lib/inicio-textos";
import type { Resultado } from "@/lib/intentar";

export async function PortadaDelInicio({ titulo, cifras }: Readonly<{ titulo: string; cifras: Promise<Resultado<CifrasDelInicio>> }>) {
  const r = await cifras;
  if (!r.ok) {
    return (
      <TarjetaHero
        nivel={1}
        titulo={titulo}
        resumen="No pudimos leer las cifras de hoy. Tus pedidos siguen en la bandeja."
        accion={<BotonEnlace href="/admin-incidencias" variante="sobre-rojo">Abrir la bandeja</BotonEnlace>}
      />
    );
  }
  const { resumen, accion } = portadaDelDia(r.datos);
  const { cumplidas, total } = r.datos.entregas;
  return (
    <TarjetaHero
      nivel={1}
      titulo={titulo}
      resumen={resumen}
      accion={
        <BotonEnlace href={accion.href} variante="sobre-rojo">
          {accion.texto} <ArrowRight size={16} aria-hidden="true" />
        </BotonEnlace>
      }
      lateral={<AnilloDeProgreso cumplidos={cumplidas} total={total} etiqueta="Entregas de la semana" vacio="Nada comprometido" />}
    />
  );
}

export async function CifrasDeInicio({ cifras }: Readonly<{ cifras: Promise<Resultado<CifrasDelInicio>> }>) {
  const r = await cifras;
  if (!r.ok) return <ReintentarBloque mensaje="No se pudieron cargar las cifras." />;
  const c = r.datos;
  const nota = contextoDeCifras(c);
  return (
    <section className="nx-kpis" aria-label="Pedidos de un vistazo">
      <TarjetaKpi etiqueta="Vencidos" valor={c.vencidos} contexto={nota.vencidos} alerta={c.vencidos > 0} icono={CalendarX2} href={direccionDeCorte("vencidos")} />
      <TarjetaKpi etiqueta="En curso" valor={c.enCurso} contexto={nota.enCurso} icono={Zap} href={direccionDeCorte("en_curso")} />
      <TarjetaKpi etiqueta="Con el cliente" valor={c.conElCliente} contexto={nota.conElCliente} icono={CheckCircle2} href={direccionDeCorte("con_cliente")} />
      <TarjetaKpi
        etiqueta="Recibidos"
        valor={c.recibidos.estaSemana}
        contexto={nota.recibidos}
        icono={Inbox}
        href={direccionDeCorte("recibidos")}
        serie={c.recibidos.serie}
        serieEtiqueta="Recibidos por semana"
      />
    </section>
  );
}

export async function SiguienteMovimiento({
  siguientes,
  ahora
}: Readonly<{ siguientes: Promise<Resultado<{ pedidos: MovimientoPendiente[]; total: number }>>; ahora: Date }>) {
  const r = await siguientes;
  const id = "inicio-siguiente";
  const titulo = "Tu siguiente movimiento";
  if (!r.ok) return <Panel id={id} titulo={titulo}><ReintentarBloque mensaje="No se pudo cargar esta lista." /></Panel>;
  const { pedidos, total } = r.datos;
  if (pedidos.length === 0) {
    return (
      <Panel id={id} titulo={titulo}>
        <Vacio
          compacto
          titulo="No hay pedidos abiertos esperando a BAM"
          accion={<BotonEnlace href="/reportes" variante="contorno" icono={<Plus size={16} aria-hidden="true" />}>Crear un pedido</BotonEnlace>}
        />
      </Panel>
    );
  }
  return (
    <Panel
      id={id}
      titulo={titulo}
      // En teléfono y tableta se ven tres; el resto de la lista solo cabe en escritorio.
      cuenta={
        <p className="nx-inicio__cuenta">
          <span className="nx-inicio__cuenta--corta">{Math.min(3, pedidos.length)} de {total}</span>
          <span className="nx-inicio__cuenta--larga">{pedidos.length} de {total}</span>
        </p>
      }
      enlace={
        <Link href="/admin-incidencias" className="nx-enlace">
          Toda la bandeja <ArrowRight size={16} aria-hidden="true" />
        </Link>
      }
    >
      <ul className="nx-movimientos nx-inicio__lista">
        {pedidos.map((p) => (
          <li key={p.id}>
            <FilaDePedido ahora={ahora} pedido={{ ...p, categoria: CATEGORIAS_INCIDENCIA[p.categoria]?.label ?? p.categoria }} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export async function HoyEnLaAgenda({ agenda, ahora }: Readonly<{ agenda: Promise<Resultado<AgendaDeHoy>>; ahora: Date }>) {
  const r = await agenda;
  const verAgenda = (
    <Link href="/equipo" className="nx-enlace">
      Ver la agenda <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
  if (!r.ok) return <TarjetaAgenda ahora={ahora} asuntos={[]} accion={verAgenda} aviso={<ReintentarBloque mensaje="No se pudo cargar lo de hoy." />} />;
  const { citas, vencimientos, totalVencimientos } = r.datos;
  const asuntos: AsuntoDelDia[] = [
    ...citas.map((c) => ({ id: c.id, tipo: "cita" as const, titulo: c.motivo, hora: partesEnMexico(c.inicio).hora, detalle: c.cliente, href: "/citas" })),
    ...vencimientos.map((v) => ({ id: v.id, tipo: "vencimiento" as const, titulo: v.titulo, href: `/tickets/${v.id}` }))
  ];
  return (
    <TarjetaAgenda
      ahora={ahora}
      asuntos={asuntos}
      accion={
        <>
          {totalVencimientos > vencimientos.length ? (
            <Link href={direccionDeCorte("hoy")} className="nx-enlace">Los {totalVencimientos} que vencen hoy</Link>
          ) : null}
          {verAgenda}
        </>
      }
    />
  );
}

export async function PulsoDelEquipo({ pulso }: Readonly<{ pulso: Promise<Resultado<Pulso>> }>) {
  const r = await pulso;
  const id = "inicio-pulso";
  const titulo = "Pulso del equipo";
  if (!r.ok) return <Panel id={id} titulo={titulo}><ReintentarBloque mensaje="No se pudo cargar esta parte. El resto de Inicio sigue al día." /></Panel>;
  const { personas, otras, libres, sinResponsable } = r.datos;
  const maximo = Math.max(1, ...personas.map((p) => p.abiertos));
  return (
    <Panel id={id} titulo={titulo}>
      {personas.length === 0 ? (
        <Vacio compacto titulo="Nadie tiene pedidos abiertos todavía" />
      ) : (
        <ul className="nx-pulso-equipo">
          {personas.map((p) => (
            <li key={p.id}>
              <Link href={`/admin-incidencias?responsable=${p.id}`} className="nx-pulso-equipo__persona">
                <span className="nx-pulso-equipo__nombre">{p.nombre}</span>
                <span className="nx-pulso-equipo__cifra">
                  {p.abiertos} {p.abiertos === 1 ? "abierto" : "abiertos"}
                  {p.vencidos ? <strong> · {p.vencidos} {p.vencidos === 1 ? "vencido" : "vencidos"}</strong> : null}
                </span>
                <span className="nx-barra" aria-hidden="true">
                  <span style={{ transform: `scaleX(${p.abiertos / maximo})` }} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {otras ? <p className="nx-pulso-equipo__nota">Y {otras} {otras === 1 ? "persona" : "personas"} más con pedidos.</p> : null}
      {libres.length ? <p className="nx-pulso-equipo__nota">Sin pedidos abiertos: {nombrarLibres(libres)}.</p> : null}
      {sinResponsable ? (
        <Link href="/admin-incidencias?responsable=sin" className="nx-sin-asignar">
          <UserX size={16} aria-hidden="true" />
          {sinResponsable === 1 ? "1 pedido sin responsable" : `${sinResponsable} pedidos sin responsable`}
          <span className="nx-sin-asignar__accion">
            Repartir <ArrowRight size={16} aria-hidden="true" />
          </span>
        </Link>
      ) : null}
    </Panel>
  );
}
