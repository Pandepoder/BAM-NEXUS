import { cache } from "react";

import { getDatabaseClient } from "./db-client.js";
import { schema } from "@tonala/shared/database";
import { eq, inArray } from "drizzle-orm";

export type AccessType = "coordinacion" | "enlace" | "conexion";

export interface UserNetworkScope {
  /** A quién pertenece este alcance: con él se reconoce lo que la persona registró o tiene asignado. */
  userId: string;
  accessType: AccessType;
  roleKey: string;
  /**
   * Administración: el maestro o un administrador municipal. Dice lo que puede HACER (dar de baja,
   * gestionar equipos y cuentas…), no lo que ve: eso lo deciden `isMaster` y `adminMunicipalityId`,
   * y cada acción de administración se hace solo sobre lo que ve.
   *
   * Sustituye a `isGlobal`, que quería decir las dos cosas a la vez («es administración» y «lo ve
   * todo»): con administradores por municipio dejaron de coincidir, y se quitó para que ninguna de
   * las ~50 llamadas que lo usaban siguiera leyendo «ve todo» donde ya no lo es (A1).
   */
  isAdmin: boolean;
  /**
   * Lo ve todo, sin recorte. Desde la Fase 4 del plan de limpieza (una sola sede), toda cuenta de
   * administración; antes, solo el administrador maestro (0023), y los demás veían su municipio.
   */
  isMaster: boolean;
  /**
   * La llave del municipio que gobierna un administrador municipal. `null` para el maestro, para
   * quien no es administración y para un administrador que sigue sin municipio (la 0022 lo dejó en
   * General): ese no ve más que lo suyo hasta que el maestro se lo asigna.
   */
  adminMunicipalityId: string | null;
  /**
   * `null` solo para el maestro; [] = sin acceso. Para un administrador municipal, las personas activas
   * de su municipio; para el resto, las de su cascada de mando.
   */
  allowedUserIds: string[] | null;
  /**
   * La llave de municipio de la propia persona, si es un municipio real (no General). Sirve para lo
   * que es «de su municipio» sin ser administración, como las opciones de catálogo (A10).
   */
  userMunicipalityId: string | null;
  /** Las mismas personas que allowedUserIds: la persona y quienes están bajo su mando. */
  teammateUserIds: string[];
  /**
   * Solo quienes están bajo su mando, y la propia persona: los compañeros de un equipo donde solo es
   * integrante NO cuentan. Ver no es trabajar: en la coordinación, un líder ve lo que registró otro
   * líder (son compañeros), pero no se lo modifica. Es la lista para «quien manda trabaja lo de su
   * gente» (incidencias). Administración: la misma que `allowedUserIds` (`null` para el maestro).
   */
  commandUserIds: string[] | null;
  /** Equipos a los que pertenece más los que están bajo su mando, en cascada. */
  teamIds: string[];
  /** Solo los equipos bajo su mando: los que lidera y los que cuelgan de ellos. */
  commandTeamIds: string[];
  /**
   * Los equipos desde los que manda: los que lidera. Responden por toda la estructura que cuelga
   * de ellos.
   */
  commandRootTeamIds: string[];
  isLeader: boolean;
  /** Cliente externo BAM: aislamiento estricto a sus propios pedidos/tickets. */
  isClient?: boolean;
  /** Project Manager BAM: coordina tickets de clientes y departamentos BAM. */
  isPm?: boolean;
  /**
   * Lo que puede HACER además de ver (Fase 4 del plan de limpieza): sale del rol y de los interruptores
   * que enciende administración en «Usuarios y permisos». Liderar un equipo ya no da ningún poder: solo
   * amplía lo que se ve (`isLeader` y la cascada de mando).
   */
  permisos: PermisosExtra;
}

export type PermisosExtra = {
  /** Crea y edita equipos (borrarlos es de administración): administración, o un PM con su interruptor. */
  editaEquipos: boolean;
  /**
   * Abre pedidos, registra actividades y asigna dentro de lo que ve: administración, PM, o un especialista
   * con su interruptor.
   */
  coordina: boolean;
  /**
   * Acepta los pedidos que abrió, sin esperar a que BAM los acepte: administración, PM, o un especialista
   * que además de abrir pedidos tiene este interruptor.
   */
  aceptaSusPedidos: boolean;
};

/** Los interruptores de `user_profiles` (0036), tal como están en la base. */
export type InterruptoresDePermisos = {
  canEditTeams: boolean | null;
  canOpenOrders: boolean | null;
  canAcceptOwnOrders: boolean | null;
};

