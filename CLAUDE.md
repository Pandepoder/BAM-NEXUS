# CRM-BAM: guía de arquitectura e instrucciones para agentes

Sistema de gestión de tickets, clientes y operación diaria para trabajos digitales de la empresa contratista **BAM** (*«Existimos para servir, creamos para vivir»*).

**Departamentos operativos de BAM:**
- **Diseño**
- **Marketing**
- **Multimedia**
- **Programación**
- **Soporte IT**

La aplicación está pensada **móvil primero** (operación rápida desde teléfono o escritorio, tolerante a cortes de red) y toda la interfaz se escribe en **español claro y directo**.

Antes de modificar una pantalla o iniciar el rebranding, revisa [docs/PROGRESO_Y_AUDITORIA_IMAGEN_BAM.md](docs/PROGRESO_Y_AUDITORIA_IMAGEN_BAM.md).

---

## Comandos

| Para | Comando |
| :--- | :--- |
| Base local (Docker, `127.0.0.1:54329`) | `pnpm db:start` |
| Typecheck raíz | `pnpm typecheck` |
| Typecheck aplicación web | `pnpm --filter @tonala/web exec tsc --noEmit` |
| Linter y fronteras de módulos | `pnpm lint` |
| Pruebas unitarias | `pnpm test:unit` |
| Pruebas de integración (requiere Postgres) | `pnpm test:integration` |
| Validación completa (CI) | `pnpm validate` |
| Compilar producción | `pnpm build` (o `pnpm web:build`; detén antes `next dev`) |

- Las migraciones se prueban siempre en una base local desechable, **nunca contra producción**.
- Los recorridos de navegador van contra `next start`, no contra `next dev`.

---

## Reglas de oro

