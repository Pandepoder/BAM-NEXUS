import "dotenv/config";
import pg from "pg";
import argon2 from "argon2";
import { loadAppEnv } from "../../packages/config/index.js";
import { roleSeeds } from "./seed-data.js";
import { confirmDestructiveOperation } from "./confirm-destructive.js";
import { resolveMasterAdminCredentials } from "./master-admin-credentials.js";

/**
 * Clean Production Database Seeder
 * Leaves the database completely pristine for a real election/campaign deployment:
 * - Cleans test incidents, test contacts, test visits, test outbox, and mock accounts.
 * - Seeds all official system roles.
 * - Creates 1 single Master Admin account configured via ADMIN_EMAIL / ADMIN_PASSWORD.
 */
async function cleanProductionDatabase() {
  console.log("🧹 Iniciando limpieza y preparación para PRODUCCIÓN...");
  const env = loadAppEnv();

  // Antes de tocar la base: si las credenciales del administrador no son validas, no
  // tiene sentido truncar nada. El ROLLBACK las revertiria, pero fallar aqui es mas claro.
  const adminMaestro = resolveMasterAdminCredentials();

  await confirmDestructiveOperation({
    databaseUrl: env.private.DATABASE_URL,
    actionLabel:
      "TRUNCAR contactos, visitas, incidencias, equipos, inbox e inventario, y borrar TODOS los perfiles de usuario"
  });

  const pool = new pg.Pool({ connectionString: env.private.DATABASE_URL });

  try {
    await pool.query("BEGIN");

    console.log("1. Vaciando datos transaccionales de prueba...");
    await pool.query(`
      TRUNCATE TABLE 
        visit_results,
        visits,
        contact_assignments,
        contact_territory,
        contacts,
        event_reports,
        electoral_representatives,
        team_members,
        teams,
        inbox_messages,
        inbox_conversations,
        inventory_transactions,
        inventory_items,
        warehouses,
        transactional_outbox,
        processed_event_log,
        walking_skeleton_projection_v1,
        -- Estas dos cuelgan de user_profiles, no de las tablas de arriba, así que CASCADE no
        -- las alcanza: sin vaciarlas, el DELETE FROM user_profiles del paso 5 choca con sus
        -- llaves foráneas y el arranque de producción falla entero.
        audit_logs,
        user_promotions_history
      CASCADE;
    `);

    console.log("2. Sembrando roles de seguridad del sistema...");
    for (const role of roleSeeds) {
      await pool.query(
        `
          INSERT INTO roles (key, name)
          VALUES ($1, $2)
          ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name
        `,
        [role.key, role.name]
      );
    }

    // Sin cartografía (Fase 4 del plan de limpieza): ya no se siembran colonias ni secciones electorales.

    console.log("3. Creando cuenta de Administrador Maestro...");
    const { email: adminEmail, password: adminPassword } = adminMaestro;
    const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

    // Delete existing non-admin profiles to ensure clean slate
    await pool.query("DELETE FROM user_profiles;");

    // Es el administrador maestro (etapa 6, migración 0023): gobierna los 125 municipios y es el único
    // que crea administradores. Sin la marca, la base lo rechazaría: un administrador activo necesita
    // municipio, y el maestro está en General.
    await pool.query(
      `
        INSERT INTO user_profiles (email, display_name, role_id, password_hash, is_master_admin)
        SELECT $1, $2, roles.id, $3, true
        FROM roles
        WHERE roles.key = 'admin'
      `,
      [adminEmail, "Administrador Maestro", passwordHash]
    );

    await pool.query("COMMIT");
    console.log("=================================================");
    console.log("✅ BASE DE DATOS LISTA Y LIMPIA PARA PRODUCCIÓN");
    console.log(`👤 Usuario Admin: ${adminEmail}`);
    console.log(`🔑 Contraseña: (configurada en variables de entorno)`);
    console.log("=================================================");
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("❌ Error al limpiar base de datos:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

cleanProductionDatabase().catch((err) => {
  console.error(`❌ ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
