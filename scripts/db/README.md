# Scripts de Base de Datos — CRM-BAM

Todos los cambios de esquema viven en `db/migrations/*.sql` y se aplican con:

```bash
pnpm db:migrate
```

Las migraciones son **100% aditivas**: nunca borran tablas ni filas existentes. En particular, la migración `0031_crm_bam_tickets_multi_cliente.sql` incorpora los roles BAM (`pm`, `especialista`, `cliente`), invitaciones (`user_invitations`), folios `BAM-XXXX`, prioridad, fecha compromiso y visibilidad pública/interna de comentarios conservando todos los registros históricos.

## Actualizar una base de datos que ya tiene datos

1. **Respalda tu base de datos antes de migrar** (`pg_dump` o `scripts/ops/backup.sh`).
2. Ejecuta:

```bash
pnpm db:migrate
```

## Levantar una base de datos completamente nueva

```bash
ADMIN_EMAIL=admin@tudominio.com ADMIN_PASSWORD=... pnpm db:bootstrap
```

1. `db:migrate` — aplica el esquema completo.
2. `db:clean` — siembra los roles del sistema y crea la cuenta de Administrador Maestro.

Sobre una base que ya tiene usuarios, `db:bootstrap` se detiene después de migrar sin borrar nada. Para rehacer una base vacía a propósito: `FORZAR=si pnpm db:bootstrap`.

## Semilla de desarrollo local y QA

```bash
SEED_USER_PASSWORD=tu-clave-local pnpm db:seed
```

Crea usuarios ficticios `.local` para todos los roles (incluidos `admin@pruebas.local`, `pm@pruebas.local`, `especialista@pruebas.local` y `cliente@pruebas.local`). Nunca debe ejecutarse contra producción; cuenta con guarda por host (`confirm-destructive.ts`).