1. **Sin commit ni PR** hasta que el dueño lo solicite explícitamente. Nunca `git add -A`.
2. **Tipado estricto y limpieza:** `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `@typescript-eslint/consistent-type-imports: "error"`, `unused-imports/no-unused-imports: "error"`. Respeta las fronteras de módulos verificadas por `scripts/check-module-boundaries.mjs`.
3. **Migraciones solo aditivas:** escritas a mano (`db/migrations/NNNN_*.sql` + `meta/_journal.json`), idempotentes (`IF NOT EXISTS`). Las restricciones (`CHECK`, `NOT NULL`) llevan su propia prueba de integración.
4. **Cero elementos de adorno:** ningún botón, pestaña o campo muerto (`tests/unit/sin-adorno.test.ts`).
5. **Teléfono primero:** 375 px sin desborde horizontal, objetivos táctiles de al menos 44 px, modales en `z-[110]`, avisos en `z-[1200]`.
6. **Formularios resilientes:** alta de tickets, contactos y actividades con cola offline (`enviarOEncolar`), clave idempotente (`clientRequestId`) y confirmación explícita (`avisar`).
7. **Antes de cambiar permisos de una ruta, busca todas sus llamadas:** varias pantallas comparten endpoints.
8. **No se inventan credenciales ni secretos:** nunca contraseñas en código cliente ni en logs.

---

## Roles, alcance y permisos

### Modelo de roles objetivo (CRM-BAM)

| Perfil | Rol objetivo | Alcance y responsabilidades |
| :--- | :--- | :--- |
| **Dirección / Socio** | `admin` | Gobierno total: departamentos, equipos, usuarios, clientes, tickets, métricas y auditoría completa (`is_master_admin` para la cuenta maestra). |
| **Project Manager** | `pm` | Coordina proyectos y departamentos asignados: crea/asigna tickets, gestiona equipos, aprueba avisos y supervisa entregas y SLA. |
| **Especialista** | `especialista` | Integrante de Diseño, Marketing, Multimedia, Programación o Soporte IT: trabaja los tickets y actividades asignadas a su persona o equipo y levanta avisos internos. |
| **Cliente** | `cliente` | Consulta y levanta solicitudes/tickets de su cuenta y revisa avances y entregables visibles para su organización (sin acceso a operación interna ni a otros clientes). |

> **Roles en el código (Fase 1 del plan de limpieza, diciembre de 2026):** solo existen `admin`, `pm`, `especialista` y `cliente` (`ROLES_DEL_SISTEMA` en `packages/ui/capacidades.ts`). Una base anterior puede conservar en `roles` las filas `direction`, `territorial_coordinator`, `capturist` y `visit_responsible`: no se otorgan (`esRolDelSistema` en invitaciones y cambios de rol), no abren pantallas, y una cuenta con uno de ellos no inicia sesión (`rol_retirado`; una sesión abierta antes se cierra con `/login?motivo=rol-retirado`). «Avisar de una incidencia» se retiró: abren pedidos administración, PM, el especialista que lidera un equipo (entran «por aceptar») y el cliente. Toda migración de roles debe hacerse con migraciones aditivas y pruebas de matriz por rol.

> **Agenda (Fase 2 del plan de limpieza, diciembre de 2026):** los tipos de actividad de fábrica son los de BAM (migración `0034_agenda_de_bam.sql`); los del sistema anterior y los perfiles de prospecto quedan archivados, no borrados. Un tipo nuevo nace en «Otro» y solo usa uno de los 5 departamentos u «Otro» (`esCategoriaDeAlta`). «Mi día», metas e insignias salieron: de `celebraciones.ts` solo queda el aviso de «guardado».

> **QR del ticket (diciembre de 2026):** cada ticket tiene una etiqueta con QR (`components/QrDelTicket.tsx`, `lib/qr-del-ticket.ts`, librería `qrcode` en el navegador) que lleva solo el enlace a `/tickets/<id>`: sin nombres ni título, porque se pega a la vista de cualquiera. Abrirlo pide sesión y respeta el alcance de la ficha. Desde un pedido cerrado, el cliente pide soporte otra vez (`/mis-tickets/nuevo?relacionado=<id>`, `pedidoRelacionado`).

> **Citas con clientes (diciembre de 2026):** el cliente pide una videollamada, llamada o reunión en persona en `/mis-citas` (también desde la ficha de un pedido abierto); BAM la confirma, cambia, rechaza o cancela en `/citas` (tabla `client_appointments`, migración 0035). Quién ve y decide vive en `lib/citas-servicio.ts`; nombres, límites, la hora de México (UTC−6) y el `.ics` en `lib/citas.ts`. El enlace de Meet, Zoom o Teams lo pega BAM: no hay integración con calendarios. **Avisos por correo:** opcionales, por SMTP (`SMTP_HOST`, ver `.env.example`; `loadMailEnv` en `packages/config/correo.ts`). A quién y qué dice, en `lib/citas-correos.ts` (puro, probado); el envío, en `lib/correo.ts` (`nodemailer`, en segundo plano después de guardar, 3 intentos, sin cola en la base, nunca direcciones en el registro). Sin `SMTP_HOST` no se manda nada y nada falla.

> **Fase 3 del plan de limpieza (diciembre de 2026):** salieron las visitas a ciudadanos del sistema anterior (pantallas `/crm/my-visits` y `/equipo/mis-visitas`, sus APIs, el módulo `visits` y su paso por la Agenda, la ficha del ciudadano, la baja de un ciudadano y los permisos `Visits*`) y el código muerto (`/api/resumen` con `lib/resumen-kpis.ts`, `/api/admin/promover`, `/api/auth/invitacion`, `/api/equipo/mis-contactos` con su pantalla, `/api/incidencias/bulk` y los módulos `inbox`, `logistics` y `routes`). Las tablas `visits` y `visit_results`, `event_reports.visit_id` y `activity_catalog_options.creates_visit` siguen en la base, sin uso, hasta la Fase 4. El perfil (`lib/perfil.ts`) ya no enseña ciudadanos, colonias ni secciones: enseña la carga de pedidos de la persona (asignados; de un cliente, los que pidió) y su Agenda, recortados con `incidentScopeCondition`. Siguen en el código, sin pantalla que los use, el worker del outbox, el motor de proyecciones (con eventos de visitas) y los adaptadores de `src/http`: se deciden con la Fase 4.

### Tres niveles de control (nunca mezclarlos)

- **Acceso a pantallas:** única fuente de verdad en `packages/ui/capacidades.ts` (`ACCESO_A_PANTALLAS`). Toda pantalla en `apps/web/app/(shell)/` exige `await requirePageAccess("/<ruta>")` (`tests/unit/capacidades.test.ts`). El menú (`packages/ui/role-home.ts`) se deriva de esa misma lista.
- **Visibilidad de datos (alcance):** `resolveUserNetworkScope` (`apps/web/src/lib/network-hierarchy.ts`) junto con `contact-visibility.ts`, `incident-visibility.ts`, `alcance-municipal.ts` y `perfil.ts`. Un alcance vacío ve **nada**, jamás «sin filtro».
- **Permisos de escritura («ver no es trabajar»):** `permisos-incidencias.ts`, `permisos-contacto.ts`, `permisos-equipos.ts`, `gobierno-de-cuentas.ts`. Los registros visibles sin permiso de edición devuelven `403`.
- **No existencia fuera de alcance:** un identificador ajeno o mal formado responde **404**, no `403` (`esUuid` en `apps/web/src/lib/ids.ts`).

---

## Privacidad y auditoría

- **Datos sensibles cifrados en reposo (AES-256-GCM):** teléfonos, correos y datos personales en `contacts` usan `encryptedText`. `contacts.display_name` permanece en claro para búsqueda acotada por alcance en el servidor.
- **Sin datos personales en URLs:** los términos de búsqueda viajan en el cuerpo de consultas `POST` (modelo: `POST /api/incidencias/consulta`, `POST /api/directorio/consulta`, `POST /api/admin/usuarios/consulta`).
- **Archivos subidos privados (`/api/upload`, `/api/uploads`):** todo adjunto verifica autoría al guardarse (`motivoSiAdjuntosAjenos`) y alcance al consultarse (`puedeVerArchivo`).
- **Auditoría inmutable:** toda acción sensible (cambios de rol, altas/bajas, exportaciones, consultas del administrador maestro, cambios en cuentas o tickets críticos) queda en `audit_logs` mediante `apps/web/src/lib/auditoria.ts`, con etiqueta obligatoria en `apps/web/src/lib/auditoria-acciones.ts` (`tests/unit/auditoria-acciones.test.ts`). Nunca se registran contraseñas ni datos cifrados en claro en la auditoría.

---

## Identidad visual BAM

Paleta oficial (`ROUGH LOGO LEMA HEX.pdf`):
- **Petróleo BAM:** `#0C3148` (base oscura, sidebar, encabezados y tinta principal)
- **Rojo BAM:** `#D72828` (isologotipo flama-plumilla + `BAM`, marca y CTA sobre claro)
- **Naranja BAM:** `#F07F12` (acentos sobre oscuro o con tinta `#0C3148`)
- **Dorado BAM:** `#FBBF48` (acentos activos en oscuro, badges con tinta `#0C3148`)
- **Arena BAM:** `#EAE2B7` (superficies suaves y texto secundario sobre `#0C3148`)

