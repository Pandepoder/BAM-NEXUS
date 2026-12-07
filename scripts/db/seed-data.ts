export const roleSeeds = [
  { key: "admin", name: "Administrador" },
  { key: "pm", name: "Project Manager" },
  { key: "especialista", name: "Especialista" },
  { key: "cliente", name: "Cliente" }
  // Los cuatro roles del sistema anterior (direction, territorial_coordinator, capturist,
  // visit_responsible) salieron en la Fase 1 del plan de limpieza: una base nueva ya no los tiene.
] as const;

/**
 * Usuarios que crea la semilla: fixtures para las pruebas de integracion y para tener
 * con que entrar en desarrollo local. No son un "modo demo" ni una funcion del producto.
 *
 * Todos usan el dominio .local, reservado por RFC 6762 y por tanto incapaz de coincidir
 * con un correo de trabajo. Antes esta lista incluia admin@tonala.gob.mx y
 * admin@elapp.com.mx, que son valores por omision de ADMIN_EMAIL: como el upsert reescribe
 * password_hash, sembrar sobre una base real le cambiaba la contrasena al administrador.
 *
 * Si agregas uno, usa .local. tests/unit/seed-user-isolation.test.ts falla si no lo haces.
 *
 * El de administración sale como administrador maestro si la base todavía no tiene uno, y si no, como
 * administrador de Tonalá (etapa 6: `seeds.ts`).
 */
export const userSeeds = [
  {
    email: "admin@pruebas.local",
    displayName: "Admin de Pruebas",
    roleKey: "admin"
  },
  {
    email: "pm@pruebas.local",
    displayName: "PM de Pruebas",
    roleKey: "pm"
  },
  {
    email: "especialista@pruebas.local",
    displayName: "Especialista de Pruebas",
    roleKey: "especialista"
  },
  {
    email: "cliente@pruebas.local",
    displayName: "Cliente de Pruebas",
    roleKey: "cliente"
  }
] as const;

// Fase 4 del plan de limpieza: la semilla ya no trae cartografía (catálogo de colonias, secciones electorales
// y su liga). Las tablas siguen en la base, sin uso; los generadores de secciones salieron con el código.

export const incidentReportCategorySeeds = [
  "logistics",
  "security",
  "irregularity",
  "general"
] as const;
