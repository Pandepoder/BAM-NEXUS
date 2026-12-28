"use client";

import { useState, type ComponentType, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { LogOut, Menu, Search, X } from "lucide-react";
import { AtajoDeBusqueda } from "./AtajoDeBusqueda.js";
import { puedeAbrir, rolesDeAcceso } from "./capacidades.js";
import { GuardaFoco } from "./GuardaFoco.js";
import { IconoDelMenu } from "./IconoDelMenu.js";
import { InterruptorDeTema } from "./InterruptorDeTema.js";
import type { NavItemConfig } from "./role-home.js";
import { itemsDeBarraMovil, seccionesDelMenu, TITULOS_FUERA_DEL_MENU } from "./role-home.js";
import { RielDelMenu } from "./RielDelMenu.js";
import { QuickCreateFab } from "./QuickCreateFab.js";
import { COOKIE_TEMA, TEMA_OSCURO } from "./tema.js";

export type AppShellProps = Readonly<{
  children: ReactNode;
  userDisplayName: string;
  /** Foto de perfil (`/api/uploads/…`). Sin ella, el avatar son las iniciales. */
  userPhotoUrl?: string | null | undefined;
  userRoleLabel: string;
  /**
   * Rol con el que se filtra el menú. Quien monte este componente tiene que pasar el rol
   * vigente en la base y no el que traiga la sesión: la cookie conserva el rol del momento
   * en que se inició sesión, y con ella el menú acaba enseñando pantallas que las guardas
   * del servidor —que sí consultan la base— le niegan a quien cambió de rol.
   */
  userRoleKey: string;
  /** El administrador maestro (etapa 6): ve además las entradas reservadas a `master_admin`. */
  esMaestro?: boolean | undefined;
  /**
   * Puede levantar incidencias y registrar actividades. Lo calcula el servidor con el alcance de
   * la persona —la misma condición que aplican las APIs—, porque depende de si lidera un equipo y
   * no solo de su rol.
   */
  puedeCoordinar: boolean;
  activeNavKey: string;
  /**
   * Municipio de quien está usando el sistema. La marca se arma con él —"Zapopan OS"— en vez
   * de estar clavada a Tonalá: la aplicación es la misma, el territorio no.
   */
  municipality?: string | null | undefined;
  /** Nombre de respaldo mientras la persona no tenga municipio asignado. */
  appName?: string | undefined;
  logoutAction?: string;
  /**
   * Número junto a una entrada del menú, por su clave (`equipo`: recordatorios de la agenda). Sin
   * número, o en cero, no se enseña nada.
   */
  insignias?: Readonly<Record<string, number>> | undefined;
  /** El enlace del menú (ver `ComponenteEnlace`): con `next/link`, cambiar de pantalla no recarga la página. */
  Enlace?: ComponenteEnlace | undefined;
  /** En este equipo el menú lateral se dejó fijado (ver `COOKIE_MENU_FIJO`). */
  menuFijo?: boolean | undefined;
  /** En este equipo se eligió el modo oscuro (ver `COOKIE_TEMA`). */
  temaOscuro?: boolean | undefined;
  /** Abre el buscador (Ctrl+K). `porTeclado`: se activó con el teclado y no debe animarse. */
  alBuscar: (porTeclado: boolean) => void;
}>;

type ElementoNav = NavItemConfig & { active: boolean; insignia: number };

/** «3», o «99+» cuando no cabe. */
const textoInsignia = (n: number) => (n > 99 ? "99+" : String(n));

/** Iniciales para el avatar de quien todavía no tiene foto de perfil. */
function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase();
}

/**
 * El enlace con que se navega desde el menú. `@tonala/ui` no depende de Next, así que quien monta el
 * armazón le pasa el suyo (`next/link` en `ShellWrapper`): cambiar de pantalla ya no recarga la página
 * entera (C14), y lo que vive en el armazón —avisos, celebración, contador de la agenda— sigue en pie.
 * Sin él, un `<a>` de siempre.
 */
export type ComponenteEnlace = ComponentType<{
  href: string;
  className?: string;
  title?: string;
  onClick?: () => void;
  "aria-current"?: "page";
  "aria-label"?: string;
  children?: ReactNode;
}>;

const EnlaceSimple: ComponenteEnlace = ({ children, ...props }) => <a {...props}>{children}</a>;

