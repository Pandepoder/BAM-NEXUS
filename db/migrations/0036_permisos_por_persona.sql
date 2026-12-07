-- BAM NEXUS (2026-12-07), Fase 4 del plan de limpieza: permisos extra por persona.
--
-- Hasta ahora, liderar un equipo daba por sí solo poderes de coordinación (abrir pedidos, registrar
-- actividades, asignar y aceptar los pedidos propios). Por decisión del dueño, esos poderes los da
-- solo administración, persona por persona, en «Usuarios y permisos», y nacen apagados:
--
-- - can_edit_teams: un PM crea y edita equipos (borrarlos sigue siendo de administración).
-- - can_open_orders: un especialista abre pedidos y registra actividades, y los asigna dentro de lo que ve.
-- - can_accept_own_orders: un especialista acepta los pedidos que él mismo abrió, sin esperar a BAM.
--
-- Administración los tiene siempre; el PM abre y acepta pedidos por su rol. Un interruptor solo cuenta
-- con el rol para el que existe: si la persona cambia de rol, se queda guardado y deja de aplicar.
--
-- Aditiva e idempotente. Para deshacerla: ALTER TABLE "user_profiles" DROP COLUMN de las tres.

ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "can_edit_teams" boolean NOT NULL DEFAULT false;
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "can_open_orders" boolean NOT NULL DEFAULT false;
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "can_accept_own_orders" boolean NOT NULL DEFAULT false;
