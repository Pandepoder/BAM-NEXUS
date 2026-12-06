-- CRM-BAM: empresa o marca en los contactos.
--
-- 100% ADITIVA Y NO DESTRUCTIVA. Re-ejecutable sin efectos secundarios.
--
-- El esquema de Drizzle (`packages/shared/database/schema.ts`, tabla `contacts`) declaraba
-- `company_name` desde la 0031, pero esa migración solo la agregó a `user_profiles` y a
-- `user_invitations`. Toda consulta que pedía las columnas completas de `contacts` fallaba
-- («column "company_name" does not exist»): la exportación de contactos respondía 500 y las
-- pruebas de integración que leen contactos completos se caían.

ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "company_name" text;
