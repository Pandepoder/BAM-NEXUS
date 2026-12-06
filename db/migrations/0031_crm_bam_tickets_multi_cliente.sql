-- CRM-BAM: Sistema de tickets multi-cliente e invitaciones administradas (Oleada 4).
--
-- 100% ADITIVA Y NO DESTRUCTIVA: conserva intactos todos los registros, roles y categorías
-- existentes en la base de datos. Re-ejecutable sin efectos secundarios.
--
-- Cambios:
--   1. Roles BAM: `pm`, `especialista` y `cliente` (conviviendo con los roles heredados).
--   2. `user_profiles.company_name`: marca o empresa opcional del cliente/colaborador.
--   3. `user_invitations`: invitaciones de un solo uso creadas solo por administración
--      (token almacenado únicamente como hash SHA-256).
--   4. `event_reports`: folio legible `ticket_code` (`BAM-0001`), dueño cliente (`client_user_id`),
--      prioridad (`baja`/`media`/`alta`/`urgente`), fecha compromiso (`due_at`), coordenadas
--      opcionales con default 0, categorías de los 5 departamentos BAM y estados `en_revision`
--      y `cambios_solicitados`.
--   5. `activity_history.visibility`: `'public'` vs `'internal'` (DEFAULT `'internal'` para que
--      ninguna nota histórica existente se exponga por accidente a un cliente).
--   6. `uploaded_files`: habilita `'document'` (PDF, ZIP, Office) además de `'image'` y `'video'`.

-- 1. Nuevos roles de negocio BAM (sin alterar ni eliminar los roles existentes)
INSERT INTO "roles" ("key", "name")
VALUES
  ('pm', 'Project Manager'),
  ('especialista', 'Especialista BAM'),
  ('cliente', 'Cliente')
ON CONFLICT ("key") DO NOTHING;

-- 2. Empresa / marca opcional en el perfil de usuario
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "company_name" text;

-- 3. Invitaciones de un solo uso emitidas exclusivamente por administración
CREATE TABLE IF NOT EXISTS "user_invitations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "display_name" text NOT NULL,
  "company_name" text,
  "phone" text,
  "role_id" uuid NOT NULL REFERENCES "roles"("id"),
  "municipality" text,
  "municipality_id" uuid REFERENCES "municipalities"("id"),
  "token_hash" text NOT NULL,
  "invited_by_user_id" uuid NOT NULL REFERENCES "user_profiles"("id"),
  "expires_at" timestamp with time zone NOT NULL,
  "accepted_at" timestamp with time zone,
  "accepted_user_id" uuid REFERENCES "user_profiles"("id"),
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_invitations_token_hash_unique"
  ON "user_invitations" ("token_hash");
CREATE INDEX IF NOT EXISTS "user_invitations_email_lower_idx"
  ON "user_invitations" (lower("email"));
CREATE INDEX IF NOT EXISTS "user_invitations_invited_by_idx"
  ON "user_invitations" ("invited_by_user_id");
CREATE INDEX IF NOT EXISTS "user_invitations_expires_at_idx"
  ON "user_invitations" ("expires_at");

-- 4. Campos de tickets multi-cliente en `event_reports`
CREATE SEQUENCE IF NOT EXISTS "ticket_code_seq" START WITH 1 INCREMENT BY 1;

ALTER TABLE "event_reports" ADD COLUMN IF NOT EXISTS "ticket_code" text;
ALTER TABLE "event_reports" ADD COLUMN IF NOT EXISTS "client_user_id" uuid REFERENCES "user_profiles"("id");
ALTER TABLE "event_reports" ADD COLUMN IF NOT EXISTS "priority" text NOT NULL DEFAULT 'media';
ALTER TABLE "event_reports" ADD COLUMN IF NOT EXISTS "due_at" timestamp with time zone;
ALTER TABLE "event_reports" ALTER COLUMN "latitude" SET DEFAULT 0;
ALTER TABLE "event_reports" ALTER COLUMN "longitude" SET DEFAULT 0;

