import { Suspense, type ReactNode } from "react";

import { CifrasCargando } from "@/components/ui/Huecos";
import { SegmentadoDeEnlaces } from "@/components/ui/SegmentadoDeEnlaces";
import { analisisDemografico } from "@/lib/analisis-demografico";
import { analisisDeClientes, analisisDePedidos, cargaPorDepartamento } from "@/lib/analisis-pedidos";
import { direccionDeAnalisis, leerAnalisis, PERIODOS_EN_SEMANAS, VISTAS_DE_ANALISIS, type PeriodoEnSemanas, type VistaDeAnalisis } from "@/lib/analisis-textos";
import { requirePageAccess } from "@/lib/authorization";
import { intentar } from "@/lib/intentar";
import { resolveUserNetworkScope, type UserNetworkScope } from "@/lib/network-hierarchy";
import { getServerSession } from "@/lib/session-server";

import { ClientesCargando, ContactosCargando, GraficaCargando, ListaDeCargaCargando } from "./AnalisisCargando";
import { CargaDeTrabajo, CifrasDePedidos, ClientesEnNumeros, ComoSeMide, ContactosEnNumeros, SemanaASemana } from "./AnalisisDePedidos";

export const dynamic = "force-dynamic";

/**
 * «Análisis»: si BAM entrega al ritmo en que le piden, qué cliente necesita atención y, aparte, quiénes están en el
 * directorio. Todo sobre lo que quien consulta puede ver. La pestaña y el periodo van en la dirección, y solo se
 * calcula la pestaña abierta.
 */
export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageAccess("/analytics");
  const session = await getServerSession();
  const alcance = await resolveUserNetworkScope(session.userId);
  const { vista, semanas } = leerAnalisis(await searchParams);

  return (
    <div className="nx-analisis">
      <h1 className="sr-only">Análisis</h1>
      <div className="nx-analisis__mando">
        <SegmentadoDeEnlaces
          etiqueta="Qué analizar"
          opciones={(Object.keys(VISTAS_DE_ANALISIS) as VistaDeAnalisis[]).map((v) => ({ href: direccionDeAnalisis(v, v === "pedidos" ? semanas : undefined), texto: VISTAS_DE_ANALISIS[v], actual: v === vista }))}
        />
        {vista === "pedidos" ? (
          <SegmentadoDeEnlaces etiqueta="Periodo" opciones={PERIODOS_EN_SEMANAS.map((p) => ({ href: direccionDeAnalisis("pedidos", p), texto: `${p} semanas`, actual: p === semanas }))} />
        ) : null}
      </div>
      {vista === "pedidos" ? <Pedidos alcance={alcance} semanas={semanas} /> : null}
      {vista === "clientes" ? (
        <Bloque clave="clientes" espera={<ClientesCargando />}>
          <ClientesEnNumeros clientes={intentar("Análisis: clientes", analisisDeClientes(alcance))} />
        </Bloque>
      ) : null}
      {vista === "contactos" ? (
        <Bloque clave="contactos" espera={<ContactosCargando />}>
          <ContactosEnNumeros contactos={intentar("Análisis: contactos", analisisDemografico(alcance))} />
        </Bloque>
      ) : null}
    </div>
  );
}

/** `clave` cambia con el periodo: así se ve el hueco y no la cifra anterior mientras llega la nueva. */
function Bloque({ clase, clave, espera, children }: Readonly<{ clase?: string; clave: string; espera: ReactNode; children: ReactNode }>) {
  return (
    <div className={clase}>
      <Suspense key={clave} fallback={espera}>
        {children}
      </Suspense>
    </div>
  );
}

function Pedidos({ alcance, semanas }: Readonly<{ alcance: UserNetworkScope; semanas: PeriodoEnSemanas }>) {
  const ahora = new Date();
  const analisis = intentar("Análisis: pedidos", analisisDePedidos(alcance, semanas, ahora));
  const carga = intentar("Análisis: carga por departamento", cargaPorDepartamento(alcance));
  const clave = String(semanas);
  return (
    <>
      <Bloque clase="nx-analisis__cifras" clave={clave} espera={<CifrasCargando etiqueta="Pedidos del periodo" />}>
        <CifrasDePedidos analisis={analisis} />
      </Bloque>
      <Bloque clase="nx-analisis__semanas" clave={clave} espera={<GraficaCargando />}>
        <SemanaASemana analisis={analisis} />
      </Bloque>
      <Bloque clase="nx-analisis__carga" clave="carga" espera={<ListaDeCargaCargando />}>
        <CargaDeTrabajo carga={carga} analisis={analisis} />
      </Bloque>
      <div className="nx-analisis__medida">
        <ComoSeMide />
      </div>
    </>
  );
}
