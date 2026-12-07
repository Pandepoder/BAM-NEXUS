import { createHash, randomBytes, randomUUID } from "node:crypto";

import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";

import type { ActorContext } from "@tonala/shared/auth";
import { schema } from "@tonala/shared/database";
import { esRolDelSistema } from "@tonala/ui";

import { municipioParaUnAdministrador } from "@/lib/alcance-municipal";
import { hashPassword } from "@/lib/auth";
import { getDatabaseClient } from "@/lib/db-client";
import type { UserNetworkScope } from "@/lib/network-hierarchy";
import { generateUniquePersonalSlug } from "@/lib/personal-slug";
import { validarTelefonoOpcional } from "@/lib/telefono-persona";

export const DIAS_VIGENCIA_INVITACION = 7;
const MINIMO_CONTRASENA = 6;
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Genera un token criptográfico aleatorio (256 bits) para el enlace de invitación. */
export function generarTokenInvitacion(): string {
  return randomBytes(32).toString("base64url");
}

/** Hash SHA-256 del token: lo único que se guarda en base de datos. */
export function hashTokenInvitacion(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function esTokenFormatoValido(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{24,128}$/.test(token.trim());
}

export type InvitacionPublica = {
  id: string;
  displayName: string;
  email: string;
  companyName: string | null;
  roleId: string;
  roleKey: string;
  roleName: string;
  expiresAt: string;
};

export type InvitacionPendiente = {
  id: string;
  displayName: string;
  email: string;
  companyName: string | null;
  roleKey: string;
  roleName: string;
  invitedByName: string | null;
  expiresAt: string;
  createdAt: string;
};

export type ResultadoCrearInvitacion =
  | {
      ok: true;
      invitationId: string;
      token: string;
      email: string;
      displayName: string;
      roleName: string;
      expiresAt: string;
    }
  | { ok: false; error: string; status: number };

export async function crearInvitacion(
  actor: ActorContext,
  alcance: UserNetworkScope,
  datos: {
    displayName: string;
    email: string;
    roleId: string;
    companyName?: string | null;
    phone?: string | null;
    municipio?: string | null;
  }
): Promise<ResultadoCrearInvitacion> {
  if (!alcance.isAdmin) {
    return { ok: false, status: 403, error: "Solo administración puede invitar usuarios." };
  }

  const displayName = datos.displayName.trim();
  const email = datos.email.trim().toLowerCase();
  const companyName = datos.companyName?.trim().slice(0, 120) || null;
  if (!displayName || !email || !datos.roleId) {
    return { ok: false, status: 400, error: "Nombre, correo y rol son obligatorios." };
  }
  if (displayName.length > 120) {
    return { ok: false, status: 400, error: "El nombre puede tener hasta 120 caracteres." };
  }
  if (email.length > 160 || !CORREO_VALIDO.test(email)) {
    return { ok: false, status: 400, error: "Revisa el correo: no es válido." };
  }
  const telefono = validarTelefonoOpcional(datos.phone);
  if (!telefono.ok) return { ok: false, status: 400, error: telefono.error };

  const db = getDatabaseClient();
  const [rol] = await db
    .select({ id: schema.roles.id, key: schema.roles.key, name: schema.roles.name })
    .from(schema.roles)
    .where(eq(schema.roles.id, datos.roleId))
    .limit(1);
  if (!rol) return { ok: false, status: 400, error: "Ese rol no existe." };
  if (!esRolDelSistema(rol.key)) {
    return { ok: false, status: 400, error: "Ese rol ya no se usa. Elige Administrador, Project Manager, Especialista o Cliente." };
  }
  if (rol.key === "admin" && !alcance.isMaster) {
    return { ok: false, status: 403, error: "Solo el administrador maestro puede invitar administradores." };
  }
  if (!alcance.isMaster && !alcance.adminMunicipalityId) {
    return { ok: false, status: 403, error: "Tu cuenta de administración aún no tiene sede asignada." };
  }

  let municipio = datos.municipio?.trim().slice(0, 100) || null;
  let municipioId: string | null = alcance.isMaster ? null : alcance.adminMunicipalityId;
  if (!alcance.isMaster) {
    const propio = await municipioParaUnAdministrador(alcance, municipio);
    if (!propio.ok) return { ok: false, status: 403, error: propio.motivo };
    municipio = propio.nombre;
  } else if (rol.key === "admin") {
    // Un administrador que no es el maestro necesita sede (regla de la 0023): sin ella, la cuenta no
    // se podía activar y la invitación quedaba pendiente para siempre.
    if (!municipio) {
      return { ok: false, status: 400, error: "Elige la sede del nuevo administrador." };
    }
    const [sede] = await db
      .select({ id: schema.municipalities.id, name: schema.municipalities.name })
      .from(schema.municipalities)
      .where(and(eq(schema.municipalities.name, municipio), eq(schema.municipalities.kind, "municipio")))
      .limit(1);
    if (!sede) {
      return { ok: false, status: 400, error: "Esa sede no está en el catálogo." };
    }
    municipio = sede.name;
    municipioId = sede.id;
  }

  const [existente] = await db
    .select({ id: schema.userProfiles.id })
    .from(schema.userProfiles)
    .where(sql`lower(${schema.userProfiles.email}) = ${email}`)
    .limit(1);
  if (existente) {
    return { ok: false, status: 409, error: "Ya existe un usuario registrado con ese correo." };
  }

  const token = generarTokenInvitacion();
  const tokenHash = hashTokenInvitacion(token);
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + DIAS_VIGENCIA_INVITACION * 24 * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    // Revocar cualquier invitación previa sin usar para el mismo correo.
    await tx
      .update(schema.userInvitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          sql`lower(${schema.userInvitations.email}) = ${email}`,
          isNull(schema.userInvitations.acceptedAt),
          isNull(schema.userInvitations.revokedAt)
        )
      );

    await tx.insert(schema.userInvitations).values({
      id,
      email,
      displayName,
      companyName,
      phone: telefono.telefono,
      roleId: rol.id,
      municipality: municipio,
      municipalityId: municipioId,
      tokenHash,
      invitedByUserId: actor.actorId,
      expiresAt
    });

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.actorId,
      action: "user.invite",
      entityType: "user_invitation",
      entityId: id,
      correlationId: actor.correlationId,
      beforeData: null,
      afterData: { email, nombre: displayName, rol: rol.key, empresa: companyName }
    });
  });

  return {
    ok: true,
    invitationId: id,
    token,
    email,
    displayName,
    roleName: rol.name,
    expiresAt: expiresAt.toISOString()
  };
}

