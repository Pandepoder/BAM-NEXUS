import { describe, expect, it } from "vitest";

import { getHomePathForRole, puedeAbrir, type PantallaDelPanel } from "@tonala/ui";

import {
  CLAVES_DEPARTAMENTO_BAM,
  esCategoriaValida,
  esPrioridadValida,
  OPCIONES_CATEGORIA
} from "./categorias-incidencia";
import { ESTADOS_ABIERTOS, esEstadoValido } from "./estados-incidencia";
import {
  esTokenFormatoValido,
  generarTokenInvitacion,
  hashTokenInvitacion
} from "./invitaciones";
import { permissionsForRole } from "./permissions";
import {
  esTicketDelCliente,
  motivoCambioEstadoCliente,
  puedeSobreIncidencia
} from "./permisos-incidencias";

describe("Aislamiento estricto multi-cliente en CRM-BAM", () => {
  it("el rol cliente solo abre su portal de tickets y pantallas de cuenta; nunca módulos internos", () => {
    expect(getHomePathForRole("cliente")).toBe("/mis-tickets");
    expect(permissionsForRole("cliente")).toEqual([]);

    const permitidas: PantallaDelPanel[] = ["/mis-tickets", "/mis-tickets/nuevo", "/tickets", "/perfil", "/reportar-problema"];
    for (const p of permitidas) expect(puedeAbrir(p, "cliente"), p).toBe(true);

    const prohibidas: PantallaDelPanel[] = [
      "/resumen",
      "/analytics",
      "/crm/contacts",
      "/crm/nuevo",
      "/crm/importar",
      "/equipo",
      "/admin-equipos",
      "/admin-incidencias",
      "/reportes",
      "/admin-usuarios",
      "/problemas-reportados",
      "/auditoria"
    ];
    for (const p of prohibidas) expect(puedeAbrir(p, "cliente"), p).toBe(false);
  });

  it("Cliente B no puede ver, editar ni borrar un ticket de Cliente A", () => {
    const clienteA = "11111111-1111-4111-8111-111111111111";
    const clienteB = "22222222-2222-4222-8222-222222222222";
    const pmId = "33333333-3333-4333-8333-333333333333";

    const ticketDeA = {
      createdByUserId: pmId,
      clientUserId: clienteA,
      assignedToUserId: null,
      assignedTeamId: null,
      description: "Landing corporativa",
      status: "en_revision"
    };

    expect(esTicketDelCliente(ticketDeA, clienteA)).toBe(true);
    expect(esTicketDelCliente(ticketDeA, clienteB)).toBe(false);

    expect(puedeSobreIncidencia("actualizar", ticketDeA, clienteA, false, [], [], { esCliente: true })).toBe(true);
    expect(puedeSobreIncidencia("actualizar", ticketDeA, clienteB, false, [], [], { esCliente: true })).toBe(false);
    // Un cliente jamás puede borrar un ticket (ni el suyo).
    expect(puedeSobreIncidencia("borrar", ticketDeA, clienteA, false, [], [], { esCliente: true })).toBe(false);
    expect(puedeSobreIncidencia("borrar", ticketDeA, clienteB, false, [], [], { esCliente: true })).toBe(false);
  });

  it("el cliente solo puede retirar si está pendiente, y aprobar o pedir cambios cuando está en revisión", () => {
    expect(motivoCambioEstadoCliente({ status: "pendiente" }, true, "rechazada")).toBeNull();
    expect(motivoCambioEstadoCliente({ status: "pendiente" }, true, "active")).not.toBeNull();
    expect(motivoCambioEstadoCliente({ status: "pendiente" }, true, "resolved")).not.toBeNull();

    expect(motivoCambioEstadoCliente({ status: "en_revision" }, true, "resolved")).toBeNull();
    expect(motivoCambioEstadoCliente({ status: "en_revision" }, true, "cambios_solicitados")).toBeNull();
    expect(motivoCambioEstadoCliente({ status: "en_revision" }, true, "in_progress")).not.toBeNull();

    expect(motivoCambioEstadoCliente({ status: "in_progress" }, true, "resolved")).not.toBeNull();
    expect(motivoCambioEstadoCliente({ status: "archived" }, true, "active")).not.toBeNull();
  });
});

describe("Catálogo BAM, estados y preservación histórica", () => {
  it("los 5 departamentos BAM aparecen en formularios y las categorías legadas siguen siendo válidas para historial", () => {
    const enForm = OPCIONES_CATEGORIA.map((o) => o.value);
    for (const dept of CLAVES_DEPARTAMENTO_BAM) {
      expect(esCategoriaValida(dept), dept).toBe(true);
      expect(enForm, dept).toContain(dept);
    }
    // Preservación histórica en BD
    expect(esCategoriaValida("bache")).toBe(true);
    expect(esCategoriaValida("alumbrado")).toBe(true);
    expect(enForm).not.toContain("bache");
  });

  it("estados de revisión/cambios y prioridades BAM son válidos", () => {
    expect(esEstadoValido("en_revision")).toBe(true);
    expect(esEstadoValido("cambios_solicitados")).toBe(true);
    expect(ESTADOS_ABIERTOS).toContain("en_revision");
    expect(ESTADOS_ABIERTOS).toContain("cambios_solicitados");

    for (const p of ["baja", "media", "alta", "urgente"]) expect(esPrioridadValida(p)).toBe(true);
    expect(esPrioridadValida("inventada")).toBe(false);
  });
});

describe("Tokens de invitación emitidos solo por administración", () => {
  it("genera tokens únicos y almacena solo su hash SHA-256", () => {
    const t1 = generarTokenInvitacion();
    const t2 = generarTokenInvitacion();
    expect(t1).not.toBe(t2);
    expect(esTokenFormatoValido(t1)).toBe(true);
    expect(esTokenFormatoValido("corto")).toBe(false);
    expect(esTokenFormatoValido("con espacios invalidos 12345678901234567890")).toBe(false);

    const h1 = hashTokenInvitacion(t1);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toBe(t1);
    expect(hashTokenInvitacion(t1)).toBe(h1);
    expect(hashTokenInvitacion(t2)).not.toBe(h1);
  });
});
