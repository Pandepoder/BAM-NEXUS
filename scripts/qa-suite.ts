/**
 * Suite Integral de QA — CRM-BAM
 * Prueba flujos end-to-end contra el servidor HTTP activo (por defecto http://localhost:3000).
 *
 * Requisitos:
 *   1. Servidor web encendido (`pnpm web:dev` o contenedor Docker).
 *   2. Base de datos migrada (`pnpm db:migrate`) y sembrada en local con `SEED_USER_PASSWORD=... pnpm db:seed`.
 *   3. Exportar la misma `SEED_USER_PASSWORD` (y opcionalmente `APP_BASE_URL`) y ejecutar `pnpm qa`.
 */

import { seedUserPassword } from "./seed-credentials.js";

const BASE_URL = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

type TestResult = {
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
};

type JsonRecord = Record<string, unknown>;

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, passed: true, durationMs: Date.now() - start });
    console.log(`  ✓ ${name} (${Date.now() - start}ms)`);
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, durationMs: Date.now() - start, error: errorMsg });
    console.error(`  ✗ ${name}: ${errorMsg}`);
  }
}

async function loginAs(email: string, password: string): Promise<{ cookie: string; data: JsonRecord }> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Login falló para ${email} con estado ${res.status}: ${errText}`);
  }
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) throw new Error(`Sin cabecera set-cookie para ${email}`);
  const cookie = setCookie.split(";")[0] ?? "";
  const data = (await res.json()) as JsonRecord;
  return { cookie, data };
}

async function runQA() {
  console.log("\n==========================================");
  console.log(`🚀 EJECUTANDO SUITE INTEGRAL DE QA — CRM-BAM (${BASE_URL})`);
  console.log("==========================================\n");

  const password = seedUserPassword();
  let adminCookie = "";
  let sampleUserId = "";
  let hasSeededClient = false;

  // 1. Salud y conectividad BD
  await test("1.1 Healthcheck API (/api/health) responde 200 y BD conectada", async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = (await res.json()) as JsonRecord;
    if (data.status !== "ok") throw new Error(`Health status inesperado: ${JSON.stringify(data)}`);
  });

  // 2. Autenticación, cierre de registro público y redirecciones por rol
  await test("2.1 Login con credenciales inválidas es rechazado (401)", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "inexistente@pruebas.local", password: "wrong-password" })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
    const data = (await res.json()) as JsonRecord;
    if (data.code !== "invalid_credentials") {
      throw new Error(`Código inesperado: ${JSON.stringify(data)}`);
    }
  });

  await test("2.2 Registro público sin token de invitación es bloqueado (403 invite_only)", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "Intruso QA",
        email: `intruso-${Date.now()}@pruebas.local`,
        password: "Password123!"
      })
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
    const data = (await res.json()) as JsonRecord;
    if (data.code !== "invite_only") {
      throw new Error(`Código inesperado en registro público: ${JSON.stringify(data)}`);
    }
  });

  await test("2.3 Login como Admin (admin@pruebas.local) redirige a /resumen", async () => {
    const { cookie, data } = await loginAs("admin@pruebas.local", password);
    adminCookie = cookie;
    if (data.ok !== true || data.redirectTo !== "/resumen") {
      throw new Error(`Respuesta de login inesperada: ${JSON.stringify(data)}`);
    }
  });

  // 3. Directorio de usuarios y Resumen operativo
  await test("3.1 Listado de usuarios (/api/crm/users) y métricas (/api/resumen)", async () => {
    const resUsers = await fetch(`${BASE_URL}/api/crm/users`, {
      headers: { Cookie: adminCookie }
    });
    if (!resUsers.ok) throw new Error(`/api/crm/users status ${resUsers.status}`);
    const users = (await resUsers.json()) as Array<{ id?: string; userId?: string; email?: string }>;
    if (!Array.isArray(users) || users.length === 0) throw new Error("Sin usuarios devueltos");

    const specialist = users.find((u) => u.email === "especialista@pruebas.local") ?? users[0];
    sampleUserId = specialist?.id ?? specialist?.userId ?? "";
    hasSeededClient = users.some((u) => u.email === "cliente@pruebas.local");
    if (!sampleUserId) throw new Error("No se pudo obtener un ID de usuario de prueba");

    const resSummary = await fetch(`${BASE_URL}/api/resumen`, {
      headers: { Cookie: adminCookie }
    });
    if (!resSummary.ok) throw new Error(`/api/resumen status ${resSummary.status}`);
    const summary = (await resSummary.json()) as JsonRecord;
    if (typeof summary.totalContacts !== "number" || typeof summary.totalActivities !== "number") {
      throw new Error(`Estructura inválida en /api/resumen: ${JSON.stringify(summary)}`);
    }
  });

  // 4. Flujo de tickets BAM, comentarios público/interno y aislamiento multi-cliente
  let adminTicketId = "";
  await test("4.1 Creación de ticket BAM (programacion / alta) con folio BAM-XXXX", async () => {
    const res = await fetch(`${BASE_URL}/api/incidencias`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        title: "QA BAM Landing corporativa",
        description: "Prueba automatizada de alta de ticket en departamento Programación.",
        category: "programacion",
        priority: "alta",
        latitude: 0,
        longitude: 0
      })
    });
    if (res.status !== 201) {
      throw new Error(`Status ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as JsonRecord;
    if (typeof data.id !== "string" || data.title !== "QA BAM Landing corporativa") {
      throw new Error(`Datos de ticket inesperados: ${JSON.stringify(data)}`);
    }
    if (typeof data.ticketCode === "string" && !/^BAM-\d{4,}$/.test(data.ticketCode)) {
      throw new Error(`Formato de folio inesperado: ${data.ticketCode}`);
    }
    adminTicketId = data.id;
  });

  await test("4.2 Detalle, comentarios (interno + público) y transición de estado", async () => {
    const detailRes = await fetch(`${BASE_URL}/api/incidencias/${adminTicketId}`, {
      headers: { Cookie: adminCookie }
    });
    if (!detailRes.ok) throw new Error(`GET detalle status ${detailRes.status}`);

    const internalComment = await fetch(`${BASE_URL}/api/incidencias/${adminTicketId}/comentarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ note: "Nota interna QA BAM", visibility: "internal" })
    });
    if (internalComment.status !== 201) {
      throw new Error(`POST nota interna status ${internalComment.status}: ${await internalComment.text()}`);
    }

    const publicComment = await fetch(`${BASE_URL}/api/incidencias/${adminTicketId}/comentarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ note: "Actualización pública QA BAM", visibility: "public" })
    });
    if (publicComment.status !== 201) {
      throw new Error(`POST comentario público status ${publicComment.status}: ${await publicComment.text()}`);
    }

    const patchRes = await fetch(`${BASE_URL}/api/incidencias/${adminTicketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "in_progress" })
    });
    if (!patchRes.ok) throw new Error(`PATCH status ${patchRes.status}: ${await patchRes.text()}`);
    const patched = (await patchRes.json()) as JsonRecord;
    if (patched.status !== "in_progress") throw new Error(`Estado no cambió: ${JSON.stringify(patched)}`);
  });

  await test("4.3 Aislamiento estricto por cliente y flujo de revisión/aprobación", async () => {
    if (!hasSeededClient) {
      console.log("    (Omitido: cliente@pruebas.local no está sembrado; ejecuta pnpm db:seed para probarlo)");
      return;
    }

    const { cookie: clientCookie, data: loginData } = await loginAs("cliente@pruebas.local", password);
    if (loginData.redirectTo !== "/mis-tickets") {
      throw new Error(`Cliente debía ir a /mis-tickets, fue a ${JSON.stringify(loginData.redirectTo)}`);
    }

    // Aislamiento: el cliente NO debe ver el ticket interno de Admin (debe recibir 404).
    const forbiddenDetail = await fetch(`${BASE_URL}/api/incidencias/${adminTicketId}`, {
      headers: { Cookie: clientCookie }
    });
    if (forbiddenDetail.status !== 404) {
      throw new Error(`Brecha de aislamiento: cliente obtuvo ${forbiddenDetail.status} en ticket ajeno`);
    }

    // Cliente crea su propio pedido en Diseño
    const createClientTicket = await fetch(`${BASE_URL}/api/incidencias`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: clientCookie },
      body: JSON.stringify({
        title: "QA Pedido Cliente — Identidad visual",
        description: "Solicitud de logotipo y paleta para campaña Q1.",
        category: "diseno",
        priority: "media"
      })
    });
    if (createClientTicket.status !== 201) {
      throw new Error(`POST pedido cliente falló (${createClientTicket.status}): ${await createClientTicket.text()}`);
    }
    const clientTicket = (await createClientTicket.json()) as JsonRecord;
    const clientTicketId = typeof clientTicket.id === "string" ? clientTicket.id : "";
    if (!clientTicketId) throw new Error("El pedido de cliente no devolvió id");

    // Admin agrega nota interna (secreta) + comentario público y pasa el ticket a `en_revision`
    await fetch(`${BASE_URL}/api/incidencias/${clientTicketId}/comentarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ note: "SECRETO_INTERNO_BAM_NO_FILTRAR", visibility: "internal" })
    });
    await fetch(`${BASE_URL}/api/incidencias/${clientTicketId}/comentarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ note: "Entregable listo para tu aprobación.", visibility: "public" })
    });
    const toReview = await fetch(`${BASE_URL}/api/incidencias/${clientTicketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "en_revision" })
    });
    if (!toReview.ok) throw new Error(`Admin no pudo pasar a en_revision (${toReview.status})`);

    // Cliente lee comentarios y NO debe ver la nota interna
    const clientCommentsRes = await fetch(`${BASE_URL}/api/incidencias/${clientTicketId}/comentarios`, {
      headers: { Cookie: clientCookie }
    });
    if (!clientCommentsRes.ok) throw new Error(`GET comentarios cliente falló (${clientCommentsRes.status})`);
    const commentsPayload = (await clientCommentsRes.json()) as {
      comentarios?: Array<{ note?: string; visibility?: string }>;
    };
    const comments = commentsPayload.comentarios ?? [];
    if (comments.some((c) => c.visibility === "internal" || c.note?.includes("SECRETO_INTERNO_BAM"))) {
      throw new Error("Brecha de privacidad: el cliente recibió una nota interna BAM");
    }
    if (!comments.some((c) => c.note?.includes("Entregable listo"))) {
      throw new Error("El cliente no vio el comentario público del entregable");
    }

    // Cliente aprueba el entregable (`en_revision` -> `resolved`)
    const approveRes = await fetch(`${BASE_URL}/api/incidencias/${clientTicketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: clientCookie },
      body: JSON.stringify({ status: "resolved" })
    });
    if (!approveRes.ok) {
      throw new Error(`Aprobación de cliente falló (${approveRes.status}): ${await approveRes.text()}`);
    }
  });

  // 5. Equipos internos BAM y exportación CSV
  await test("5.1 Gestión de equipos (/api/admin/teams) y exportación CSV (/api/crm/contacts/export)", async () => {
    const createTeamRes = await fetch(`${BASE_URL}/api/admin/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        name: `QA Departamento Programación ${Date.now().toString().slice(-4)}`,
        leaderId: sampleUserId
      })
    });
    if (!createTeamRes.ok) throw new Error(`POST /api/admin/teams status ${createTeamRes.status}: ${await createTeamRes.text()}`);
    const teamData = (await createTeamRes.json()) as { success?: boolean; id?: string };
    if (!teamData.success || !teamData.id) throw new Error("Falló la creación de equipo");
    const teamId = teamData.id;

    const addMemberRes = await fetch(`${BASE_URL}/api/admin/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ userId: sampleUserId })
    });
    if (!addMemberRes.ok) throw new Error(`POST member status ${addMemberRes.status}: ${await addMemberRes.text()}`);

    const dupMemberRes = await fetch(`${BASE_URL}/api/admin/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ userId: sampleUserId })
    });
    if (dupMemberRes.status !== 400) throw new Error(`Esperaba 400 en miembro duplicado, obtuvo ${dupMemberRes.status}`);

    const delMemberRes = await fetch(`${BASE_URL}/api/admin/teams/${teamId}/members?userId=${sampleUserId}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie }
    });
    if (!delMemberRes.ok) throw new Error(`DELETE member status ${delMemberRes.status}: ${await delMemberRes.text()}`);

    const csvRes = await fetch(`${BASE_URL}/api/crm/contacts/export`, {
      method: "POST",
      headers: { Cookie: adminCookie }
    });
    if (!csvRes.ok) throw new Error(`Exportación CSV status ${csvRes.status}`);
    const contentType = csvRes.headers.get("content-type") ?? "";
    if (!contentType.includes("text/csv")) throw new Error(`Content-Type inesperado: ${contentType}`);
  });

  console.log("\n==========================================");
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;
  console.log(`📊 RESULTADOS QA: ${passed}/${total} PRUEBAS PASADAS (${failed === 0 ? "100% EXITOSO" : `${failed} FALLIDAS`})`);
  console.log("==========================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runQA().catch((err: unknown) => {
  console.error("QA Runner uncaught error:", err);
  process.exit(1);
});