Reglas obligatorias:
- Mantener contraste **WCAG 2.1 AA mínimo (4.5:1)** en todo texto: nunca texto `#FBBF48`, `#EAE2B7` o `#F07F12` sobre blanco, ni logo `#D72828` directo sobre `#0C3148` sin pastilla clara o variante monocromática.
- Servir fuentes de forma **local** (`next/font/local` en `apps/web/src/fonts/`), sin dependencias externas de red en compilación ni en ejecución.

---

## Dónde está cada módulo

| Módulo | Ubicación |
| :--- | :--- |
| Pantallas del panel | `apps/web/app/(shell)/<pantalla>/` (`resumen`, `admin-incidencias`, `tickets`, `mis-tickets`, `reportes`, `admin-equipos`, `admin-usuarios`, `crm`, `equipo`, `analytics`, `auditoria`, `perfil`, `reportar-problema`, `problemas-reportados`, `citas`, `mis-citas`); solo redirigen enlaces viejos: `admin-inbox`, `historial-incidencias`, `inbox`, `settings` |
| APIs | `apps/web/app/api/` (`incidencias`, `citas`, `crm`, `directorio`, `equipo`, `admin`, `auth`, `problemas`, `upload`, `uploads`, `users`, `health`) |
| Lógica de negocio | `apps/web/src/lib/*-servicio.ts` y helpers (las rutas validan y delegan) |
| Menú, armazón y botón «+» | `packages/ui/role-home.ts`, `packages/ui/AppShell.tsx`, `packages/ui/boton-mas.ts`, `packages/ui/capacidades.ts` |
| Esquema Drizzle y migraciones | `packages/shared/database/schema.ts`, `db/migrations/` |
| Auditoría | `apps/web/src/lib/auditoria.ts`, `apps/web/src/lib/auditoria-acciones.ts` |
| Avisos y cola offline | `apps/web/src/lib/avisos.ts`, `apps/web/src/lib/cola-de-envios.ts` |
| Marca y páginas de acceso | `apps/web/src/lib/marca.ts`, `apps/web/app/publico.css`, `apps/web/src/components/MarcaAcceso.tsx` |

---

## Cómo se verifica cualquier cambio

1. **Pruebas unitarias:** `pnpm test:unit` (`apps/web/src/lib/*.test.ts`, `packages/**/*.test.ts`, `tests/unit/`).
2. **Typecheck completo:** `pnpm typecheck` y `pnpm --filter @tonala/web exec tsc --noEmit`.
3. **Linter y fronteras:** `pnpm lint`.
4. **Build de producción:** `pnpm build`.
5. **Pruebas de integración y matriz de permisos** (con Postgres activo): `pnpm test:integration` usando `crearBaseDesechable`.
