# Guía de Despliegue de CRM-BAM en VPS (Docker + Caddy)

Esta guía describe cómo desplegar **CRM-BAM** en un VPS Ubuntu utilizando Docker Compose y Caddy para proxy inverso automático con HTTPS.

## Requisitos Previos

1. Un VPS con Ubuntu 22.04/24.04 (o equivalente).
2. Un dominio apuntando a la IP pública del VPS (registro DNS `A`).
3. Docker y Docker Compose instalados en el servidor.

## Pasos de Instalación

1. **Clonar el repositorio**
   ```bash
   git clone <url-del-repositorio> crm-bam
   cd crm-bam
   ```

2. **Configurar variables de entorno**
   ```bash
   cp .env.production.example .env
   # Edita .env con tus valores reales antes de levantar contenedores
   ```
   Variables críticas a verificar en `.env`:
   - `DOMAIN=tudominio.com` (Caddy emitirá certificado TLS con Let's Encrypt).
   - `DATABASE_URL` y credenciales `POSTGRES_*`.
   - `SESSION_SECRET` (mínimo 32 caracteres aleatorios).
   - `DATABASE_ENCRYPTION_KEY` (**exactamente 32 caracteres**; si conectas una base de datos que ya tiene datos cifrados, **debes usar la misma llave original** o los campos cifrados serán ilegibles).
   - `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

3. **Levantar los servicios**
   ```bash
   docker compose up -d --build
   ```

## Arquitectura del Despliegue

- **db**: PostgreSQL 16 (atado a `127.0.0.1:54329` para no exponer Postgres a internet).
- **migrate**: aplica migraciones pendientes (`pnpm db:migrate`) antes de arrancar `web` y `outbox-worker`.
- **web**: Next.js Standalone (API + portal web + portal de clientes en un solo contenedor).
- **outbox-worker**: procesa eventos en cola (`pnpm outbox:run-once`).
- **backup**: genera volcados periódicos en `/backups` (`scripts/ops/backup.sh`).
- **caddy**: proxy inverso HTTPS en los puertos 80/443.

## Monitoreo

- Logs de la aplicación: `docker compose logs -f web`
- Logs de Caddy (SSL): `docker compose logs -f caddy`
- Healthcheck: `https://tudominio.com/api/health`

## Base de datos: primera vez vs base existente

- **Si conectas una base con datos previos:** haz un respaldo (`pg_dump`) y deja que `migrate` (o `pnpm db:migrate`) aplique la migración aditiva `0031` sin borrar ningún registro.
- **Si levantas una base totalmente vacía:**
  ```bash
  docker compose run --rm -e ADMIN_EMAIL="admin@tudominio.com" -e ADMIN_PASSWORD="tu-password-seguro" migrate pnpm db:bootstrap
  ```
  Sobre una base que ya tiene usuarios, `db:bootstrap` se detiene tras migrar y no borra nada.