export const SIN_PERMISOS: PermisosExtra = { editaEquipos: false, coordina: false, aceptaSusPedidos: false };

/**
 * Los permisos efectivos de una persona. Cada interruptor cuenta solo con el rol para el que existe: el de
 * equipos, con PM; los de pedidos, con especialista. Si la persona cambia de rol, el interruptor se queda
 * guardado y deja de aplicar.
 */
export function permisosDeLaPersona(roleKey: string, interruptores: InterruptoresDePermisos): PermisosExtra {
  if (roleKey === "admin") return { editaEquipos: true, coordina: true, aceptaSusPedidos: true };
  if (roleKey === "pm") return { editaEquipos: Boolean(interruptores.canEditTeams), coordina: true, aceptaSusPedidos: true };
  if (roleKey === "especialista") {
    const abre = Boolean(interruptores.canOpenOrders);
    return { editaEquipos: false, coordina: abre, aceptaSusPedidos: abre && Boolean(interruptores.canAcceptOwnOrders) };
  }
  return SIN_PERMISOS;
}

/**
 * Hasta cuántos niveles baja la cascada de mando. El tope solo evita recorrer de más si alguien
 * arma una cadena absurda. Los ciclos (A lidera a B y B lidera a A) se cortan con los equipos ya visitados.
 */
const MAX_NIVELES_DE_MANDO = 8;

/**
 * Resuelve el alcance de un usuario: a qué otros usuarios y equipos puede ver.
 *
 * - Administración: todo el sistema. BAM tiene una sola sede (Fase 4 del plan de limpieza), así que ya no
 *   hay administradores por municipio: toda cuenta de administración ve lo que veía el maestro.
 * - Project Manager: todas las personas activas que no son administración, y todos los equipos.
 * - Cliente: solo su cuenta.
 * - Mando (especialista que lidera un equipo): los equipos que lidera y, en cascada, los que lideran
 *   los integrantes de esos equipos, pero nada de otra cascada.
 * - Pertenencia: en los equipos donde la persona es integrante sin mandar, ve lo suyo y lo que le
 *   asignan, a ella o a su equipo; no lo que registró cada compañero.
 *
 * La cascada sigue la estructura aunque el eslabón esté dado de baja (una brigada no deja de
 * ser de su coordinación porque su líder cause baja); lo que se ve, en cambio, son solo
 * personas activas. Administración no hace de eslabón: sus equipos no se cuelgan de nadie.
 * Invitaciones y accessType no dan acceso.
 */
export const resolveUserNetworkScope = cache(resolverAlcance);

/**
 * Resolverlo cuesta una decena de consultas para quien manda, y cada pantalla lo pedía de nuevo:
 * el layout, la página y cada ruta de la API. `cache` de React lo comparte dentro de la misma
 * petición, como ya se hace con el municipio del usuario.
 */
