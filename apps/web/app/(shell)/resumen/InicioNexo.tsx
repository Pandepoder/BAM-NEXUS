import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, Inbox, Sparkles, UserX, Zap } from "lucide-react";

import type { ModuloDelNexo } from "@tonala/ui";

import { ChipEstado, ChipPrioridad } from "@/components/nexus/Chips";
import { CATEGORIAS_INCIDENCIA } from "@/lib/categorias-incidencia";
import { cuandoVence } from "@/lib/fechas-nexo";
import type { DatosDelInicio } from "@/lib/inicio-nexo";

type Props = {
  saludo: string;
  nombre: string;
  ahora: string;
  datos: DatosDelInicio;
  /** Los módulos que este rol abre, con solo las pantallas que le corresponden. */
  modulos: ModuloDelNexo[];
  puedeAbrirBandeja: boolean;
  puedeAbrirAgenda: boolean;
};

function resumenDelDia(d: DatosDelInicio["indicadores"]): string {
  const partes: string[] = [];
  if (d.porRevisar) partes.push(d.porRevisar === 1 ? "1 pedido espera tu revisión" : `${d.porRevisar} pedidos esperan revisión`);
  if (d.vencidos) partes.push(d.vencidos === 1 ? "1 ya venció" : `${d.vencidos} ya vencieron`);
  if (d.vencenEstaSemana) partes.push(d.vencenEstaSemana === 1 ? "1 vence esta semana" : `${d.vencenEstaSemana} vencen esta semana`);
  if (partes.length === 0) return "Todo en orden: no hay pedidos esperando revisión ni fechas encima.";
  return `${partes.join(", ").replace(/, ([^,]*)$/, " y $1")}.`;
}