/** Busca una invitación vigente (no usada, no revocada y no expirada) por su token en claro. */
export async function buscarInvitacionPorToken(token: unknown): Promise<InvitacionPublica | null> {
  if (!esTokenFormatoValido(token)) return null;
  const tokenHash = hashTokenInvitacion(token.trim());
  const db = getDatabaseClient();
  const [fila] = await db
    .select({
      id: schema.userInvitations.id,
      displayName: schema.userInvitations.displayName,
      email: schema.userInvitations.email,
      companyName: schema.userInvitations.companyName,
      roleId: schema.userInvitations.roleId,
      roleKey: schema.roles.key,
      roleName: schema.roles.name,
      expiresAt: schema.userInvitations.expiresAt
    })
    .from(schema.userInvitations)
    .innerJoin(schema.roles, eq(schema.userInvitations.roleId, schema.roles.id))
    .where(
      and(
        eq(schema.userInvitations.tokenHash, tokenHash),
        isNull(schema.userInvitations.acceptedAt),
        isNull(schema.userInvitations.revokedAt),
        gt(schema.userInvitations.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!fila) return null;
  return { ...fila, expiresAt: fila.expiresAt.toISOString() };
}

export type ResultadoAceptarInvitacion =
  | { ok: true; userId: string; email: string; displayName: string; roleKey: string }
  | { ok: false; error: string; status: number; campo?: string };

/** Activa la cuenta del usuario invitado de forma atómica y de un solo uso. */
export async function aceptarInvitacion(datos: {
  token: unknown;
  password: string;
  phone?: string | null;
}): Promise<ResultadoAceptarInvitacion> {
  if (!esTokenFormatoValido(datos.token)) {
    return { ok: false, status: 403, error: "El enlace de invitación no es válido o ya venció." };
  }
  if (typeof datos.password !== "string" || datos.password.length < MINIMO_CONTRASENA) {
    return { ok: false, status: 400, error: "La contraseña debe tener al menos 6 caracteres.", campo: "password" };
  }
  const tel = validarTelefonoOpcional(datos.phone);
  if (!tel.ok) return { ok: false, status: 400, error: tel.error, campo: "phone" };

  const tokenHash = hashTokenInvitacion(datos.token.trim());
  const db = getDatabaseClient();

  const [inv] = await db
    .select({
      id: schema.userInvitations.id,
      email: schema.userInvitations.email,
      displayName: schema.userInvitations.displayName,
      companyName: schema.userInvitations.companyName,
      phone: schema.userInvitations.phone,
      roleId: schema.userInvitations.roleId,
      roleKey: schema.roles.key,
      municipality: schema.userInvitations.municipality,
      municipalityId: schema.userInvitations.municipalityId,
      invitedByUserId: schema.userInvitations.invitedByUserId
    })
    .from(schema.userInvitations)
    .innerJoin(schema.roles, eq(schema.userInvitations.roleId, schema.roles.id))
    .where(
      and(
        eq(schema.userInvitations.tokenHash, tokenHash),
        isNull(schema.userInvitations.acceptedAt),
        isNull(schema.userInvitations.revokedAt),
        gt(schema.userInvitations.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!inv) {
    return { ok: false, status: 403, error: "Esta invitación ya fue usada, revocada o expiró. Pide una nueva a tu administrador." };
  }

  const emailNormalizado = inv.email.trim().toLowerCase();
  const [yaExiste] = await db
    .select({ id: schema.userProfiles.id })
    .from(schema.userProfiles)
    .where(sql`lower(${schema.userProfiles.email}) = ${emailNormalizado}`)
    .limit(1);
  if (yaExiste) {
    return { ok: false, status: 409, error: "Ya existe una cuenta registrada con este correo. Inicia sesión directamente." };
  }

  const passwordHash = await hashPassword(datos.password);
  const personalSlug = await generateUniquePersonalSlug(inv.displayName);
  const userId = randomUUID();
  const telefonoFinal = tel.telefono ?? inv.phone ?? null;

  const resultado = await db.transaction(async (tx) => {
    // Reclamamos atómicamente la invitación para evitar dobles altas concurrentes.
    const [reclamada] = await tx
      .update(schema.userInvitations)
      .set({ acceptedAt: new Date() })
      .where(
        and(
          eq(schema.userInvitations.id, inv.id),
          isNull(schema.userInvitations.acceptedAt),
          isNull(schema.userInvitations.revokedAt),
          gt(schema.userInvitations.expiresAt, new Date())
        )
      )
      .returning({ id: schema.userInvitations.id });

    if (!reclamada) return null;

    await tx.insert(schema.userProfiles).values({
      id: userId,
      email: emailNormalizado,
      displayName: inv.displayName,
      companyName: inv.companyName,
      phone: telefonoFinal,
      passwordHash,
      roleId: inv.roleId,
      accessType: inv.roleKey === "admin" || inv.roleKey === "pm" ? "coordinacion" : "conexion",
      invitedByUserId: inv.invitedByUserId,
      personalSlug,
      municipality: inv.municipality,
      ...(inv.municipalityId ? { municipalityId: inv.municipalityId } : {}),
      status: "active",
      version: 1
    });

    await tx
      .update(schema.userInvitations)
      .set({ acceptedUserId: userId })
      .where(eq(schema.userInvitations.id, inv.id));

    await tx.insert(schema.auditLogs).values({
      actorUserId: userId,
      action: "user.invite_accept",
      entityType: "user_profile",
      entityId: userId,
      correlationId: randomUUID(),
      beforeData: null,
      afterData: { email: emailNormalizado, rol: inv.roleKey, invitationId: inv.id }
    });

    return { userId, email: emailNormalizado, displayName: inv.displayName, roleKey: inv.roleKey };
  });

  if (!resultado) {
    return { ok: false, status: 409, error: "Esta invitación ya fue utilizada." };
  }

  return { ok: true, ...resultado };
}

/** Lista las invitaciones vigentes pendientes de aceptación para el panel de administración. */
export async function listarInvitacionesPendientes(alcance: UserNetworkScope): Promise<InvitacionPendiente[]> {
  if (!alcance.isAdmin) return [];
  const db = getDatabaseClient();
  const inv = schema.userInvitations;

  const filas = await db
    .select({
      id: inv.id,
      displayName: inv.displayName,
      email: inv.email,
      companyName: inv.companyName,
      roleKey: schema.roles.key,
      roleName: schema.roles.name,
      invitedByName: schema.userProfiles.displayName,
      expiresAt: inv.expiresAt,
      createdAt: inv.createdAt
    })
    .from(inv)
    .innerJoin(schema.roles, eq(inv.roleId, schema.roles.id))
    .leftJoin(schema.userProfiles, eq(inv.invitedByUserId, schema.userProfiles.id))
    .where(
      and(
        isNull(inv.acceptedAt),
        isNull(inv.revokedAt),
        gt(inv.expiresAt, new Date()),
        alcance.isMaster
          ? undefined
          : alcance.adminMunicipalityId
            ? eq(inv.municipalityId, alcance.adminMunicipalityId)
            : eq(inv.invitedByUserId, alcance.userId)
      )
    )
    .orderBy(desc(inv.createdAt))
    .limit(50);

  return filas.map((f) => ({
    ...f,
    expiresAt: f.expiresAt.toISOString(),
    createdAt: f.createdAt.toISOString()
  }));
}

export async function revocarInvitacion(
  actor: ActorContext,
  alcance: UserNetworkScope,
  invitationId: string
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (!alcance.isAdmin) {
    return { ok: false, status: 403, error: "Solo administración puede revocar invitaciones." };
  }
  const db = getDatabaseClient();
  const inv = schema.userInvitations;
  const [revocada] = await db
    .update(inv)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(inv.id, invitationId),
        isNull(inv.acceptedAt),
        isNull(inv.revokedAt),
        alcance.isMaster
          ? undefined
          : alcance.adminMunicipalityId
            ? eq(inv.municipalityId, alcance.adminMunicipalityId)
            : eq(inv.invitedByUserId, alcance.userId)
      )
    )
    .returning({ id: inv.id, email: inv.email });

  if (!revocada) {
    return { ok: false, status: 404, error: "Esa invitación ya no está pendiente." };
  }

  await db.insert(schema.auditLogs).values({
    actorUserId: actor.actorId,
    action: "user.invite_revoke",
    entityType: "user_invitation",
    entityId: revocada.id,
    correlationId: actor.correlationId,
    beforeData: { email: revocada.email },
    afterData: { revocada: true }
  });

  return { ok: true };
}
