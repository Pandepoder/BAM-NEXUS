"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Pin, PinOff } from "lucide-react";
import { COOKIE_MENU_FIJO } from "./menu-fijo.js";

/** Pausa antes de abrir (que pasar de largo no lo dispare) y antes de cerrar (que un titubeo no lo cierre). */
const ESPERA_ABRIR = 100;
const ESPERA_CERRAR = 220;
/** Mientras se funde el cambio de modo, el navegador da por salido al cursor: hay que esperar a que vuelva. */
const ESPERA_CERRAR_TEMA = 700;
const UN_ANO = 60 * 60 * 24 * 365;

/**
 * La barra lateral como riel de iconos: siempre a la vista, y al poner el cursor encima se despliega y
 * empuja el panel hacia la derecha. El panel se desplaza con su mismo ancho (`nexus.css`): nada se
 * reacomoda ni se vuelve a dibujar en el camino. Con teclado se abre al entrar en él, sin animación, y se
 * cierra con Escape. Con el dedo no hay «encima»: cada icono lleva a su pantalla y el botón de fijar
 * lo despliega. Fijado se queda abierto en ese equipo y el panel se ajusta al ancho que queda. En el
 * teléfono no se usa: ahí están la barra de abajo y el cajón de «Más».
 */
export function RielDelMenu({
  children,
  pantalla,
  fijoAlInicio = false
}: Readonly<{
  /** La barra completa, con el botón de fijar donde le toque. */
  children: (botonFijar: ReactNode) => ReactNode;
  /** La pantalla abierta: al cambiar, el menú se recoge si el cursor no está encima. */
  pantalla: string;
  /** Lo que recordaba este equipo, leído en el servidor: así el panel no salta al cargar. */
  fijoAlInicio?: boolean | undefined;
}>) {
  const [abierto, setAbierto] = useState(false);
  const [fijo, setFijo] = useState(fijoAlInicio);
  const [sinAnimar, setSinAnimar] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const cursorDentro = useRef(false);
  const espera = useRef<number | undefined>(undefined);

  const poner = useCallback((valor: boolean, porTeclado = false) => {
    window.clearTimeout(espera.current);
    setSinAnimar(porTeclado);
    setAbierto(valor);
  }, []);

  const programar = (valor: boolean, ms: number) => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => poner(valor), ms);
  };

  useEffect(() => () => window.clearTimeout(espera.current), []);

  const pantallaAnterior = useRef(pantalla);
  useEffect(() => {
    if (pantallaAnterior.current === pantalla) return;
    pantallaAnterior.current = pantalla;
    if (!cursorDentro.current) poner(false);
  }, [pantalla, poner]);

  const focoDeTeclado = () => {
    const activo = document.activeElement;
    return activo !== null && Boolean(caja.current?.contains(activo)) && activo.matches(":focus-visible");
  };

  const alEntrar = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    cursorDentro.current = true;
    programar(true, abierto ? 0 : ESPERA_ABRIR);
  };

  const alSalir = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    cursorDentro.current = false;
    window.clearTimeout(espera.current);
    if (!focoDeTeclado()) programar(false, "cambiandoTema" in document.documentElement.dataset ? ESPERA_CERRAR_TEMA : ESPERA_CERRAR);
  };

  const alEnfocar = (e: FocusEvent) => {
    if (!abierto && e.target.matches(":focus-visible")) poner(true, true);
  };

  const alDesenfocar = (e: FocusEvent) => {
    if (!cursorDentro.current && !caja.current?.contains(e.relatedTarget)) poner(false, sinAnimar);
  };

  const alTeclear = (e: KeyboardEvent) => {
    // El foco se queda en su icono: el riel sigue a la vista.
    if (e.key === "Escape" && abierto && !fijo) poner(false, true);
  };

  const alternarFijo = (e: MouseEvent<HTMLButtonElement>) => {
    const valor = !fijo;
    setFijo(valor);
    document.cookie = `${COOKIE_MENU_FIJO}=${valor ? "1" : ""}; path=/; max-age=${valor ? UN_ANO : 0}; samesite=lax`;
    // `detail` es 0 cuando el clic viene del teclado. Soltarlo es pedir que se recoja ya, aunque el
    // cursor siga donde estaba el botón.
    if (!valor) cursorDentro.current = false;
    poner(valor, e.detail === 0);
  };

  const etiqueta = fijo ? "Soltar menú" : "Fijar menú";
  const botonFijar = (
    <button type="button" className="nav-button nav-fijar" title={etiqueta} onClick={alternarFijo}>
      <span className="nav-icono">{fijo ? <PinOff size={18} /> : <Pin size={18} />}</span>
      <span className="nav-texto">{etiqueta}</span>
    </button>
  );

  return (
    <div
      ref={caja}
      className="riel"
      data-abierto={abierto || fijo}
      data-fijo={fijo}
      data-teclado={sinAnimar}
      onPointerEnter={alEntrar}
      onPointerLeave={alSalir}
      onFocus={alEnfocar}
      onBlur={alDesenfocar}
      onKeyDown={alTeclear}
    >
      {children(botonFijar)}
    </div>
  );
}
