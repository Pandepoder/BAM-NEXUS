/**
 * Los pasos de «Primeros pasos» por rol. Sin React, para poder probar que cada rol
 * solo lea de pantallas y botones que tiene (`tests/unit/atajos-por-rol.test.ts`).
 */

export type Paso = { texto: string; enlace?: { href: string; etiqueta: string } };

const BARRA = "La barra de abajo te lleva a lo que más usas; «Más» abre el menú completo.";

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
  visit_responsible: [
    { texto: "En la Agenda llega lo que tu líder te asigna. Toca una tarjeta para ver qué hacer y, al terminar, registra cómo te fue. La barra de abajo te lleva a lo que más usas; «Más» abre el menú completo." },
    { texto: "En el Directorio están tus contactos asignados, con botones para llamar o mandar correo.", enlace: { href: "/crm/contacts?asignados=mios", etiqueta: "Ver mis asignados" } },
    { texto: "En «Mi perfil» mantén al día tu foto y contraseña para trabajar con tu equipo." },
    { texto: "¿Detectaste una incidencia? Toca el botón + de abajo a la derecha para avisar de una incidencia: le llega a tu líder para revisión.", enlace: { href: "/avisar-incidencia", etiqueta: "Avisar de una incidencia" } }
  ],
  capturist: [
    { texto: "Para registrar a alguien toca «Registrar» en la barra de abajo (solo lo marcado con * es obligatorio). Con el botón + de abajo a la derecha también puedes avisar de una incidencia (le llega a tu líder).", enlace: { href: "/avisar-incidencia", etiqueta: "Avisar de una incidencia" } },
    { texto: "En el Directorio buscas por nombre o teléfono." },
    { texto: "¿Sin señal? No pasa nada: el registro se guarda y se envía solo cuando vuelve la conexión." },
    { texto: "«Mi día» te dice cuánto llevas hoy y qué insignia está cerca. Tócala para verlas todas." }
  ],
  territorial_coordinator: [
    { texto: "El Inicio te dice cómo va tu equipo hoy: pedidos abiertos, vencimientos y carga de cada quien." },
    { texto: "En la Agenda, «Nueva actividad» organiza actividades y las asigna a tu gente.", enlace: { href: "/equipo", etiqueta: "Ir a la Agenda" } },
    { texto: "El botón + de abajo a la derecha registra un contacto, levanta una incidencia (un pedido o aviso) o crea una actividad, desde cualquier pantalla." },
    { texto: "En Equipos organizas tus equipos y sus integrantes.", enlace: { href: "/admin-equipos", etiqueta: "Ir a Equipos" } }
  ],
  direction: [
    { texto: "El Inicio te dice cómo van tus equipos hoy; el Análisis, tus indicadores en números." },
    { texto: "En Equipos ves tus equipos y a sus integrantes, y puedes reacomodarlos.", enlace: { href: "/admin-equipos", etiqueta: "Ir a Equipos" } },
    { texto: "El botón + de abajo a la derecha registra un contacto, levanta una incidencia (un pedido o aviso) o crea una actividad, desde cualquier pantalla." },
    { texto: BARRA }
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