function EnlaceNav({ item, alNavegar, Enlace }: { item: ElementoNav; alNavegar?: () => void; Enlace: ComponenteEnlace }) {
  return (
    <Enlace
      className={`nav-button ${item.active ? "is-active" : ""}`}
      href={item.href}
      // `aria-current` es lo que anuncia un lector de pantalla como "página actual": el color
      // de fondo solo lo dice a quien lo ve.
      {...(item.active ? { "aria-current": "page" as const } : {})}
      title={item.label}
      {...(alNavegar ? { onClick: alNavegar } : {})}
    >
      <span className="nav-acento" style={{ background: item.acento }} aria-hidden="true" />
      <span className="nav-icono" style={item.active ? { color: item.acento } : undefined}><IconoDelMenu clave={item.key} /></span>
      <span className={item.ayuda ? "nav-texto nav-texto--con-ayuda" : "nav-texto"}>
        {item.label}
        {item.ayuda && <span className="nav-ayuda">{item.ayuda}</span>}
      </span>
      {item.insignia > 0 && (
        <span className="nav-insignia" aria-label={`${item.insignia} pendientes`}>{textoInsignia(item.insignia)}</span>
      )}
    </Enlace>
  );
}

/**
 * Un bloque del menú. Antes los cuatro grupos estaban escritos cuatro veces con los mismos
 * estilos en línea copiados; cambiar el menú obligaba a corregir cuatro sitios y siempre se
 * quedaba uno atrás.
 */
function SeccionNav({
  titulo,
  items,
  alNavegar,
  Enlace
}: {
  titulo: string;
  items: ElementoNav[];
  alNavegar?: () => void;
  Enlace: ComponenteEnlace;
}) {
  if (items.length === 0) return null;
  return (
    <div className="nav-grupo">
      <p className="side-section-title">{titulo}</p>
      <nav className="nav-list" aria-label={titulo}>
        {items.map((item) => (
          <EnlaceNav key={item.key} item={item} Enlace={Enlace} {...(alNavegar ? { alNavegar } : {})} />
        ))}
      </nav>
    </div>
  );
}

/** El logotipo ya dice «BAM»: a su lado va solo lo demás («NEXUS»). El lector de pantalla oye todo. */
function Marca({ nombre }: { nombre: string }) {
  const [primera, ...resto] = nombre.split(" ");
  if (primera !== "BAM" || resto.length === 0) return <>{nombre}</>;
  return (
    <>
      <span className="sr-only">BAM </span>
      {resto.join(" ")}
    </>
  );
}

