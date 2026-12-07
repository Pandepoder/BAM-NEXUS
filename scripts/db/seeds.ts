import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import pg from "pg";

import { confirmDestructiveOperation } from "./confirm-destructive.js";
import { userSeeds, roleSeeds } from "./seed-data.js";

export type SeedResult = {
  readonly roles: number;
  readonly users: number;
  /** Contrasena con la que quedaron los usuarios sembrados, para poder entrar en local. */
  readonly userPassword: string;
};

type CountRow = {
  readonly count: string;
};

async function countTable(pool: pg.Pool, table: string): Promise<number> {
  const result = await pool.query<CountRow>(`SELECT COUNT(*)::text AS count FROM ${table}`);
  return Number(result.rows[0]?.count ?? 0);
}

/**
 * Contrasena de los usuarios que crea la semilla.
 *
 * Aleatoria por omision, distinta en cada ejecucion, y devuelta en el resultado para que
 * quien siembre en local pueda entrar. No hay valor compartido en el repositorio ni en la
 * configuracion: antes existia DEMO_PASSWORD, presente en .env, CI, Dockerfile,
 * docker-compose y el despliegue, y eso era exactamente lo que habia que blindar, rotar y
 * vigilar. Un secreto que no existe no se filtra.
 *
 * SEED_USER_PASSWORD permite fijarla cuando hace falta repetibilidad, por ejemplo para
 * los scripts sueltos de scripts/ que entran por HTTP.
 */
function resolveSeedPassword(): string {
  const fijada = process.env.SEED_USER_PASSWORD?.trim();
  if (fijada) return fijada;
  return randomBytes(18).toString("base64url");
}

export async function seedDatabase(connectionString: string): Promise<SeedResult> {
  const userPassword = resolveSeedPassword();

  // El upsert de mas abajo reescribe password_hash, asi que sembrar sobre una base que ya
  // tenga usuarios con esos correos les cambia la contrasena. confirmDestructiveOperation
  // decide segun el host de DATABASE_URL, no segun una etiqueta de entorno: localhost pasa
  // sin ruido y cualquier host remoto exige confirmar el nombre exacto de la base. Es el
  // mismo control que ya usaban db:clean y db:reset.
  await confirmDestructiveOperation({
    databaseUrl: connectionString,
    actionLabel:
      "SEMBRAR usuarios de prueba, reescribiendo la contrasena de cualquier usuario que ya " +
      "exista con esos correos"
  });

  const pool = new pg.Pool({ connectionString });

  try {
    await pool.query("BEGIN");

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

    // Sin cartografía (Fase 4 del plan de limpieza): ni colonias ni secciones electorales.

    // Hashear la contraseña una sola vez antes de la transacción.
    // argon2id es intencionalmente lento: hacerlo dentro del transaction
    // mantendría el lock de BD durante ~200ms por usuario.
    const passwordHash = await argon2.hash(userPassword, { type: argon2.argon2id });

    // La de pruebas es el administrador maestro si todavía no hay uno —así una base recién sembrada, la de
    // CI o una desechable, tiene quien gobierne su cuenta desde el servidor—; si ya lo hay, es administración
    // a secas. Con una sola sede (Fase 4, migración 0037) ninguna necesita municipio.
    const { rows: [otroMaestro] } = await pool.query<{ email: string }>(
      "SELECT email FROM user_profiles WHERE is_master_admin AND lower(email) <> ALL($1::text[])",
      [userSeeds.filter((u) => u.roleKey === "admin").map((u) => u.email.toLowerCase())]
    );

    for (const user of userSeeds) {
      const esAdministracion = user.roleKey === "admin";
      const maestro = esAdministracion && !otroMaestro;
      const municipio: string | null = null;
      await pool.query(
        `
          INSERT INTO user_profiles (email, display_name, role_id, password_hash, municipality, is_master_admin)
          SELECT $1, $2, roles.id, $4, $5, $6
          FROM roles
          WHERE roles.key = $3
          ON CONFLICT (email) DO UPDATE
          SET display_name    = EXCLUDED.display_name,
              role_id         = EXCLUDED.role_id,
              password_hash   = EXCLUDED.password_hash,
              municipality    = CASE WHEN $7 THEN EXCLUDED.municipality ELSE user_profiles.municipality END,
              is_master_admin = EXCLUDED.is_master_admin,
              updated_at      = now(),
              version         = user_profiles.version + 1
        `,
        [user.email, user.displayName, user.roleKey, passwordHash, municipio, maestro, esAdministracion]
      );
    }

    await pool.query("COMMIT");

    return {
      roles: await countTable(pool, "roles"),
      users: await countTable(pool, "user_profiles"),
      userPassword
    };
  } catch (error) {
    await pool.query("ROLLBACK");
    throw error;
  } finally {
    await pool.end();
  }
}
