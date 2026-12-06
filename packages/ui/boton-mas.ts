/**
 * Qué ofrece el botón «+» de cada pantalla del panel. Sin React ni íconos, para poder probarlo
 * (`tests/unit/atajos-por-rol.test.ts`): cada opción lleva a una pantalla que quien la ve puede abrir.
 */

export type OpcionDelBotonMas = Readonly<{
  href: string;
  etiqueta: string;
  ayuda: string;
  /** El ícono lo pone el botón (`QuickCreateFab`); aquí solo cuál. */
  icono: "ciudadano" | "incidencia" | "evento" | "aviso" | "pedido";
  color: string;
}>;

const CIUDADANO: OpcionDelBotonMas = {
  href: "/crm/nuevo",
  etiqueta: "Contacto",
  ayuda: "Registrar a una persona en el directorio",
  icono: "ciudadano",
  color: "#0C3148"
};

const INCIDENCIA: OpcionDelBotonMas = {
  href: "/reportes",
  etiqueta: "Pedido o ticket",
  ayuda: "Abrir un pedido para un cliente o un aviso interno",
  icono: "incidencia",
  color: "#D72828"
};

const EVENTO: OpcionDelBotonMas = {
  href: "/equipo?crear=evento",
  etiqueta: "Evento o actividad",
  ayuda: "Reunión, seguimiento o actividad",
  icono: "evento",
  color: "#144666"
};

const AVISO: OpcionDelBotonMas = {
  href: "/avisar-incidencia",
  etiqueta: "Avisar de una incidencia",
  ayuda: "Reportar una incidencia para revisión",
  icono: "aviso",
  color: "#9F4C04"
};

const PEDIDO_CLIENTE: OpcionDelBotonMas = {
  href: "/mis-tickets/nuevo",
  etiqueta: "Nuevo pedido",
  ayuda: "Solicitar un nuevo trabajo digital a BAM",
  icono: "pedido",
  color: "#D72828"
};

/**
 * Contacto primero (lo que más se hace); con una sola opción, el botón lleva directo a ella.
 * `puedeReportar`: abre `/reportes` (por omisión coincide con `puedeCoordinar`).
 * `puedeAvisar`: abre `/avisar-incidencia`; solo se ofrece a quien no puede abrir `/reportes`.
 * `puedePedirComoCliente`: abre `/mis-tickets/nuevo` (rol `cliente`).
 */
export function opcionesDelBotonMas(
  puedeCoordinar: boolean,
  puedeRegistrar: boolean,
  puedeAvisar = false,
  puedeReportar = puedeCoordinar,
  puedePedirComoCliente = false
): OpcionDelBotonMas[] {
  if (puedePedirComoCliente) return [PEDIDO_CLIENTE];
  return [
    ...(puedeRegistrar ? [CIUDADANO] : []),
    ...(puedeCoordinar && puedeReportar ? [INCIDENCIA] : []),
    ...(puedeCoordinar ? [EVENTO] : []),
    ...(!(puedeCoordinar && puedeReportar) && puedeAvisar ? [AVISO] : [])
  ];
}
