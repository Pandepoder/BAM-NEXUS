import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { huellasParaBuscarTelefono, patronDeBusqueda, schema, sinAcentos, sinAcentosSql } from "@tonala/shared/database";
import { puedeAbrir, rolesDeAcceso } from "@tonala/ui";

import { LETRAS_MINIMAS, SIN_RESULTADOS, type ContactoEncontrado, type PedidoEncontrado, type ResultadoDelBuscador } from "./buscador";
import { contactIdRestriction, contactosVisibles } from "./contact-visibility";
import { getDatabaseClient } from "./db-client";
import { ESTADOS_ABIERTOS } from "./estados-incidencia";
import { esAlcanceCliente, incidentScopeCondition } from "./incident-visibility";
import type { UserNetworkScope } from "./network-hierarchy";

/** Cuántos de cada tipo: es para llegar a uno, no para recorrer la lista. */
export const TOPE_POR_TIPO = 6;

/**
 * Pedidos y contactos que coinciden con lo escrito, dentro de lo que la persona ya puede ver: las mismas
 * condiciones de la Bandeja (`incidentScopeCondition`) y del Directorio (`contactosVisibles`). Los contactos
 * solo se buscan para quien abre el Directorio.
 */
export async function buscarEnNexus(alcance: UserNetworkScope, texto: string): Promise<ResultadoDelBuscador> {
  if (texto.length < LETRAS_MINIMAS) return SIN_RESULTADOS;
  const abreDirectorio = rolesDeAcceso(alcance.roleKey, alcance.isMaster).some((r) => puedeAbrir("/crm/contacts", r));
  const [pedidos, contactos] = await Promise.all([buscarPedidos(alcance, texto), abreDirectorio ? buscarContactos(alcance, texto) : []]);
  return { pedidos, contactos };
}

async function buscarPedidos(alcance: UserNetworkScope, texto: string): Promise<PedidoEncontrado[]> {
  const er = schema.eventReports;
  const cliente = alias(schema.userProfiles, "cliente_buscado");
  const esCliente = esAlcanceCliente(alcance);
  const patron = patronDeBusqueda(texto);
  const folio = sinAcentosSql(sql`coalesce(${er.ticketCode}, '')`);
  const titulo = sinAcentosSql(er.title);

  const coincide: SQL[] = [sql`${folio} LIKE ${patron}`, sql`${titulo} LIKE ${patron}`];
  if (!esCliente) {
    coincide.push(
      sql`${sinAcentosSql(sql`coalesce(${cliente.displayName}, '')`)} LIKE ${patron}`,
      sql`${sinAcentosSql(sql`coalesce(${cliente.companyName}, '')`)} LIKE ${patron}`
    );
  }

  const filas = await getDatabaseClient()
    .select({ id: er.id, folio: er.ticketCode, titulo: er.title, estado: er.status, nombre: cliente.displayName, empresa: cliente.companyName })
    .from(er)
    .leftJoin(cliente, eq(er.clientUserId, cliente.id))
    // Solo pedidos: las actividades de la Agenda viven en la misma tabla.
    .where(and(isNull(er.activityTypeId), incidentScopeCondition(alcance), or(...coincide)))
    .orderBy(
      // El folio exacto primero, luego quien coincide por folio, por el principio del título y el resto.
      sql`CASE WHEN ${folio} = ${sinAcentos(texto)} THEN 0 WHEN ${folio} LIKE ${patron} THEN 1 WHEN ${titulo} LIKE ${patron.slice(1)} THEN 2 ELSE 3 END`,
      desc(inArray(er.status, [...ESTADOS_ABIERTOS])),
      desc(er.updatedAt),
      desc(er.id)
    )
    .limit(TOPE_POR_TIPO);

  return filas.map((f) => ({
    id: f.id,
    folio: f.folio ?? null,
    titulo: f.titulo,
    estado: f.estado,
    cliente: esCliente ? null : f.empresa || f.nombre || null
  }));
}

async function buscarContactos(alcance: UserNetworkScope, texto: string): Promise<ContactoEncontrado[]> {
  const c = schema.contacts;
  const nombre = sinAcentosSql(c.displayName);
  const patron = patronDeBusqueda(texto);
  // Como en el Directorio: por nombre o por teléfono completo, que va cifrado y se busca por su huella.
  const huellas = huellasParaBuscarTelefono(texto);

  return getDatabaseClient()
    .select({ id: c.id, nombre: c.displayName })
    .from(c)
    .where(
      and(
        eq(c.status, "active"),
        contactIdRestriction(await contactosVisibles(alcance)),
        or(sql`${nombre} LIKE ${patron}`, huellas.length > 0 ? inArray(c.phoneHash, huellas) : undefined)
      )
    )
    .orderBy(sql`CASE WHEN ${nombre} LIKE ${patron.slice(1)} THEN 0 ELSE 1 END`, asc(c.displayName), asc(c.id))
    .limit(TOPE_POR_TIPO);
}
