import { describe, expect, it } from "vitest";

import { cuandoVence, inicioDelDia, limitesDelCalendario, saludoPorHora } from "./fechas-nexo";

describe("Inicio de BAM NEXUS", () => {
  // 5 de diciembre de 2026, 10:00 en Ciudad de México (UTC-6).
  const ahora = new Date("2026-12-05T16:00:00Z");

  it("el día empieza a medianoche de Ciudad de México", () => {
    expect(inicioDelDia(ahora).toISOString()).toBe("2026-12-05T06:00:00.000Z");
    // A las 23:30 del 4 de diciembre en México todavía no es el día 5.
    expect(inicioDelDia(new Date("2026-12-05T05:30:00Z")).toISOString()).toBe("2026-12-04T06:00:00.000Z");
  });

  it("la semana va de lunes a domingo, en hora de Ciudad de México", () => {
    const semana = { lunes: "2026-11-30T06:00:00.000Z", proximoLunes: "2026-12-07T06:00:00.000Z" };
    const de = (iso: string) => Object.fromEntries(Object.entries(limitesDelCalendario(new Date(iso))).map(([k, v]) => [k, v.toISOString()]));
    // Sábado 5; lunes 30 recién empezado; domingo 6 a las 23:30 (ya lunes en UTC).
    expect(de("2026-12-05T16:00:00Z")).toEqual({ hoy: "2026-12-05T06:00:00.000Z", manana: "2026-12-06T06:00:00.000Z", ...semana });
    expect(de("2026-11-30T06:00:00Z")).toMatchObject({ hoy: semana.lunes, ...semana });
    expect(de("2026-12-07T05:30:00Z")).toMatchObject({ hoy: "2026-12-06T06:00:00.000Z", ...semana });
    expect(de("2026-12-07T06:00:00Z").lunes).toBe(semana.proximoLunes);
  });

  it("saluda según la hora de BAM", () => {
    expect(saludoPorHora(ahora)).toBe("Buenos días");
    expect(saludoPorHora(new Date("2026-12-05T21:00:00Z"))).toBe("Buenas tardes");
    expect(saludoPorHora(new Date("2026-12-06T03:00:00Z"))).toBe("Buenas noches");
  });

  it("dice cuándo vence cada pedido", () => {
    expect(cuandoVence(null, ahora)).toBeNull();
    expect(cuandoVence("2026-12-03T18:00:00Z", ahora)).toEqual({ texto: "Vencido hace 2 días", tono: "vencido" });
    expect(cuandoVence("2026-12-04T18:00:00Z", ahora)).toEqual({ texto: "Vencido desde ayer", tono: "vencido" });
    // Pasó la hora, pero el día no ha terminado: todavía está a tiempo.
    expect(cuandoVence("2026-12-05T15:00:00Z", ahora)).toEqual({ texto: "Vence hoy", tono: "pronto" });
    expect(cuandoVence("2026-12-05T23:00:00Z", ahora)).toEqual({ texto: "Vence hoy", tono: "pronto" });
    expect(cuandoVence("2026-12-06T18:00:00Z", ahora)).toEqual({ texto: "Vence mañana", tono: "pronto" });
    expect(cuandoVence("2026-12-10T18:00:00Z", ahora)?.texto).toBe("Vence el 10 dic");
    expect(cuandoVence("2026-12-30T18:00:00Z", ahora)?.tono).toBe("normal");
  });
});