-- Backfill seguro de folios `BAM-XXXX` únicamente a incidencias/tickets históricos sin folio
WITH pendientes AS (
  SELECT "id"
  FROM "event_reports"
  WHERE "activity_type_id" IS NULL AND "ticket_code" IS NULL
  ORDER BY "created_at" ASC, "id" ASC
)
UPDATE "event_reports" er
SET "ticket_code" = 'BAM-' || lpad(nextval('ticket_code_seq')::text, 4, '0')
FROM pendientes p
WHERE er."id" = p."id";

-- Asignación automática de folio en nuevos tickets (sin tocar actividades de la agenda)
CREATE OR REPLACE FUNCTION assign_bam_ticket_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."activity_type_id" IS NULL AND (NEW."ticket_code" IS NULL OR btrim(NEW."ticket_code") = '') THEN
    NEW."ticket_code" := 'BAM-' || lpad(nextval('ticket_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "event_reports_assign_ticket_code_trg" ON "event_reports";
CREATE TRIGGER "event_reports_assign_ticket_code_trg"
  BEFORE INSERT ON "event_reports"
  FOR EACH ROW
  EXECUTE FUNCTION assign_bam_ticket_code();

CREATE UNIQUE INDEX IF NOT EXISTS "event_reports_ticket_code_unique"
  ON "event_reports" ("ticket_code") WHERE "ticket_code" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "event_reports_client_user_idx"
  ON "event_reports" ("client_user_id") WHERE "client_user_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "event_reports_priority_idx"
  ON "event_reports" ("priority");
CREATE INDEX IF NOT EXISTS "event_reports_due_at_idx"
  ON "event_reports" ("due_at") WHERE "due_at" IS NOT NULL;

-- Extender restricciones de categorías, estados y prioridad (conservando todos los valores heredados)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_reports_category_check') THEN
    ALTER TABLE "event_reports" DROP CONSTRAINT "event_reports_category_check";
  END IF;
  ALTER TABLE "event_reports" ADD CONSTRAINT "event_reports_category_check"
    CHECK ("category" IN (
      'diseno', 'marketing', 'multimedia', 'programacion', 'soporte_it',
      'emergencia', 'incidencia', 'mitin', 'propaganda', 'servicios',
      'sospechoso', 'brigada', 'bache', 'alumbrado', 'fuga_agua',
      'inundacion', 'basura', 'seguridad', 'lona_danada', 'otro'
    )) NOT VALID;

  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_reports_status_check') THEN
    ALTER TABLE "event_reports" DROP CONSTRAINT "event_reports_status_check";
  END IF;
  ALTER TABLE "event_reports" ADD CONSTRAINT "event_reports_status_check"
    CHECK ("status" IN (
      'pendiente', 'active', 'in_progress', 'en_revision', 'cambios_solicitados',
      'resolved', 'archived', 'rechazada', 'cancelada'
    )) NOT VALID;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_reports_priority_check') THEN
    ALTER TABLE "event_reports" ADD CONSTRAINT "event_reports_priority_check"
      CHECK ("priority" IN ('baja', 'media', 'alta', 'urgente')) NOT VALID;
  END IF;
END $$;

-- 5. Visibilidad en hilo de comentarios (`activity_history`): histórico siempre `internal`
ALTER TABLE "activity_history" ADD COLUMN IF NOT EXISTS "visibility" text NOT NULL DEFAULT 'internal';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activity_history_visibility_check') THEN
    ALTER TABLE "activity_history" ADD CONSTRAINT "activity_history_visibility_check"
      CHECK ("visibility" IN ('public', 'internal')) NOT VALID;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "activity_history_report_visibility_idx"
  ON "activity_history" ("event_report_id", "visibility", "created_at");

-- 6. Permitir documentos (PDF, ZIP, Office) en `uploaded_files`
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uploaded_files_media_type_check') THEN
    ALTER TABLE "uploaded_files" DROP CONSTRAINT "uploaded_files_media_type_check";
  END IF;
  ALTER TABLE "uploaded_files" ADD CONSTRAINT "uploaded_files_media_type_check"
    CHECK ("media_type" IN ('image', 'video', 'document')) NOT VALID;
END $$;
