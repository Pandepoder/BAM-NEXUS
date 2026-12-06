# CRM-BAM — Sistema de Gestión de Tickets Digitales Multi-Cliente

![Next.js](https://img.shields.io/badge/Next.js-15.5-0C3148.svg)
![React](https://img.shields.io/badge/React-19-0C3148.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-0C3148.svg)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-0C3148.svg)
![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-0C3148.svg)
![Docker](https://img.shields.io/badge/Docker-Ready-0C3148.svg)

**CRM-BAM** es la plataforma operativa y portal de tickets multi-cliente de **BAM** (*«Existimos para servir, creamos para vivir»*), diseñada para gestionar pedidos digitales de los 5 departamentos operativos: **Diseño, Marketing, Multimedia, Programación y Soporte IT**.

---

## Características Principales

### 1. Portal de Clientes con Aislamiento Estricto
- Cada usuario con rol `cliente` accede únicamente a `/mis-tickets`, `/mis-tickets/nuevo` y `/tickets/[id]` sobre sus propios pedidos.
- Ningún cliente puede ver tickets, adjuntos, entregables ni notas internas de otros clientes ni abrir módulos internos (`/admin-*`, `/crm/*`, `/analytics`, `/resumen`, `/equipo`, `/auditoria`).
- Flujo de aprobación directa: cuando un entregable pasa a **En revisión**, el cliente puede aprobarlo (cierra a *Resuelto*) o solicitar ajustes (*Cambios solicitados*).

### 2. Acceso Exclusivo por Invitación de Administración
- El registro público está cerrado (`POST /api/auth/register` devuelve `403 invite_only` sin invitación válida).
- Desde `/admin-usuarios`, la administración genera enlaces de invitación de un solo uso con token criptográfico (almacenado solo como hash SHA-256), vigencia de 7 días, revocables y auditados.

### 3. Bandeja Operativa BAM y Seguimiento
- **Bandeja de Tickets (`/admin-incidencias`):** folios secuenciales `BAM-XXXX`, filtros por departamento, prioridad (`baja`, `media`, `alta`, `urgente`), cliente y estatus.
- **Detalle unificado (`/tickets/[id]`):** hilo con separación estricta entre comentarios públicos (visibles al cliente) y notas internas BAM, más carga segura de imágenes, videos y documentos (`.pdf`, `.zip`, `.docx`, `.xlsx`, `.pptx`, `.txt`, `.csv` hasta 25 MB).
- **Equipos, Agenda, Directorio, Analítica y Auditoría:** coordinación de departamentos BAM, trazabilidad en `audit_logs` y cifrado AES-256-GCM en reposo para datos personales.

---

## Roles del Sistema

| Rol | Clave | Pantalla inicial | Alcance |
| :--- | :--- | :--- | :--- |
| Administrador | `admin` | `/resumen` | Control total de usuarios, invitaciones, equipos, tickets y auditoría |
| Project Manager | `pm` | `/resumen` | Coordinación operativa, asignación de tickets, prioridades y fechas compromiso |
| Especialista | `especialista` | `/admin-incidencias` | Atención de tickets asignados, carga de entregables y comentarios |
| Cliente | `cliente` | `/mis-tickets` | Portal aislado con sus propios pedidos, insumos, comentarios públicos y aprobaciones |

*(Los roles heredados en base de datos se conservan intactos para no romper registros históricos).*

---

## Inicio Rápido en Local

```bash
# 1. Instalar dependencias
pnpm install

# 2. Configurar variables de entorno
cp .env.example .env

# 3. Levantar PostgreSQL (Docker) y aplicar migraciones aditivas
pnpm db:start
pnpm db:migrate

# 4. (Solo en entorno local de desarrollo) Sembrar usuarios .local de prueba
SEED_USER_PASSWORD=dev-local-pass pnpm db:seed

# 5. Iniciar servidor web
pnpm web:dev
```

---

## Scripts Principales

| Comando | Descripción |
| :--- | :--- |
| `pnpm web:dev` | Servidor de desarrollo Next.js en `http://localhost:3000` |
| `pnpm db:migrate` | Aplica migraciones SQL aditivas pendientes (`db/migrations/*.sql`) |
| `pnpm db:bootstrap` | Arranque completo para una base vacía (en base con datos solo migra) |
| `pnpm typecheck` | Verificación TypeScript del monorepo (`tsc --noEmit`) |
| `pnpm lint` | ESLint + verificador de fronteras modulares (`check-module-boundaries.mjs`) |
| `pnpm test:unit` | Pruebas unitarias y de aislamiento (Vitest) |
| `pnpm test:integration` | Pruebas de integración contra PostgreSQL |
| `pnpm qa` | Suite end-to-end contra servidor HTTP activo (`scripts/qa-suite.ts`) |
| `pnpm build` | Compilación de producción Next.js |

---

## Despliegue y Seguridad

- Consulta [docs/deployment-hostinger.md](docs/deployment-hostinger.md) para despliegue con Docker Compose + Caddy.
- Consulta [HALLAZGOS_Y_VERIFICACION_DATOS_BAM.txt](HALLAZGOS_Y_VERIFICACION_DATOS_BAM.txt) para la lista de verificación de datos corporativos, legales y de base de datos antes de abrir a clientes externos.
