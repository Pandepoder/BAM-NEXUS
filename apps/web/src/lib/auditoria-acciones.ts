/**
 * Los nombres en claro de lo que queda en `audit_logs`, y los grupos del filtro de la pantalla de
 * auditoría. Sin dependencias: lo usa también `tests/unit/auditoria-acciones.test.ts`, que falla si el
 * código escribe una acción que aquí no tiene nombre.
 */

/** El nombre en claro de cada acción, para la pantalla. Lo que no esté aquí sale con su clave. */
export const ACCIONES: Record<string, string> = {
  "user.create": "Alta de cuenta",
  "user.invite": "Invitación enviada",
  "user.invite_accept": "Invitación aceptada",
  "user.invite_revoke": "Invitación revocada",
  "user.approve": "Solicitud aceptada",
  "user.reject": "Solicitud rechazada",
  "user.role_change": "Cambio de rol",
  "user.access_type_change": "Cambio de categoría",
  "user.activate": "Cuenta reactivada",
  "user.deactivate": "Cuenta dada de baja",
  "user.password_reset": "Contraseña restablecida",
  "user.sessions_closed": "Sesiones cerradas",
  "user.rename": "Cambio de nombre",
  "user.municipality_change": "Cambio de municipio",
  "user.daily_goal_set": "Meta del día fijada",
  "user.delete": "Cuenta eliminada",
  "admin.master_named": "Administrador maestro nombrado",
  "admin.master_replaced": "Administrador maestro reemplazado",
  "admin.console_rescue": "Rescate desde la consola",
  "municipality.assign": "Municipio asignado",
  "master.view": "Consulta del maestro",
  "contacts.export": "Exportación de contactos",
  "contacts.deactivate": "Contacto dado de baja",
  "contacts.register": "Alta de contacto",
  "contacts.update": "Datos de contacto corregidos",
  "contacts.import": "Contactos importados desde Excel",
  "contacts.import_review": "Excel revisado antes de importar",
  "contacts.locate": "Domicilio de un contacto buscado en el mapa",
  "incidents.archive_resolved": "Ticket archivado",
  "tickets.status_change": "Cambio de estado de un ticket",
  "tickets.assign": "Ticket asignado",
  "tickets.priority_change": "Cambio de prioridad de un ticket",
  "tickets.due_change": "Cambio de fecha compromiso",
  "tickets.client_link": "Cliente vinculado a un ticket",
  "territory.contact_linked": "Domicilio vinculado",
  "assignments.responsible_assigned": "Responsable asignado",
  "visits.scheduled": "Visita agendada",
  "visits.completed": "Visita cerrada",
  "prospect.convert": "Prospecto convertido en contacto",
  "agenda.task.create": "Actividad registrada",
  "agenda.task.update": "Actividad editada",
  "agenda.task.start": "Actividad iniciada",
  "agenda.task.complete": "Actividad cerrada",
  "agenda.task.cancel": "Actividad cancelada",
  "agenda.task.reschedule": "Actividad reprogramada",
  "agenda.task.archive": "Actividad archivada",
  "agenda.task.restore": "Actividad restaurada",
  "agenda.catalog.create": "Opción de catálogo creada",
  "agenda.catalog.update": "Opción de catálogo editada",
  "agenda.catalog.archive": "Opción de catálogo archivada",
  "agenda.catalog.restore": "Opción de catálogo restaurada",
  "agenda.catalog.merge": "Opciones de catálogo fusionadas",
  // Citas con clientes (diciembre de 2026, migración 0035).
  "citas.request": "Cita pedida por un cliente",
  "citas.confirm": "Cita confirmada",
  "citas.reschedule": "Cita cambiada de horario",
  "citas.reject": "Cita rechazada",
  "citas.cancel": "Cita cancelada",
  // Plan de auditoría de menús, fase 3 (Escucha Social).
  "social.status_change": "Cambio de estado de una petición",
  "social.turn": "Petición turnada a una dependencia",
  "social.unturn": "Turno de una petición quitado",
  // Plan de auditoría de menús, fase 4 (Estructura Electoral).
  "electoral.assign": "Nombramiento en una sección electoral",
  "electoral.change": "Cambio de rol o casilla de un nombramiento",
  "electoral.remove": "Nombramiento quitado de una sección",
  // Plan de auditoría de menús, fase 5 (Logística).
  "inventory.edit": "Artículo de logística editado",
  "inventory.archive": "Artículo de logística archivado",
  "inventory.restore": "Artículo de logística devuelto a la lista"
};

/** Grupos del filtro de la pantalla: prefijos de acción. */
export const GRUPOS_DE_ACCIONES = [
  { clave: "cuentas", etiqueta: "Cuentas y privilegios", prefijos: ["user.", "admin."] },
  { clave: "municipios", etiqueta: "Municipios", prefijos: ["municipality.", "user.municipality_change"] },
  { clave: "consultas", etiqueta: "Consultas del maestro", prefijos: ["master.view"] },
  { clave: "exportaciones", etiqueta: "Exportaciones", prefijos: ["contacts.export"] },
  { clave: "padron", etiqueta: "Contactos", prefijos: ["contacts."] },
  { clave: "incidencias", etiqueta: "Tickets, agenda y citas", prefijos: ["incidents.", "tickets.", "agenda.", "citas."] },
  { clave: "escucha", etiqueta: "Escucha Social", prefijos: ["social."] },
  { clave: "estructura", etiqueta: "Estructura Electoral", prefijos: ["electoral."] },
  { clave: "logistica", etiqueta: "Logística", prefijos: ["inventory."] }
] as const;
