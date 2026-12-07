import { describe, expect, it } from "vitest";

import {
  archivoIcs,
  enlaceDeReunion,
  esDuracionCita,
  esModalidadCita,
  fechaHoraDeCita,
  isoDeHoraMexico,
  motivoSiHorarioInvalido,
  partesEnMexico
} from "./citas";

describe("la hora de México", () => {
  it("una cita a las 10:30 en México es a las 16:30 en UTC, todo el año", () => {
    expect(isoDeHoraMexico("2026-12-10", "10:30")).toBe("2026-12-10T16:30:00.000Z");
    // Sin horario de verano desde 2022: en julio también es UTC−6.
    expect(isoDeHoraMexico("2027-07-15", "10:30")).toBe("2027-07-15T16:30:00.000Z");
    // Cerca de la medianoche cambia el día en UTC, no en México.
    expect(isoDeHoraMexico("2026-12-10", "23:15")).toBe("2026-12-11T05:15:00.000Z");
  });

  it("de ida y vuelta da la misma fecha y hora", () => {
    expect(partesEnMexico("2026-12-11T05:15:00.000Z")).toEqual({ fecha: "2026-12-10", hora: "23:15" });
    expect(partesEnMexico(isoDeHoraMexico("2027-01-01", "00:00")!)).toEqual({ fecha: "2027-01-01", hora: "00:00" });
  });

  it("no acepta fechas u horas que no existen", () => {
    expect(isoDeHoraMexico("2027-02-31", "10:00")).toBeNull();
    expect(isoDeHoraMexico("2026-13-01", "10:00")).toBeNull();
    expect(isoDeHoraMexico("2026-12-10", "24:00")).toBeNull();
    expect(isoDeHoraMexico("10/12/2026", "10:00")).toBeNull();
    expect(isoDeHoraMexico("2026-12-10", "")).toBeNull();
  });

  it("se lee en español y en hora de México", () => {
    expect(fechaHoraDeCita("2026-12-10T16:30:00.000Z")).toMatch(/^Jueves.*10.*diciembre.*10:30/);
    expect(fechaHoraDeCita("2026-12-10T22:05:00.000Z")).toMatch(/16:05/);
  });
});

describe("el horario que se pide", () => {
  const ahora = new Date("2026-12-06T18:00:00.000Z");
  it("a futuro, con media hora de aviso y dentro de 6 meses", () => {
    expect(motivoSiHorarioInvalido("2026-12-07T16:00:00.000Z", ahora)).toBeNull();
    expect(motivoSiHorarioInvalido("2026-12-06T18:20:00.000Z", ahora)).toMatch(/media hora/);
    expect(motivoSiHorarioInvalido("2026-12-01T18:00:00.000Z", ahora)).toMatch(/futuro/);
    expect(motivoSiHorarioInvalido("2027-07-01T18:00:00.000Z", ahora)).toMatch(/6 meses/);
    expect(motivoSiHorarioInvalido(null, ahora)).toMatch(/no es válida/);
    expect(motivoSiHorarioInvalido("mañana", ahora)).toMatch(/no es válida/);
  });
});

describe("las opciones", () => {
  it("tres modalidades y tres duraciones", () => {
    expect(["videollamada", "presencial", "llamada"].every(esModalidadCita)).toBe(true);
    expect(esModalidadCita("zoom")).toBe(false);
    expect(esModalidadCita("toString")).toBe(false);
    expect([30, 60, 90].every(esDuracionCita)).toBe(true);
    expect(esDuracionCita(45)).toBe(false);
    expect(esDuracionCita("30")).toBe(false);
  });
});

describe("el enlace de la videollamada", () => {
  it("solo https con un sitio de verdad", () => {
    expect(enlaceDeReunion(" https://meet.google.com/abc-defg-hij ")).toBe("https://meet.google.com/abc-defg-hij");
    expect(enlaceDeReunion("https://us02web.zoom.us/j/123?pwd=x")).toBe("https://us02web.zoom.us/j/123?pwd=x");
    expect(enlaceDeReunion("http://meet.google.com/abc")).toBeNull();
    expect(enlaceDeReunion("javascript:alert(1)")).toBeNull();
    expect(enlaceDeReunion("meet.google.com/abc")).toBeNull();
    expect(enlaceDeReunion("https://localhost/x")).toBeNull();
    expect(enlaceDeReunion("https://meet.google.com/a b")).toBeNull();
    expect(enlaceDeReunion("")).toBeNull();
    expect(enlaceDeReunion(null)).toBeNull();
  });
});

describe("el archivo para el calendario", () => {
  const ics = archivoIcs(
    {
      id: "3f2b8c1e-9a47-4d2b-8e6f-1c2d3e4f5a6b",
      inicio: "2026-12-10T16:30:00.000Z",
      duracionMinutos: 60,
      titulo: "Cita con BAM: revisión del sitio, versión 2; urgente",
      descripcion: "Primera línea\nSegunda línea con acentos: diseño, programación y más texto para que pase de setenta y cinco bytes",
      lugar: "https://meet.google.com/abc-defg-hij"
    },
    new Date("2026-12-06T18:00:00.000Z")
  );
  const lineas = ics.split("\r\n");

  it("trae la hora en UTC, la duración y el enlace", () => {
    expect(lineas).toContain("DTSTART:20261210T163000Z");
    expect(lineas).toContain("DTEND:20261210T173000Z");
    expect(lineas).toContain("DTSTAMP:20261206T180000Z");
    expect(lineas).toContain("URL:https://meet.google.com/abc-defg-hij");
    expect(lineas).toContain("UID:cita-3f2b8c1e-9a47-4d2b-8e6f-1c2d3e4f5a6b@bam-nexus");
    expect(lineas[0]).toBe("BEGIN:VCALENDAR");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("escapa comas, punto y coma y saltos de línea, y ninguna línea pasa de 75 bytes", () => {
    expect(ics).toContain("SUMMARY:Cita con BAM: revisión del sitio\\, versión 2\\; urgente");
    const desdoblado = ics.replace(/\r\n /g, "");
    expect(desdoblado).toContain("DESCRIPTION:Primera línea\\nSegunda línea con acentos: diseño\\, programación");
    for (const l of lineas) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(lineas.some((l) => l.startsWith(" "))).toBe(true);
  });

  it("en persona lleva el lugar y no un enlace", () => {
    const enPersona = archivoIcs({ id: "x", inicio: "2026-12-10T16:30:00.000Z", duracionMinutos: 30, titulo: "Cita", descripcion: "", lugar: "Oficinas de BAM" });
    expect(enPersona).toContain("LOCATION:Oficinas de BAM");
    expect(enPersona).not.toContain("URL:");
    expect(enPersona).toContain("DTEND:20261210T170000Z");
  });
});
