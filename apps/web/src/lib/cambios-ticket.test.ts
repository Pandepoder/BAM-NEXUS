import { describe, expect, it } from "vitest";

import { accionesDeAuditoria, cambiosDelTicket, notasDeCambios } from "./cambios-ticket";

describe("cambios de un ticket", () => {
  const antes = {
    status: "in_progress",
    priority: "media",
    assignedToUserId: "a",
    assignedTeamId: null,
    clientUserId: "c",
    dueAt: new Date("2026-12-12T18:00:00Z"),
    title: "Logo",
    description: "Un logo",
    category: "diseno",
    mediaUrls: ["/api/uploads/x.png"]
  };

  it("solo cuenta lo que cambia de verdad", () => {
    const cambios = cambiosDelTicket(antes, {
      priority: "media",
      dueAt: new Date("2026-12-12T18:00:00Z"),
      assignedTeamId: "",
      mediaUrls: ["/api/uploads/x.png"],
      updatedAt: new Date()
    });
    expect(cambios).toEqual([]);
  });

  it("lo que corrige el cliente queda como nota pública", () => {
    const cambios = cambiosDelTicket(antes, { title: "Logo nuevo", mediaUrls: [] });
    expect(cambios.map((c) => c.campo)).toEqual(["title", "mediaUrls"]);
    expect(notasDeCambios(cambios, true)).toEqual({ publica: "El cliente actualizó su pedido: título y archivos.", interna: null });
  });

  it("los cambios de gobierno de BAM son internos y van a la auditoría", () => {
    const cambios = cambiosDelTicket(antes, { priority: "urgente", assignedToUserId: "b", status: "en_revision" });
    const notas = notasDeCambios(cambios, false);
    expect(notas.publica).toBeNull();
    expect(notas.interna).toBe("Cambios de BAM: prioridad Media → Urgente y persona asignada.");
    expect(accionesDeAuditoria(cambios).map((a) => a.action)).toEqual([
      "tickets.status_change",
      "tickets.assign",
      "tickets.priority_change"
    ]);
  });

  it("los entregables de BAM se anuncian al cliente sin detalles internos", () => {
    const cambios = cambiosDelTicket(antes, { mediaUrls: ["/api/uploads/x.png", "/api/uploads/y.pdf"], priority: "alta" });
    const notas = notasDeCambios(cambios, false);
    expect(notas.publica).toBe("BAM actualizó los archivos del pedido.");
    expect(notas.interna).toBe("Cambios de BAM: prioridad Media → Alta.");
  });
});
