import { describe, expect, it } from "vitest";

import { loadMailEnv } from "./correo.js";

describe("configuración del correo", () => {
  it("sin SMTP_HOST no manda correos, pero conoce la dirección pública", () => {
    expect(loadMailEnv({})).toEqual({ activo: false, urlPublica: null });
    expect(loadMailEnv({ SMTP_HOST: "  ", DOMAIN: "nexus.bam.mx" })).toEqual({ activo: false, urlPublica: "https://nexus.bam.mx" });
    expect(loadMailEnv({ DOMAIN: "localhost" }).urlPublica).toBeNull();
    expect(loadMailEnv({ APP_URL: "https://nexus.bam.mx/", DOMAIN: "otro.mx" }).urlPublica).toBe("https://nexus.bam.mx");
  });

  it("un proveedor con usuario: 587 con STARTTLS obligatorio, 465 cifrado desde el inicio", () => {
    const base = { SMTP_HOST: "smtp.gmail.com", SMTP_USER: "citas@bam.mx", SMTP_PASSWORD: "x", CORREO_REMITENTE: "BAM NEXUS <citas@bam.mx>" };
    expect(loadMailEnv(base)).toMatchObject({ activo: true, puerto: 587, seguro: false, exigirTls: true, remitente: "BAM NEXUS <citas@bam.mx>" });
    expect(loadMailEnv({ ...base, SMTP_PORT: "465" })).toMatchObject({ puerto: 465, seguro: true, exigirTls: false });
  });

  it("un buzón en la misma máquina o un relevo sin usuario no exigen TLS", () => {
    expect(loadMailEnv({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "2525", SMTP_USER: "a", SMTP_PASSWORD: "b", CORREO_REMITENTE: "citas@bam.local" })).toMatchObject({ exigirTls: false });
    expect(loadMailEnv({ SMTP_HOST: "relevo.interno", CORREO_REMITENTE: "citas@bam.mx" })).toMatchObject({ exigirTls: false, usuario: null });
  });

  it("a medias o mal escrita, falla al arrancar", () => {
    expect(() => loadMailEnv({ SMTP_HOST: "smtp.bam.mx" })).toThrow(/CORREO_REMITENTE/);
    expect(() => loadMailEnv({ SMTP_HOST: "smtp.bam.mx", CORREO_REMITENTE: "citas" })).toThrow(/CORREO_REMITENTE/);
    expect(() => loadMailEnv({ SMTP_HOST: "smtp.bam.mx", CORREO_REMITENTE: "BAM <citas@bam.mx>\r\nBcc: x@y.z" })).toThrow(/CORREO_REMITENTE/);
    expect(() => loadMailEnv({ SMTP_HOST: "smtp.bam.mx", CORREO_REMITENTE: "citas@bam.mx", SMTP_USER: "citas" })).toThrow(/SMTP_PASSWORD/);
    expect(() => loadMailEnv({ SMTP_HOST: "smtp.bam.mx", CORREO_REMITENTE: "citas@bam.mx", SMTP_PORT: "70000" })).toThrow(/SMTP_PORT/);
    expect(() => loadMailEnv({ APP_URL: "ftp://bam.mx" })).toThrow(/APP_URL/);
  });
});
