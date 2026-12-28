"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Calendar, Plus, Settings2 } from "lucide-react";

import type { ActividadItem, FiltrosBitacora, PaginaBitacora, ResumenBitacora } from "@/lib/bitacora-tipos";
import type { Recordatorios } from "@/lib/recordatorios";
import { pedirActualizarRecordatorios } from "@/lib/recordatorios-cliente";

import { AdministrarOpciones } from "./componentes/AdministrarOpciones";
import { FichaActividad } from "./componentes/FichaActividad";
import { FormularioActividad, type UsuarioOpcion } from "./componentes/FormularioActividad";
import { ListaActividades, type OpcionFiltro } from "./componentes/ListaActividades";
import { RecordatoriosAgenda } from "./componentes/Recordatorios";
import { ResumenEquipo } from "./componentes/ResumenEquipo";

type Pestana = "agenda" | "resumen";

const PESTANAS: ReadonlyArray<{ clave: Pestana; etiqueta: string; href: string; Icono: typeof Calendar }> = [
  { clave: "agenda", etiqueta: "Actividades", href: "/equipo", Icono: Calendar },
  { clave: "resumen", etiqueta: "Resumen", href: "/equipo?tab=resumen", Icono: BarChart3 }
];

export default function AgendaClient({
  pestana, pagina, filtros, resumen, usuarios, tipos, etiquetas, contactoNombre, usuarioActualId,
  puedeAsignar, puedeCrear, esAdmin, recordatorios = null
}: {
  pestana: Pestana;
  pagina: PaginaBitacora | null;
  filtros: FiltrosBitacora;
  resumen: ResumenBitacora | null;
  usuarios: UsuarioOpcion[];
  tipos: OpcionFiltro[];
  etiquetas: OpcionFiltro[];
  contactoNombre: string | null;
  usuarioActualId: string;
  puedeAsignar: boolean;
  puedeCrear: boolean;
  esAdmin: boolean;
  /** Lo vencido y lo próximo de la agenda propia; solo en la pestaña de actividades. */
  recordatorios?: Recordatorios | null;
}) {
  const router = useRouter();
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [plantilla, setPlantilla] = useState<ActividadItem | null>(null);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [administrando, setAdministrando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // El botón flotante del panel llega con ?crear=evento: se abre el alta y el parámetro se retira
  // para que el formulario no reaparezca al recargar.
  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    if (parametros.get("crear") !== "evento" || !puedeCrear) return;
    parametros.delete("crear");
    const restante = parametros.toString();
    window.history.replaceState({}, "", window.location.pathname + (restante ? `?${restante}` : ""));
    setFormularioAbierto(true);
  }, [puedeCrear]);

  // Un aviso del navegador llega con ?actividad=<id>: se abre su ficha y se retira el parámetro.
  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    const id = parametros.get("actividad");
    if (!id) return;
    parametros.delete("actividad");
    const restante = parametros.toString();
    window.history.replaceState({}, "", window.location.pathname + (restante ? `?${restante}` : ""));
    setFichaId(id);
  }, []);

  // Tras guardar, cerrar o reprogramar algo: la página y el contador del menú se ponen al día.
  const alCambiar = () => {
    router.refresh();
    pedirActualizarRecordatorios();
  };

  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(() => setMensaje(null), 6000);
    return () => clearTimeout(t);
  }, [mensaje]);

  const nueva = () => { setPlantilla(null); setFormularioAbierto(true); };

  return (
    <div className="workspace-page agenda-page p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <header className="nx-encabezado">
        <h1 className="sr-only">Tu agenda</h1>
        {/* En el teléfono, solo las acciones: la frase empujaba los recordatorios fuera de la primera pantalla (C5). */}
        <p className="nx-encabezado__texto hidden md:block">Registra lo que haces, encuentra lo guardado y no pierdas el siguiente paso.</p>
        <div className="nx-encabezado__acciones">
          {puedeCrear && (
            <button type="button" onClick={() => setAdministrando(true)} className="nx-boton nx-boton--contorno">
              <Settings2 size={15} aria-hidden="true" /> Administrar opciones
            </button>
          )}
          {puedeCrear && (
            <button type="button" onClick={nueva} className="nx-boton nx-boton--primario">
              <Plus size={16} aria-hidden="true" /> Nueva actividad
            </button>
          )}
        </div>
      </header>

      <nav aria-label="Secciones de la bitácora" className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        {PESTANAS.map(({ clave, etiqueta, href, Icono }) => (
          <Link key={clave} href={href} aria-current={pestana === clave ? "page" : undefined}
            className={`px-4 py-2 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition-all ${pestana === clave ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            <Icono size={15} aria-hidden="true" /> {etiqueta}
          </Link>
        ))}
      </nav>

      {!puedeCrear && pestana === "agenda" && (
        <p className="text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5">
          Las actividades las registran administración y los PM. Aquí puedes consultarlas y, si te las asignaron, cerrarlas o darles seguimiento.
        </p>
      )}

      {mensaje && <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800">{mensaje}</div>}

      {pestana === "agenda" && recordatorios && <RecordatoriosAgenda datos={recordatorios} onAbrir={setFichaId} />}

      {pestana === "agenda" && pagina && (
        <ListaActividades pagina={pagina} filtros={filtros} usuarios={usuarios} tipos={tipos} etiquetas={etiquetas} puedeAsignar={puedeAsignar} contactoNombre={contactoNombre} onAbrir={(a) => setFichaId(a.id)} puedeCrear={puedeCrear} onNueva={nueva} />
      )}
      {pestana === "resumen" && resumen && <ResumenEquipo resumen={resumen} usuarioActualId={usuarioActualId} />}

      <FormularioActividad
        abierto={formularioAbierto && puedeCrear} plantilla={plantilla} usuarios={usuarios} usuarioActualId={usuarioActualId} puedeAsignar={puedeAsignar} esAdmin={esAdmin}
        onCerrar={() => { setFormularioAbierto(false); setPlantilla(null); }}
        onGuardada={(m) => { setMensaje(m); alCambiar(); }}
      />
      {fichaId && (
        <FichaActividad
          id={fichaId} usuarios={usuarios} usuarioActualId={usuarioActualId} esAdmin={esAdmin} puedeCrear={puedeCrear}
          onCerrar={() => setFichaId(null)} onCambio={alCambiar}
          onDuplicar={(a) => { setFichaId(null); setPlantilla(a); setFormularioAbierto(true); }}
        />
      )}
      {administrando && <AdministrarOpciones esAdmin={esAdmin} usuarioActualId={usuarioActualId} onCerrar={() => setAdministrando(false)} onCambio={() => router.refresh()} />}
    </div>
  );
}
