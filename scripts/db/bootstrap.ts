import "dotenv/config";

import { spawnSync } from "node:child_process";

import pg from "pg";

import { loadAppEnv } from "../../packages/config/index.js";

/**
 * Arranque de una base de datos CRM-BAM, de principio a fin.
 *
 * Pasos en orden:
 *   1. Migraciones              -> aplica el esquema completo (incluida la migración aditiva 0031 de CRM-BAM).
 *   2. Catálogos y cuenta madre -> siembra roles y crea la cuenta de Administrador Maestro (solo en bases vacías).
 *
 * Uso:  pnpm db:bootstrap
 *
 * Sobre una base que ya tiene usuarios se detiene después del paso 1 para NO tocar ningún dato
 * existente: así el mismo comando sirve para actualizar una base en uso (solo migra) y para
 * levantar una nueva. Para rehacer una base vacía a propósito: `FORZAR=si pnpm db:bootstrap`.
 */

const PASOS = {
  migraciones: "scripts/db/migrate.ts",
  catalogos: "scripts/db/clean-production.ts"
} as const;

function correr(titulo: string, archivo: string): void {
  console.log(`\n=== ${titulo} ===`);
  // Se reenvía `--yes` a cada paso: la confirmación real la sigue exigiendo cada script,
  // que compara CONFIRM_DB con el nombre de la base cuando el host no es local.
  const r = spawnSync("npx", ["tsx", archivo, "--yes"], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env
  });
  if (r.status !== 0) {
    throw new Error(`El paso "${titulo}" falló (código ${r.status}). El arranque se detiene aquí.`);
  }
}

async function estado(databaseUrl: string) {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  try {
    const { rows } = await pool.query<{ usuarios: number; roles: number }>(`
      SELECT
        (SELECT count(*)::int FROM user_profiles) AS usuarios,
        (SELECT count(*)::int FROM roles)         AS roles
    `);
    return rows[0]!;
  } finally {
    await pool.end();
  }
}

async function main() {
  const env = loadAppEnv();
  const url = env.private.DATABASE_URL;

  correr("1/2 Migraciones", PASOS.migraciones);

  const antes = await estado(url);
  console.log(`\nEstado tras migrar: ${antes.usuarios} usuarios, ${antes.roles} roles.`);

  if (antes.usuarios > 0 && process.env.FORZAR !== "si") {
    console.log(
      "\nLa base ya tiene usuarios: no se tocan los catálogos ni las cuentas existentes.\n" +
        "El esquema quedó al día, que es lo que necesita un despliegue sobre una base en uso.\n" +
        "Para rehacerla desde cero a propósito: FORZAR=si pnpm db:bootstrap"
    );
    return;
  }

  correr("2/2 Catálogos base y cuenta de administración", PASOS.catalogos);

  const despues = await estado(url);
  console.log(`\nListo. ${despues.usuarios} usuario(s) y ${despues.roles} roles.`);
  if (despues.roles === 0) {
    throw new Error("El arranque terminó sin roles: revisa la salida de los pasos anteriores.");
  }
}

main().catch((error: unknown) => {
  console.error("\nArranque interrumpido:", error instanceof Error ? error.message : error);
  process.exit(1);
});
