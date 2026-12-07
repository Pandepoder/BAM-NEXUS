/**
 * Los pasos de «Primeros pasos» por rol. Sin React, para poder probar que cada rol
 * solo lea de pantallas y botones que tiene (`tests/unit/atajos-por-rol.test.ts`).
 */

export type Paso = { texto: string; enlace?: { href: string; etiqueta: string } };

export const PASOS: Readonly<Record<string, readonly Paso[]>> = {
  cliente: [
    { texto: "En «Mis pedidos» ves únicamente tus pedidos con BAM, su folio, prioridad y avance en tiempo real." },
    { texto: "Usa «Nuevo pedido» o el botón + para solicitar trabajo a Diseño, Marketing, Multimedia, Programación o Soporte IT.", enlace: { href: "/mis-tickets/nuevo", etiqueta: "Crear nuevo pedido" } },
    { texto: "Abre cualquiera de tus pedidos para escribirle al equipo de BAM, subir insumos y descargar entregables." },
    { texto: "Cuando un entregable pase a «En revisión», podrás aprobarlo para cerrar el pedido o pedir ajustes desde el mismo hilo." }
  ],
  especialista: [
    { texto: "En la Bandeja de pedidos ves lo asignado a ti o a tu departamento para trabajarlo y subir entregables.", enlace: { href: "/admin-incidencias", etiqueta: "Abrir la bandeja" } },
    { texto: "Dentro de cada pedido cambias el estado a «En proceso» o «En revisión» y dejas notas internas o respuestas al cliente." },
    { texto: "En la Agenda llevas tus reuniones y entregas programadas.", enlace: { href: "/equipo", etiqueta: "Ir a la Agenda" } },
    { texto: "En el Directorio consultas a los contactos vinculados a tus proyectos.", enlace: { href: "/crm/contacts", etiqueta: "Abrir Directorio" } }
  ],
  pm: [
    { texto: "El Inicio te dice tu siguiente movimiento y el pulso de carga de tu equipo." },
    { texto: "En la Bandeja de pedidos recibes lo que piden los clientes, asignas departamento o especialista y defines prioridad y fecha compromiso.", enlace: { href: "/admin-incidencias", etiqueta: "Abrir la bandeja" } },
    { texto: "El botón + de abajo a la derecha registra un contacto, levanta una incidencia (un pedido o aviso) o crea una actividad desde cualquier pantalla." },
    { texto: "En Equipos organizas los departamentos BAM y sus especialistas.", enlace: { href: "/admin-equipos", etiqueta: "Ir a Equipos" } }
  ],
  admin: [
    { texto: "El Inicio te da el pulso del día; el Análisis, tus indicadores en números." },
    { texto: "En Usuarios y permisos invitas clientes y especialistas, cambias roles y gestionas accesos.", enlace: { href: "/admin-usuarios", etiqueta: "Ir a Usuarios" } },
    { texto: "En Equipos armas los departamentos BAM y sus integrantes.", enlace: { href: "/admin-equipos?vista=tablero", etiqueta: "Abrir el tablero" } },
    { texto: "El botón + de abajo a la derecha registra un contacto, levanta una incidencia (un pedido o aviso) o crea una actividad, desde cualquier pantalla." }
  ]
};

export const PIE_PARA_REPORTAR: Paso = {
  texto: "¿Algo falla o no se entiende? Toca «Reportar este problema» en el aviso, o búscalo en el menú (en el teléfono, en «Más»).",
  enlace: { href: "/reportar-problema", etiqueta: "Reportar un problema" }
};

export function pasosDe(rol: string): readonly Paso[] | null {
  return PASOS[rol] ?? null;
}
