import "dotenv/config";

import crypto from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { schema } from "@tonala/shared/database";

import { crearBaseDesechable } from "./base-desechable";

/**
 * Cuentas con un rol del sistema anterior (Fase 1 del plan de limpieza, diciembre de 2026).
 *
 * Una base que ya existía conserva las filas de `direction`, `territorial_coordinator`, `capturist` y
 * `visit_responsible`, y puede tener cuentas activas con ellas. Al quitar esos roles de las pantallas, su
 * inicio (/perfil) ya no las dejaba entrar y las regresaba a sí mismo sin fin. Ahora:
 *
 * - no se abre sesión con ese rol, y se dice qué hacer;
 * - una sesión abierta antes deja de valer: las API responden 401 y las pantallas mandan a salir;
 * - /api/auth/salir la cierra y dice el motivo.
 */

const sesion: { datos: Record<string, unknown> } = { datos: {} };
const guardadas: unknown[] = [];
let cerradas = 0;
vi.mock("@/lib/session-server", () => ({
  getServerSession: async () => sesion.datos,
  saveServerSession: async (datos: unknown) => {
    guardadas.push(datos);
  },
  destroyServerSession: async () => {
    cerradas += 1;
  }
}));

const { actorFromSession } = await import("@/lib/api-helpers");
const login = await import("../app/api/auth/login/route");
const salir = await import("../app/api/auth/salir/route");

const id = () => crypto.randomUUID();
const cuentas = { legado: id(), especialista: id() };
const correo = { legado: `zz-legado-${Date.now()}@prueba.local`, especialista: `zz-especialista-${Date.now()}@prueba.local` };
// Contraseña de prueba generada aquí: no es la de ninguna cuenta real.
const CLAVE = `zz-${id()}`;
let base: Awaited<ReturnType<typeof crearBaseDesechable>>;

const conSesionDe = (cuenta: keyof typeof cuentas) => {
  sesion.datos = { isLoggedIn: true, userId: cuentas[cuenta], sessionVersion: 1 };
};
const entrar = (email: string) =>
  login.POST(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200) + 1}` },
      body: JSON.stringify({ email, password: CLAVE })
    })
  );
/** `redirect()` de Next lanza; el destino viaja en `digest`. */
async function destinoDeSalir(): Promise<string> {
  try {
    await salir.GET();
  } catch (e) {
    return String((e as { digest?: string }).digest ?? e);
  }
  return "sin redirección";
}

beforeAll(async () => {
  base = await crearBaseDesechable("rol_retirado");
  const { getDatabaseClient } = await import("@/lib/db-client");
  const { hashPassword } = await import("@/lib/auth");
  const db = getDatabaseClient();
  // Una base de antes de la Fase 1 conserva la fila del rol viejo; una nueva ya no la trae.
  const [viejo] = await db.insert(schema.roles).values({ key: "capturist", name: "Capturista" }).returning({ id: schema.roles.id });
  const roles = Object.fromEntries((await db.select({ id: schema.roles.id, key: schema.roles.key }).from(schema.roles)).map((r) => [r.key, r.id]));
  const passwordHash = await hashPassword(CLAVE);
  await db.insert(schema.userProfiles).values([
    { id: cuentas.legado, email: correo.legado, displayName: "zz legado", roleId: viejo!.id, status: "active", passwordHash },
    { id: cuentas.especialista, email: correo.especialista, displayName: "zz especialista", roleId: roles.especialista!, status: "active", passwordHash }
  ]);
}, 120_000);

afterAll(async () => {
  await base?.borrar();
});

beforeEach(() => {
  guardadas.length = 0;
  cerradas = 0;
});

describe("entrar con un rol que ya no existe", () => {
  it("no abre sesión y dice qué hacer", async () => {
    const r = await entrar(correo.legado);
    expect(r.status).toBe(403);
    const cuerpo = await r.json();
    expect(cuerpo.code).toBe("rol_retirado");
    expect(cuerpo.message).toMatch(/administración/);
    expect(guardadas).toHaveLength(0);
  });

  it("con un rol de BAM sí entra, a su inicio", async () => {
    const r = await entrar(correo.especialista);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, redirectTo: "/admin-incidencias" });
    expect(guardadas).toHaveLength(1);
  });
});

describe("una sesión abierta antes de la Fase 1", () => {
  it("deja de valer: no hay actor, así que las API responden 401 y las pantallas mandan a salir", async () => {
    conSesionDe("legado");
    expect(await actorFromSession()).toBeNull();
    conSesionDe("especialista");
    expect(await actorFromSession()).toMatchObject({ actorId: cuentas.especialista, roles: ["especialista"] });
  });

  it("/api/auth/salir la cierra y dice el motivo, sin regresar a una pantalla que no abre", async () => {
    conSesionDe("legado");
    expect(await destinoDeSalir()).toContain("/login?motivo=rol-retirado");
    expect(cerradas).toBe(1);
  });

  it("a una cuenta de BAM activa no la desconecta: la regresa a su inicio", async () => {
    conSesionDe("especialista");
    expect(await destinoDeSalir()).toContain("/admin-incidencias");
    expect(cerradas).toBe(0);
  });
});