export function InicioNexo({ saludo, nombre, ahora, datos, modulos, puedeAbrirBandeja, puedeAbrirAgenda }: Props) {
  const { indicadores: k, siguientes, pulso } = datos;
  const momento = new Date(ahora);
  const maximo = Math.max(1, ...pulso.map((p) => p.abiertos));
  const bandeja = (consulta = "") => `/admin-incidencias${consulta}`;

  const tarjetas = [
    { clave: "nuevos", titulo: "Nuevos hoy", valor: k.nuevosHoy, nota: `${k.porRevisar} por revisar`, acento: "#F07F12", icono: Sparkles, href: puedeAbrirBandeja ? bandeja("?por_aceptar=1") : null },
    { clave: "curso", titulo: "En curso", valor: k.enCurso, nota: k.sinAsignar ? `${k.sinAsignar} sin asignar` : "Todos tienen responsable", acento: "#D72828", icono: Zap, href: puedeAbrirBandeja ? bandeja(k.sinAsignar ? "?responsable=sin" : "") : null },
    { clave: "revision", titulo: "Con el cliente", valor: k.enRevisionCliente, nota: "Esperan su aprobación", acento: "#FBBF48", icono: CheckCircle2, href: null },
    { clave: "semana", titulo: "Vencen esta semana", valor: k.vencenEstaSemana, nota: k.vencidos ? `${k.vencidos} vencidos` : "Nada vencido", acento: "#5E8DA7", icono: CalendarClock, href: null, alerta: k.vencidos > 0 }
  ];

  return (
    <div className="nx-inicio">
      <section className="nx-inicio__hero nx-tarjeta nx-tarjeta--noche" aria-labelledby="inicio-saludo">
        <div className="nx-inicio__hero-texto">
          <p className="nx-kicker nx-kicker--claro">BAM NEXUS · Inicio</p>
          <h1 id="inicio-saludo">{saludo}, {nombre}.</h1>
          <p>{resumenDelDia(k)}</p>
        </div>
        <div className="nx-inicio__hero-acciones">
          {puedeAbrirBandeja ? (
            <Link href={bandeja()} className="nx-boton nx-boton--primario">
              <Inbox size={18} aria-hidden="true" /> Abrir la bandeja
            </Link>
          ) : null}
          {puedeAbrirAgenda ? (
            <Link href="/equipo" className="nx-boton nx-boton--claro">
              <CalendarClock size={18} aria-hidden="true" /> Ver la agenda
            </Link>
          ) : null}
        </div>
        <div className="nx-pulso nx-inicio__hero-pulso" aria-hidden="true" />
      </section>

      <section className="nx-inicio__kpis" aria-label="Pedidos de un vistazo">
        {tarjetas.map(({ clave, titulo, valor, nota, acento, icono: Icono, href, alerta }) => {
          const contenido = (
            <>
              <span className="nx-kpi__icono" style={{ color: acento }} aria-hidden="true"><Icono size={18} /></span>
              <span className="nx-kpi__titulo">{titulo}</span>
              <strong className="nx-kpi__valor">{valor}</strong>
              <span className={alerta ? "nx-kpi__nota nx-kpi__nota--alerta" : "nx-kpi__nota"}>{nota}</span>
              <span className="nx-kpi__barra" style={{ background: acento }} aria-hidden="true" />
            </>
          );
          return href ? (
            <Link key={clave} href={href} className="nx-kpi nx-kpi--enlace">{contenido}</Link>
          ) : (
            <div key={clave} className="nx-kpi">{contenido}</div>
          );
        })}
      </section>

      <div className="nx-inicio__columnas">
        <section className="nx-tarjeta nx-inicio__panel" aria-labelledby="inicio-siguiente">
          <header className="nx-inicio__panel-cabeza">
            <div>
              <p className="nx-kicker">Prioridad primero</p>
              <h2 id="inicio-siguiente">Tu siguiente movimiento</h2>
            </div>
            {puedeAbrirBandeja ? <Link href={bandeja()} className="nx-enlace">Toda la bandeja <ArrowRight size={16} aria-hidden="true" /></Link> : null}
          </header>
          {siguientes.length === 0 ? (
            <p className="nx-vacio">No hay pedidos abiertos esperando a BAM. Buen momento para adelantar la agenda.</p>
          ) : (
            <ul className="nx-movimientos">
              {siguientes.map((t) => {
                const vence = cuandoVence(t.fechaCompromiso, momento);
                const categoria = CATEGORIAS_INCIDENCIA[t.categoria]?.label ?? t.categoria;
                return (
                  <li key={t.id}>
                    <Link href={`/tickets/${t.id}`} className="nx-movimiento">
                      <span className="nx-movimiento__cabeza">
                        <span className="nx-folio">{t.folio ?? "Sin folio"}</span>
                        <ChipPrioridad prioridad={t.prioridad} />
                        <ChipEstado estado={t.estado} />
                      </span>
                      <span className="nx-movimiento__titulo">{t.titulo}</span>
                      <span className="nx-movimiento__datos">
                        <span>{categoria}</span>
                        {t.cliente ? <span>{t.cliente}</span> : null}
                        <span className={t.responsable ? undefined : "nx-movimiento__sin"}>{t.responsable ?? "Sin responsable"}</span>
                        {vence ? <span className={`nx-vence nx-vence--${vence.tono}`}>{vence.texto}</span> : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="nx-tarjeta nx-inicio__panel" aria-labelledby="inicio-pulso">
          <header className="nx-inicio__panel-cabeza">
            <div>
              <p className="nx-kicker">Carga abierta</p>
              <h2 id="inicio-pulso">Pulso del equipo</h2>
            </div>
          </header>
          {pulso.length === 0 ? (
            <p className="nx-vacio">Nadie tiene pedidos abiertos asignados todavía.</p>
          ) : (
            <ul className="nx-pulso-equipo">
              {pulso.map((p) => (
                <li key={p.id}>
                  <span className="nx-pulso-equipo__nombre">{p.nombre}</span>
                  <span className="nx-pulso-equipo__cifra">
                    {p.abiertos} {p.abiertos === 1 ? "abierto" : "abiertos"}
                    {p.urgentes ? <span className="nx-pulso-equipo__urgentes"><Zap size={11} aria-hidden="true" /> {p.urgentes}</span> : null}
                  </span>
                  <span className="nx-barra" aria-hidden="true"><span style={{ width: `${Math.round((p.abiertos / maximo) * 100)}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
          {k.sinAsignar ? (
            puedeAbrirBandeja ? (
              <Link href={bandeja("?responsable=sin")} className="nx-sin-asignar">
                <UserX size={16} aria-hidden="true" /> {k.sinAsignar === 1 ? "1 pedido sin responsable" : `${k.sinAsignar} pedidos sin responsable`}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <p className="nx-sin-asignar"><UserX size={16} aria-hidden="true" /> {k.sinAsignar} sin responsable</p>
            )
          ) : null}
        </section>
      </div>

      <section aria-labelledby="inicio-modulos" className="nx-inicio__modulos">
        <header className="nx-inicio__panel-cabeza">
          <div>
            <p className="nx-kicker">Lo que se conecta</p>
            <h2 id="inicio-modulos">Módulos del nexo</h2>
          </div>
        </header>
        <ul className="nx-modulos">
          {modulos.map((m) => (
            <li key={m.clave} className="nx-modulo" style={{ borderTopColor: m.acento }}>
              <h3>{m.nombre}</h3>
              <p>{m.descripcion}</p>
              <span className="nx-modulo__enlaces">
                {m.pantallas.map((p) => (
                  <Link key={p.href} href={p.href} className="nx-modulo__enlace">
                    {p.label} <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