async function resolverAlcance(userId: string): Promise<UserNetworkScope> {
  // Un solo argumento a propósito: `cache` memoiza por argumentos, y las pantallas que pasaban
  // además el `accessType` resolvían el alcance dos veces por petición, porque el layout lo pide
  // solo con el id (M7). El `accessType` ya no decide nada: sale de la base.
  const db = getDatabaseClient();

  const userRow = await db
    .select({
      id: schema.userProfiles.id,
      accessType: schema.userProfiles.accessType,
      status: schema.userProfiles.status,
      roleKey: schema.roles.key,
      isMasterAdmin: schema.userProfiles.isMasterAdmin,
      municipalityId: schema.userProfiles.municipalityId,
      municipioTipo: schema.municipalities.kind,
      canEditTeams: schema.userProfiles.canEditTeams,
      canOpenOrders: schema.userProfiles.canOpenOrders,
      canAcceptOwnOrders: schema.userProfiles.canAcceptOwnOrders
    })
    .from(schema.userProfiles)
    .leftJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
    .leftJoin(schema.municipalities, eq(schema.userProfiles.municipalityId, schema.municipalities.id))
    .where(eq(schema.userProfiles.id, userId))
    .limit(1);

  const roleKey = userRow[0]?.roleKey || "";
  const accessType: AccessType = (userRow[0]?.accessType as AccessType) || "conexion";

  // Una sesión de alguien dado de baja (o inexistente) no concede nada. Antes se lanzaba un
  // error, y las páginas que leen la sesión directamente respondían 500 en vez de mostrar una
  // vista vacía; las rutas de la API ya lo cortan antes con actorFromSession.
  if (!userRow[0] || userRow[0].status !== "active") {
    return {
      userId,
      accessType: "conexion",
      roleKey,
      allowedUserIds: [],
      userMunicipalityId: null,
      teammateUserIds: [],
      commandUserIds: [],
      teamIds: [],
      commandTeamIds: [],
      commandRootTeamIds: [],
      isAdmin: false,
      isMaster: false,
      adminMunicipalityId: null,
      isLeader: false,
      isClient: false,
      isPm: false,
      permisos: SIN_PERMISOS
    };
  }

  const permisos = permisosDeLaPersona(roleKey, userRow[0]);
  const municipioPropio = userRow[0].municipioTipo === "municipio" ? userRow[0].municipalityId : null;

  // 0. Cliente externo BAM: aislamiento absoluto — solo su propia cuenta, sin equipos ni terceros.
  if (roleKey === "cliente") {
    return {
      userId,
      accessType: "conexion",
      roleKey,
      allowedUserIds: [userId],
      teammateUserIds: [userId],
      commandUserIds: [userId],
      teamIds: [],
      commandTeamIds: [],
      commandRootTeamIds: [],
      userMunicipalityId: municipioPropio,
      isAdmin: false,
      isMaster: false,
      adminMunicipalityId: null,
      isLeader: false,
      isClient: true,
      isPm: false,
      permisos
    };
  }

  // 0b. Project Manager BAM: coordina tickets multi-cliente y departamentos BAM.
  if (roleKey === "pm") {
    const [activos, equipos] = await Promise.all([
      db
        .select({ id: schema.userProfiles.id, roleKey: schema.roles.key })
        .from(schema.userProfiles)
        .leftJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
        .where(eq(schema.userProfiles.status, "active")),
      db.select({ id: schema.teams.id }).from(schema.teams)
    ]);
    const visibles = [
      userId,
      ...activos.filter((u) => u.id !== userId && u.roleKey !== "admin").map((u) => u.id)
    ];
    const idsDeEquipos = equipos.map((e) => e.id);
    return {
      userId,
      accessType: "coordinacion",
      roleKey,
      allowedUserIds: visibles,
      teammateUserIds: visibles,
      commandUserIds: visibles,
      teamIds: idsDeEquipos,
      commandTeamIds: idsDeEquipos,
      commandRootTeamIds: idsDeEquipos,
      userMunicipalityId: municipioPropio,
      isAdmin: false,
      isMaster: false,
      adminMunicipalityId: null,
      isLeader: true,
      isClient: false,
      isPm: true,
      permisos
    };
  }

  // 1. Administración. BAM tiene una sola sede (Fase 4 del plan de limpieza): toda cuenta de administración
  //    lo ve y lo gobierna todo, como el maestro. Ya no hay administradores por municipio; la marca
  //    `is_master_admin` solo sigue abriendo la Auditoría (`master_admin` en `actorFromSession`).
  if (roleKey === "admin") {
    return {
      userId,
      accessType: "coordinacion",
      roleKey,
      allowedUserIds: null,
      userMunicipalityId: municipioPropio,
      teammateUserIds: [userId],
      commandUserIds: null,
      teamIds: [],
      commandTeamIds: [],
      commandRootTeamIds: [],
      isAdmin: true,
      isMaster: true,
      adminMunicipalityId: null,
      isLeader: true,
      isClient: false,
      isPm: false,
      permisos
    };
  }

  // 2. Equipos que lidera y equipos a los que pertenece.
  const [ledTeams, memberTeams] = await Promise.all([
    db.select({ id: schema.teams.id }).from(schema.teams).where(eq(schema.teams.leaderId, userId)),
    db.select({ teamId: schema.teamMembers.teamId }).from(schema.teamMembers).where(eq(schema.teamMembers.userId, userId))
  ]);
  const idsLiderados = ledTeams.map((t) => t.id);
  const idsDondeEsIntegrante = memberTeams.map((m) => m.teamId);

  // 3. Mando en cascada desde los equipos que lidera. (La regla de la dirección del sistema anterior, que
  //    también mandaba desde los equipos donde era integrante, salió con su rol en la Fase 1 de la limpieza.)
  const raices = [...new Set(idsLiderados)];
  const mando = new Set<string>(raices);
  const personasPorEquipo = new Map<string, string[]>();
  let frontera = [...mando];

  for (let nivel = 0; frontera.length > 0 && nivel <= MAX_NIVELES_DE_MANDO; nivel++) {
    const personas = await personasDeEquipos(frontera);
    for (const [equipo, { lider, integrantes }] of personas) personasPorEquipo.set(equipo, [lider, ...integrantes]);

    // Nadie más baja de aquí: se alcanzó el tope y lo que ya está en `mando` se queda.
    if (nivel === MAX_NIVELES_DE_MANDO) break;

    // Los eslabones son los integrantes, no el líder: el líder de un equipo bajo mando es la
    // propia persona o alguien que ya fue eslabón en el nivel anterior. Ser integrante de un
    // equipo ajeno no pone a su líder bajo el propio mando ni arrastra los equipos de ese líder.
    const integrantesDeFrontera = [...new Set([...personas.values()].flatMap((p) => p.integrantes))];
    const eslabones = await sinAdministracion(integrantesDeFrontera.filter((id) => id !== userId));
    if (eslabones.length === 0) break;

    const brigadas = await db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(inArray(schema.teams.leaderId, eslabones));
    frontera = brigadas.map((b) => b.id).filter((id) => !mando.has(id));
    for (const id of frontera) mando.add(id);
  }

  // Quienes están bajo su mando, antes de sumar a los compañeros de los equipos donde solo es integrante.
  const deSuMando = new Set([...mando].flatMap((equipo) => personasPorEquipo.get(equipo) ?? []));

  // 4. En los equipos donde solo es integrante no ve lo que registró cada compañero: los equipos siguen
  //    en `teamIds`, así que ve lo asignado al equipo. (El capturista del sistema anterior sí veía a sus
  //    compañeros; salió con su rol.)

  const allTeamIds = [...new Set([...mando, ...idsDondeEsIntegrante])];
  const candidatos = [...new Set([...personasPorEquipo.values()].flat())].filter((id) => id !== userId);

  // Se ven solo personas activas y que no sean administración.
  const activos = await activosSinAdministracion(candidatos);
  const allowed = [userId, ...activos];

  const isLeader = idsLiderados.length > 0;

  return {
    userId,
    accessType,
    roleKey,
    allowedUserIds: allowed,
    teammateUserIds: allowed,
    commandUserIds: [userId, ...activos.filter((id) => deSuMando.has(id))],
    teamIds: allTeamIds,
    commandTeamIds: [...mando],
    commandRootTeamIds: raices,
    userMunicipalityId: municipioPropio,
    isAdmin: false,
    isMaster: false,
    adminMunicipalityId: null,
    isLeader,
    isClient: false,
    isPm: false,
    permisos
  };
}

