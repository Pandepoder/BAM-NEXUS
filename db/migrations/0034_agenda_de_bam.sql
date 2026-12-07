-- BAM NEXUS, Fase 2 del plan de limpieza (2026-12-06): la Agenda ofrece tipos de actividad de BAM.
--
-- Aditiva e idempotente, como la 0033: solo inserta y archiva opciones del catálogo; ninguna columna
-- cambia. Archivar no borra: las actividades que ya usan un tipo viejo lo siguen mostrando, y el tipo
-- queda en «Administrar opciones» como archivado.
--
-- Para deshacerla: quitar `archived_at` a las opciones de los pasos 2 y 3 (y archivar las del paso 1).

-- 1. Los tipos de BAM. Son del sistema y de toda la organización: sin quien los cree, el disparador de
--    la 0022 los deja en General y los ve cualquier sede. Su departamento (`incident_category`) es uno
--    de los 5 de BAM u «otro». Si ya hay una opción activa con el mismo nombre, se respeta esa.
INSERT INTO "activity_catalog_options"
  ("kind", "key", "name", "normalized_name", "sort_order", "incident_category", "is_system")
VALUES
  ('type', 'reunion_cliente',  'Reunión con cliente',         'reunion con cliente',         10, 'otro',       true),
  ('type', 'entrega',          'Entrega',                     'entrega',                     20, 'otro',       true),
  ('type', 'revision_interna', 'Revisión interna',            'revision interna',            30, 'otro',       true),
  ('type', 'grabacion',        'Grabación o sesión de fotos', 'grabacion o sesion de fotos', 40, 'multimedia', true),
  ('type', 'soporte_en_sitio', 'Soporte en sitio',            'soporte en sitio',            50, 'soporte_it', true),
  ('type', 'llamada',          'Llamada',                     'llamada',                     60, 'otro',       true)
ON CONFLICT DO NOTHING;

-- 2. Los 8 tipos del sistema anterior (0017) dejan de ofrecerse. «Visita domiciliaria» era el único que
--    agendaba una visita al ciudadano (`creates_visit`): archivado, ya no crea visitas nuevas.
UPDATE "activity_catalog_options"
SET "archived_at" = now(), "updated_at" = now()
WHERE "kind" = 'type' AND "is_system" AND "archived_at" IS NULL
  AND "key" IN ('platica', 'visita', 'evento', 'brigada', 'estructura', 'perifoneo', 'incidencia', 'apoyos');

-- 3. Los perfiles de prospecto (0018) ya no los usa ninguna pantalla: se archivan todos, también los que
--    alguien creó después. La tabla de prospectos se queda quieta (Fase 0 del plan).
UPDATE "activity_catalog_options"
SET "archived_at" = now(), "updated_at" = now()
WHERE "kind" = 'profile' AND "archived_at" IS NULL;
