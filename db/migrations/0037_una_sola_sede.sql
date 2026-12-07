-- BAM NEXUS (2026-12-07), Fase 4 del plan de limpieza: una sola sede.
--
-- BAM trabaja desde una oficina: nadie elige sede y toda cuenta de administración lo ve todo (el alcance
-- lo decide `resolveUserNetworkScope`). La regla de la 0023 que exigía municipio a todo administrador
-- activo que no fuera el maestro ya no aplica: se relaja aquí, sin tocar datos.
--
-- Se quedan las reglas del maestro (tiene rol de administración y está en General) y el disparador de la
-- 0023 tal cual; solo cambia el cuerpo de la función. Idempotente: CREATE OR REPLACE.
--
-- Para deshacerla: volver a crear la función con el cuerpo de la 0023.

CREATE OR REPLACE FUNCTION regla_de_administracion() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  es_administracion boolean := EXISTS (SELECT 1 FROM "roles" WHERE "id" = NEW."role_id" AND "key" = 'admin');
BEGIN
  IF NEW."is_master_admin" THEN
    IF NOT es_administracion THEN
      RAISE EXCEPTION 'El administrador maestro tiene que tener el rol de administración.'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'user_profiles_maestro_es_administracion';
    END IF;
    IF NEW."municipality_id" IS DISTINCT FROM municipio_general() THEN
      RAISE EXCEPTION 'El administrador maestro no pertenece a un municipio: gobierna todo el estado.'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'user_profiles_maestro_en_general';
    END IF;
  END IF;
  RETURN NEW;
END
$$;
