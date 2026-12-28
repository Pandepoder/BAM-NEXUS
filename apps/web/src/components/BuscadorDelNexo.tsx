"use client";

import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Search, SearchX, UserRound, X } from "lucide-react";

import { IconoDelMenu, type NavItem } from "@tonala/ui";

import { ChipEstado } from "@/components/nexus/Chips";
import { Boton } from "@/components/ui/Boton";
import { ErrorDeBloque, Vacio } from "@/components/ui/EstadosDeBloque";
import {
  filtrarPantallas,
  LARGO_MAXIMO_BUSQUEDA,
  LETRAS_MINIMAS,
  moverOpcion,
  siguenCoincidiendo,
  SIN_RESULTADOS,
  type ResultadoDelBuscador
} from "@/lib/buscador";

/** Pausa al teclear antes de preguntarle al servidor. */
const ESPERA = 180;
const SIN_CONEXION = "No se pudo buscar. Revisa tu conexión y vuelve a intentarlo.";

type Pantalla = NavItem & { grupo: string };
type Opcion = { id: string; href: string; contenido: ReactNode };

function Fila({ icono, titulo, detalle, extra }: Readonly<{ icono: ReactNode; titulo: string; detalle?: ReactNode; extra?: ReactNode }>) {
  return (
    <>
      <span className="nx-buscador__icono">{icono}</span>
      <span className="nx-buscador__textos">
        <span className="nx-buscador__titulo">{titulo}</span>
        {detalle ? <span className="nx-buscador__detalle">{detalle}</span> : null}
      </span>
      {extra}
    </>
  );
}

/**
 * El buscador del panel: pantallas, pedidos y contactos, según lo que cada quien ya puede abrir. Las pantallas
 * se filtran aquí mismo y van primero, así la opción marcada no se mueve cuando llega lo del servidor.
 *
 * - Es un `<dialog>` nativo: atrapa el foco, deja quieto lo de atrás, cierra con Escape y devuelve el foco.
 * - El foco vive en el campo; las flechas mueven `aria-activedescendant` y Enter abre.
 * - Con el teclado aparece sin animación: es un gesto de muchas veces al día. Con el cursor o el dedo, 180 ms.
 * - Lo escrito viaja en el cuerpo de `POST /api/buscar` y se olvida al cerrar.
 */