export function AppShell({
  children,
  userDisplayName,
  userPhotoUrl,
  userRoleLabel,
  userRoleKey,
  esMaestro = false,
  puedeCoordinar,
  activeNavKey,
  municipality: _municipality,
  appName,
  logoutAction = "/api/auth/logout",
  insignias,
  Enlace = EnlaceSimple,
  menuFijo = false,
  temaOscuro = false,
  alBuscar
}: AppShellProps) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const cerrarCajon = () => setIsDrawerOpen(false);

  const [oscuro, setOscuro] = useState(temaOscuro);
  const cambiarTema = (e: MouseEvent) => {
    const valor = !oscuro;
    document.cookie = `${COOKIE_TEMA}=${valor ? TEMA_OSCURO : ""}; path=/; max-age=${valor ? 60 * 60 * 24 * 365 : 0}; samesite=lax`;
    // Las dos versiones se funden en vez de saltar; con teclado (`detail` 0) o menos movimiento, de golpe.
    const deGolpe = e.detail === 0 || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (deGolpe) setOscuro(valor);
    else {
      const raiz = document.documentElement;
      raiz.dataset.cambiandoTema = "";
      void document.startViewTransition(() => flushSync(() => setOscuro(valor))).finished.finally(() => delete raiz.dataset.cambiandoTema);
    }
  };

  const rolesQueAbren = rolesDeAcceso(userRoleKey, esMaestro);
  const secciones = seccionesDelMenu(rolesQueAbren).map((s) => ({
    ...s,
    items: s.items.map((item) => ({ ...item, active: item.key === activeNavKey, insignia: insignias?.[item.key] ?? 0 }))
  }));
  const allItems = secciones.flatMap((s) => s.items);
  const barraMovil = itemsDeBarraMovil(userRoleKey, allItems);
  const activaFueraDeBarra = allItems.some((item) => item.active) && !barraMovil.some((item) => item.active);
  // Lo pendiente de las entradas que no caben en la barra (una respuesta a un reporte, problemas por
  // revisar…) se suma en «Más»: si no, el número solo se veía al abrir el cajón.
  const pendientesEnMas = allItems.filter((item) => !barraMovil.includes(item)).reduce((n, item) => n + item.insignia, 0);
  const marca = appName || "BAM NEXUS";
  const activeTitle = allItems.find((n) => n.active)?.label ?? TITULOS_FUERA_DEL_MENU[activeNavKey] ?? marca;

  // `detail` es 0 cuando el clic viene del teclado.
  const abrirBuscador = (e: MouseEvent) => alBuscar(e.detail === 0);
  const queSeBusca = rolesQueAbren.some((rol) => puedeAbrir("/crm/contacts", rol)) ? "Buscar pantallas, pedidos o contactos" : "Buscar pantallas o pedidos";
  const retrato = userPhotoUrl ? <img src={userPhotoUrl} alt="" width={40} height={40} /> : <span aria-hidden="true">{iniciales(userDisplayName)}</span>;

  return (
    <div className="shell" data-tema={oscuro ? TEMA_OSCURO : undefined}>
      <a className="nx-saltar" href="#contenido">Saltar al contenido</a>
      {/* DESKTOP SIDEBAR: riel de iconos que se despliega y empuja el panel al poner el cursor encima. */}
      <RielDelMenu pantalla={activeNavKey} fijoAlInicio={menuFijo}>
        {(botonFijar) => (
          <aside id="menu-lateral" className="sidebar" aria-label="Navegación general">
            <div className="brand">
              <div className="brand-mark">
                <img src="/brand/bam-firma-arena.svg" alt="" width={60} height={76} />
              </div>
              <div>
                <p className="brand-title"><Marca nombre={marca} /></p>
                <p className="brand-subtitle">Pedidos, equipo y clientes</p>
              </div>
            </div>

            <div className="sidebar-busqueda">
              <button type="button" className="nav-button nav-buscar" title="Buscar" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={abrirBuscador}>
                <span className="nav-icono"><Search size={18} aria-hidden="true" /></span>
                <span className="nav-texto">Buscar<AtajoDeBusqueda /></span>
              </button>
            </div>

            <div className="sidebar-scrollable">
              {secciones.map((s) => (
                <SeccionNav key={s.clave} titulo={s.titulo} items={s.items} Enlace={Enlace} />
              ))}
            </div>

            {/* Profile / Logout Section at bottom */}
            <div className="sidebar-salida">
              <Enlace className="nav-ficha" href="/perfil" aria-label={`Mi perfil: ${userDisplayName}`} title={userDisplayName}>
                <span className="nav-ficha__retrato">{retrato}</span>
                <span className="nav-texto nav-ficha__datos">
                  <strong>{userDisplayName}</strong>
                  <span>{userRoleLabel}</span>
                </span>
              </Enlace>
              {botonFijar}
              <form action={logoutAction} method="post">
                <button className="nav-button nav-salir" type="submit" title="Cerrar sesión">
                  <span className="nav-icono"><LogOut size={18} /></span>
                  <span className="nav-texto">Cerrar sesión</span>
                </button>
              </form>
              <InterruptorDeTema oscuro={oscuro} alCambiar={cambiarTema} />
            </div>
          </aside>
        )}
      </RielDelMenu>

      {/* MAIN CONTENT AREA */}
      <main className="content">
        {/* DESKTOP TOPBAR */}
        <header className="topbar">
          <div className="min-w-0">
            <h2 className="page-title">{activeTitle}</h2>
          </div>
          <button type="button" className="nx-buscar" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={abrirBuscador}>
            <Search size={18} aria-hidden="true" />
            <span className="nx-buscar__texto">{queSeBusca}</span>
            <AtajoDeBusqueda />
          </button>
        </header>

        {/* MOBILE HEADER */}
        {/* En el teléfono, la foto o las iniciales en vez del nombre completo, que ocupaba dos renglones
            junto al título; tocarla lleva a «Mi perfil». */}
        <header className="mobile-header-top">
          <div className="min-w-0">
            <h2 className="mobile-title">{activeTitle}</h2>
            <p className="mobile-subtitle">{userRoleLabel}</p>
          </div>
          <div className="mobile-acciones">
            <button type="button" className="mobile-buscar" aria-label={queSeBusca} aria-haspopup="dialog" onClick={abrirBuscador}>
              <Search size={20} aria-hidden="true" />
            </button>
            <Enlace className="mobile-avatar" href="/perfil" aria-label={`Mi perfil: ${userDisplayName}`} title={userDisplayName}>
              {retrato}
            </Enlace>
          </div>
        </header>

        {/* CHILDREN (VIEWS). El hueco final deja ver lo último de cada pantalla por encima del botón
            flotante; lo define globals.css (--hueco-boton-flotante) y el mapa lo descuenta de su alto. */}
        <div id="contenido" tabIndex={-1} style={{ paddingBottom: "var(--hueco-boton-flotante, calc(64px + env(safe-area-inset-bottom)))" }}>
          {children}
        </div>
      </main>

      {/* MOBILE DRAWER */}
      {isDrawerOpen && (
        <div className="mobile-drawer-overlay" onClick={() => setIsDrawerOpen(false)}>
          <div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Menú" onClick={e => e.stopPropagation()}>
            <GuardaFoco alCerrar={cerrarCajon} />
            <div className="mobile-drawer-header">
              <div className="brand brand--cajon">
                <div className="brand-mark">
                  <img src="/brand/bam-firma-arena.svg" alt="" width={57} height={72} />
                </div>
                <div>
                  <p className="brand-title"><Marca nombre={marca} /></p>
                  <p className="brand-subtitle">Pedidos, equipo y clientes</p>
                </div>
              </div>
              <button className="mobile-drawer-close" onClick={() => setIsDrawerOpen(false)} aria-label="Cerrar menú">
                <X size={20} />
              </button>
            </div>

            <div className="mobile-drawer-content sidebar-scrollable">
              {/* Las mismas secciones que en el escritorio: una lista corrida de trece enlaces
                  obligaba a leerlos todos para encontrar uno. */}
              {secciones.map((s) => (
                <SeccionNav key={s.clave} titulo={s.titulo} items={s.items} alNavegar={cerrarCajon} Enlace={Enlace} />
              ))}
            </div>

            <div className="mobile-drawer-salida">
              <form action={logoutAction} method="post">
                <button className="nav-button nav-salir" type="submit">
                  <span className="nav-icono"><LogOut size={18} /></span>
                  <span className="nav-texto">Cerrar sesión</span>
                </button>
              </form>
              <InterruptorDeTema oscuro={oscuro} alCambiar={cambiarTema} />
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAV */}
      <nav className="mobile-bottom-nav" aria-label="Navegación movil">
        {/* Las cuatro que cada rol usa en campo, Mapa y Agenda primero: ver itemsDeBarraMovil. */}
        {barraMovil.map((item) => (
          <Enlace
            key={item.key}
            className={`mobile-nav-button ${item.active ? "is-active" : ""}`}
            href={item.href}
            {...(item.active ? { "aria-current": "page" as const } : {})}
          >
            <span className="mobile-nav-marca" aria-hidden="true" />
            <IconoDelMenu clave={item.key} size={21} />
            {item.insignia > 0 && (
              <span className="mobile-nav-insignia" aria-label={`${item.insignia} pendientes`}>{textoInsignia(item.insignia)}</span>
            )}
            {/* Nombre corto: "Directorio Ciudadano" no cabe en un quinto de pantalla y se partía
                en tres renglones ilegibles. */}
            <span className="mobile-nav-texto">{item.corto ?? item.label}</span>
          </Enlace>
        ))}
        {/* 'Más' abre el cajón con el menú completo. Se marca cuando la pantalla abierta no está
            en la barra: si no, estando en ella ninguna entrada decía dónde estás. */}
        <button
          className={`mobile-nav-button ${activaFueraDeBarra ? "is-active" : ""}`}
          onClick={() => setIsDrawerOpen(true)}
          aria-haspopup="dialog"
        >
          <span className="mobile-nav-marca" aria-hidden="true" />
          <Menu size={21} />
          {pendientesEnMas > 0 && (
            <span className="mobile-nav-insignia" aria-label={`${pendientesEnMas} pendientes en el menú`}>{textoInsignia(pendientesEnMas)}</span>
          )}
          <span className="mobile-nav-texto">Más</span>
        </button>
      </nav>

      {/* Registrar contacto, crear pedido o evento desde cualquier pantalla. En los formularios de una
          sola pantalla («Reportar un problema», «Nuevo pedido») no: ahí el botón de abajo es «Enviar», y
          el «+» lo tapaba. */}
      {activeNavKey !== "reportar-problema" && activeNavKey !== "mis-tickets-nuevo" && (
        <QuickCreateFab
          puedeCoordinar={puedeCoordinar}
          puedeRegistrar={puedeAbrir("/crm/nuevo", userRoleKey)}
          puedeReportar={puedeAbrir("/reportes", userRoleKey)}
          puedePedirComoCliente={puedeAbrir("/mis-tickets/nuevo", userRoleKey)}
        />
      )}
    </div>
  );
}