/** Ver `packages/shared/database/municipios.ts`. */
export { genteDelMunicipio } from "@tonala/shared/database";

/** Líder e integrantes de cada equipo, sin importar su estado. */
async function personasDeEquipos(teamIds: string[]): Promise<Map<string, { lider: string; integrantes: string[] }>> {
  const resultado = new Map<string, { lider: string; integrantes: string[] }>();
  if (teamIds.length === 0) return resultado;
  const db = getDatabaseClient();

  const [integrantes, lideres] = await Promise.all([
    db
      .select({ teamId: schema.teamMembers.teamId, userId: schema.teamMembers.userId })
      .from(schema.teamMembers)
      .where(inArray(schema.teamMembers.teamId, teamIds)),
    db.select({ id: schema.teams.id, leaderId: schema.teams.leaderId }).from(schema.teams).where(inArray(schema.teams.id, teamIds))
  ]);

  for (const equipo of lideres) resultado.set(equipo.id, { lider: equipo.leaderId, integrantes: [] });
  for (const fila of integrantes) resultado.get(fila.teamId)?.integrantes.push(fila.userId);
  return resultado;
}

async function rolesDe(userIds: string[]) {
  if (userIds.length === 0) return [];
  const db = getDatabaseClient();
  return db
    .select({ id: schema.userProfiles.id, status: schema.userProfiles.status, roleKey: schema.roles.key })
    .from(schema.userProfiles)
    .leftJoin(schema.roles, eq(schema.userProfiles.roleId, schema.roles.id))
    .where(inArray(schema.userProfiles.id, userIds));
}

/** Eslabones de la cascada: cualquier estado, menos administración. */
async function sinAdministracion(userIds: string[]): Promise<string[]> {
  return (await rolesDe(userIds)).filter((u) => u.roleKey !== "admin").map((u) => u.id);
}

async function activosSinAdministracion(userIds: string[]): Promise<string[]> {
  return (await rolesDe(userIds)).filter((u) => u.status === "active" && u.roleKey !== "admin").map((u) => u.id);
}