export function BuscadorDelNexo({
  ref,
  pantallas,
  activa,
  animar,
  onCerrar
}: Readonly<{
  ref: Ref<HTMLDialogElement>;
  /** Las del menú de esta persona. */
  pantallas: readonly Pantalla[];
  /** Clave de la pantalla abierta. */
  activa: string;
  animar: boolean;
  onCerrar: () => void;
}>) {
  const router = useRouter();
  const base = useId();
  const ventana = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const empezoFuera = useRef(false);
  useImperativeHandle(ref, () => ventana.current!, []);

  const [texto, setTexto] = useState("");
  const [marcada, setMarcada] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoDelBuscador>(SIN_RESULTADOS);
  const [estado, setEstado] = useState<"quieto" | "buscando" | "listo" | "error">("quieto");
  const [error, setError] = useState(SIN_CONEXION);
  const [intento, setIntento] = useState(0);

  const buscado = texto.trim();
  const preguntaAlServidor = buscado.length >= LETRAS_MINIMAS;

  useLayoutEffect(() => {
    if (!ventana.current?.open) ventana.current?.showModal();
    campo.current?.focus();
  }, []);

  useEffect(() => {
    if (!preguntaAlServidor) return;
    const corte = new AbortController();
    const espera = window.setTimeout(async () => {
      try {
        const r = await fetch("/api/buscar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q: buscado }),
          signal: corte.signal
        });
        const datos = (await r.json().catch(() => null)) as (ResultadoDelBuscador & { error?: string; message?: string }) | null;
        if (corte.signal.aborted) return;
        if (r.ok && datos) {
          setResultado({ pedidos: datos.pedidos, contactos: datos.contactos });
          setEstado("listo");
        } else {
          setError(datos?.error ?? datos?.message ?? SIN_CONEXION);
          setEstado("error");
        }
      } catch {
        if (corte.signal.aborted) return;
        setError(SIN_CONEXION);
        setEstado("error");
      }
    }, ESPERA);
    return () => {
      window.clearTimeout(espera);
      corte.abort();
    };
  }, [buscado, preguntaAlServidor, intento]);

  const escribir = (valor: string) => {
    setTexto(valor);
    setMarcada(null);
    const limpio = valor.trim();
    if (limpio === buscado) return;
    if (limpio.length < LETRAS_MINIMAS) {
      setResultado(SIN_RESULTADOS);
      setEstado("quieto");
    } else {
      setResultado((antes) => siguenCoincidiendo(antes, limpio));
      setEstado("buscando");
    }
  };

  const cerrar = () => ventana.current?.close();

  const grupos: Array<{ titulo: string; opciones: Opcion[] }> = [
    {
      titulo: "Pantallas",
      opciones: filtrarPantallas(pantallas, texto).map((p) => ({
        id: `${base}p-${p.key}`,
        href: p.href,
        contenido: (
          <Fila
            icono={<IconoDelMenu clave={p.key} />}
            titulo={p.label}
            extra={<span className="nx-buscador__lugar">{p.key === activa ? "Estás aquí" : p.grupo}</span>}
          />
        )
      }))
    },
    {
      titulo: "Pedidos",
      opciones: resultado.pedidos.map((p) => ({
        id: `${base}t-${p.id}`,
        href: `/tickets/${p.id}`,
        contenido: (
          <Fila
            icono={<FileText size={18} aria-hidden="true" />}
            titulo={p.titulo}
            detalle={
              p.folio || p.cliente ? (
                <>
                  {p.folio ? <span className="nx-folio">{p.folio}</span> : null}
                  {p.cliente ? <span className="nx-buscador__cliente">{p.cliente}</span> : null}
                </>
              ) : null
            }
            extra={<ChipEstado estado={p.estado} />}
          />
        )
      }))
    },
    {
      titulo: "Contactos",
      opciones: resultado.contactos.map((c) => ({
        id: `${base}c-${c.id}`,
        href: `/crm/contacts/${c.id}`,
        contenido: <Fila icono={<UserRound size={18} aria-hidden="true" />} titulo={c.nombre} />
      }))
    }
  ].filter((g) => g.opciones.length > 0);

  const opciones = grupos.flatMap((g) => g.opciones);
  // Recién abierto, la marca salta la pantalla donde ya se está: Enter tiene que llevar a algún lado.
  const indice = Math.max(0, opciones.findIndex((o) => (marcada ? o.id === marcada : buscado !== "" || o.id !== `${base}p-${activa}`)));
  const actual = opciones[indice];
  const esperando = estado === "buscando" && resultado.pedidos.length + resultado.contactos.length === 0;
  const nada = opciones.length === 0 && !esperando && estado !== "error";

  const alTeclear = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const siguiente = opciones[moverOpcion(indice, e.key === "ArrowDown" ? 1 : -1, opciones.length)];
      if (!siguiente) return;
      setMarcada(siguiente.id);
      document.getElementById(siguiente.id)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && actual) {
      e.preventDefault();
      // Un clic en el enlace, con sus teclas: Ctrl+Enter abre en otra pestaña, como en cualquier enlace.
      document.getElementById(actual.id)?.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey }));
    }
  };

  const alElegir = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    cerrar();
    router.push(href);
  };

  return (
    <dialog
      ref={ventana}
      className="nx-buscador"
      data-animar={animar}
      aria-modal="true"
      aria-label="Buscar"
      onClose={onCerrar}
      onPointerDown={(e) => { empezoFuera.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (empezoFuera.current && e.target === e.currentTarget) cerrar(); }}
    >
      <div className="nx-buscador__hoja">
        <div className="nx-buscador__campo">
          <Search size={20} aria-hidden="true" />
          <input
            ref={campo}
            type="text"
            role="combobox"
            aria-label="Qué buscas"
            aria-expanded={opciones.length > 0}
            aria-controls={`${base}lista`}
            aria-autocomplete="list"
            {...(actual ? { "aria-activedescendant": actual.id } : {})}
            placeholder="Escribe una pantalla, un folio o un nombre"
            value={texto}
            maxLength={LARGO_MAXIMO_BUSQUEDA}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => escribir(e.target.value)}
            onKeyDown={alTeclear}
          />
          <button type="button" className="nx-buscador__cerrar" aria-label="Cerrar el buscador" onClick={cerrar}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="nx-buscador__cuerpo">
          <div id={`${base}lista`} role="listbox" aria-label="Resultados" aria-busy={estado === "buscando"}>
            {grupos.map((g) => (
              <div key={g.titulo} role="group" aria-labelledby={`${base}g-${g.titulo}`} className="nx-buscador__grupo">
                <p id={`${base}g-${g.titulo}`} className="nx-buscador__rotulo">{g.titulo}</p>
                {g.opciones.map((o) => (
                  <Link
                    key={o.id}
                    id={o.id}
                    href={o.href}
                    prefetch={false}
                    role="option"
                    aria-selected={o === actual}
                    tabIndex={-1}
                    className="nx-buscador__opcion"
                    // Al mover el cursor y no al entrar: si la lista se desliza debajo de él, la marca no salta.
                    onPointerMove={() => setMarcada(o.id)}
                    onClick={(e) => alElegir(e, o.href)}
                  >
                    {o.contenido}
                  </Link>
                ))}
              </div>
            ))}
          </div>

          {esperando ? (
            <div className="nx-buscador__espera" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="nx-buscador__opcion">
                  <span className="nx-buscador__icono" />
                  <span className="nx-buscador__textos">
                    <span className="nx-esqueleto__linea nx-esqueleto__linea--media" />
                    <span className="nx-esqueleto__linea nx-esqueleto__linea--corta" />
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {estado === "error" ? (
            <ErrorDeBloque
              mensaje={error}
              onReintentar={() => {
                setEstado("buscando");
                setIntento((n) => n + 1);
                campo.current?.focus();
              }}
            />
          ) : null}

          {nada && !preguntaAlServidor ? <Vacio icono={SearchX} titulo="Escribe una letra más" texto="Con dos letras ya se buscan pedidos." compacto /> : null}
          {nada && preguntaAlServidor ? (
            <Vacio
              icono={SearchX}
              titulo={`Nada coincide con «${buscado}»`}
              texto="Prueba con el folio, una palabra del título o un nombre."
              accion={
                <Boton
                  variante="contorno"
                  onClick={() => {
                    escribir("");
                    campo.current?.focus();
                  }}
                >
                  Borrar y buscar otra cosa
                </Boton>
              }
              compacto
            />
          ) : null}
        </div>

        <p role="status" className="sr-only">
          {estado === "listo" ? (opciones.length === 1 ? "1 resultado" : `${opciones.length} resultados`) : ""}
        </p>
        <p className="nx-buscador__pie" aria-hidden="true">
          <span><kbd className="nx-tecla">↑</kbd><kbd className="nx-tecla">↓</kbd> moverte</span>
          <span><kbd className="nx-tecla">Enter</kbd> abrir</span>
          <span><kbd className="nx-tecla">Esc</kbd> cerrar</span>
        </p>
      </div>
    </dialog>
  );
}
