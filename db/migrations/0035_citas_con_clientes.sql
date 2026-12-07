-- BAM NEXUS (2026-12-06): citas con clientes. El cliente pide una reunión (videollamada, presencial o
-- llamada) con una fecha preferida; BAM la confirma con fecha, responsable y enlace o lugar, o la rechaza.
--
-- Aditiva e idempotente: una tabla nueva, sin tocar ninguna otra. Las citas no viven en `event_reports`
-- (tickets y Agenda): así el cliente no toca la Agenda interna y la Agenda no carga reglas de clientes.
--
-- Para deshacerla: DROP TABLE "client_appointments" (no la usa ninguna otra tabla).

CREATE TABLE IF NOT EXISTS "client_appointments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "client_user_id" uuid NOT NULL REFERENCES "user_profiles"("id"),
  -- El pedido del que se quiere hablar (opcional). Si el ticket se borra, la cita se queda sin él.
  "ticket_id" uuid REFERENCES "event_reports"("id") ON DELETE SET NULL,
  "modality" text NOT NULL,
  "reason" text NOT NULL,
  "requested_start" timestamp with time zone NOT NULL,
  "alternative_start" timestamp with time zone,
  "duration_minutes" integer NOT NULL DEFAULT 30,
  "status" text NOT NULL DEFAULT 'solicitada',
  -- Lo que decide BAM al confirmar.
  "scheduled_start" timestamp with time zone,
  "meeting_place" text,
  "attended_by_user_id" uuid REFERENCES "user_profiles"("id"),
  "bam_note" text,
  "decided_by_user_id" uuid REFERENCES "user_profiles"("id"),
  "cancel_reason" text,
  "cancelled_by_user_id" uuid REFERENCES "user_profiles"("id"),
  "client_request_id" uuid,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "client_appointments_modality_check" CHECK ("modality" IN ('videollamada', 'presencial', 'llamada')),
  CONSTRAINT "client_appointments_status_check" CHECK ("status" IN ('solicitada', 'confirmada', 'cancelada', 'rechazada')),
  CONSTRAINT "client_appointments_duration_check" CHECK ("duration_minutes" IN (30, 60, 90)),
  -- Una cita confirmada siempre dice cuándo y quién la atiende.
  CONSTRAINT "client_appointments_confirmada_check" CHECK (
    "status" <> 'confirmada' OR ("scheduled_start" IS NOT NULL AND "attended_by_user_id" IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS "client_appointments_client_idx" ON "client_appointments" ("client_user_id");
CREATE INDEX IF NOT EXISTS "client_appointments_status_idx" ON "client_appointments" ("status");
CREATE INDEX IF NOT EXISTS "client_appointments_attended_by_idx"
  ON "client_appointments" ("attended_by_user_id") WHERE "attended_by_user_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "client_appointments_ticket_idx"
  ON "client_appointments" ("ticket_id") WHERE "ticket_id" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "client_appointments_client_request_idx"
  ON "client_appointments" ("client_request_id") WHERE "client_request_id" IS NOT NULL;
