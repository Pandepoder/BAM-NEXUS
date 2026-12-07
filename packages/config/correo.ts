import { z } from "zod";

/**
 * El correo saliente (avisos de citas, diciembre de 2026). Es opcional: sin `SMTP_HOST`, la aplicación funciona
 * igual y no manda correos. Sirve cualquier proveedor con SMTP (Google Workspace, Microsoft 365, Zoho, Amazon
 * SES, Brevo…), así que no ata el sistema a un servicio.
 *
 * - `SMTP_HOST`, `SMTP_PORT` (587 si falta; con 465 la conexión va cifrada desde el inicio).
 * - `SMTP_USER` y `SMTP_PASSWORD`, los dos o ninguno. Con usuario, a un servidor que no es local se le exige
 *   TLS: la contraseña nunca viaja en claro.
 * - `CORREO_REMITENTE`: «BAM NEXUS <citas@bam.mx>» o solo la dirección.
 * - `APP_URL` (o, si falta, `https://` + `DOMAIN`): la dirección pública, para los botones del correo.
 */

const vacioComoAusente = (valor: unknown) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor);
const textoOpcional = z.preprocess(vacioComoAusente, z.string().trim().min(1).optional());

/** Una dirección, o «Nombre <dirección>»; sin saltos de línea, que abrirían cabeceras nuevas. */
const REMITENTE = /^(?:[^<>@\r\n]+<\s*[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+\s*>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;
const HOST_LOCAL = /^(?:localhost|127(?:\.\d{1,3}){3}|::1|\[::1\])$/i;

const esquemaDeCorreo = z
  .object({
    SMTP_HOST: textoOpcional,
    SMTP_PORT: z.preprocess(vacioComoAusente, z.coerce.number().int().min(1).max(65_535).optional()),
    SMTP_USER: textoOpcional,
    SMTP_PASSWORD: z.preprocess(vacioComoAusente, z.string().optional()),
    CORREO_REMITENTE: textoOpcional,
    APP_URL: z.preprocess(vacioComoAusente, z.string().url().optional()),
    DOMAIN: textoOpcional
  })
  .superRefine((env, ctx) => {
    if (env.SMTP_HOST && !env.CORREO_REMITENTE) {
      ctx.addIssue({ code: "custom", path: ["CORREO_REMITENTE"], message: "falta: con SMTP_HOST hay que decir quién manda los correos" });
    }
    if (env.CORREO_REMITENTE && !REMITENTE.test(env.CORREO_REMITENTE)) {
      ctx.addIssue({ code: "custom", path: ["CORREO_REMITENTE"], message: "no es «Nombre <correo@dominio>» ni un correo" });
    }
    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
      ctx.addIssue({ code: "custom", path: ["SMTP_PASSWORD"], message: "SMTP_USER y SMTP_PASSWORD van juntos" });
    }
    if (env.APP_URL && !/^https?:\/\//i.test(env.APP_URL)) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "empieza con https:// (o http:// en local)" });
    }
  });

export type ConfiguracionDeCorreo = Readonly<
  | { activo: false; urlPublica: string | null }
  | {
      activo: true;
      urlPublica: string | null;
      host: string;
      puerto: number;
      /** TLS desde el inicio (puerto 465). */
      seguro: boolean;
      /** Con usuario y fuera de la máquina: sin STARTTLS no se manda nada. */
      exigirTls: boolean;
      usuario: string | null;
      contrasena: string | null;
      remitente: string;
    }
>;

/** La dirección pública sin la barra final: `APP_URL`, o `https://` + `DOMAIN` si no es `localhost`. */
function urlPublicaDe(appUrl: string | undefined, dominio: string | undefined): string | null {
  if (appUrl) return appUrl.replace(/\/+$/, "");
  if (dominio && dominio !== "localhost") return `https://${dominio}`;
  return null;
}

/** Lee la configuración del correo. Lanza si está a medias o mal escrita: mejor saberlo al arrancar. */
export function loadMailEnv(source: NodeJS.ProcessEnv = process.env): ConfiguracionDeCorreo {
  const leido = esquemaDeCorreo.safeParse(source);
  if (!leido.success) {
    const errores = leido.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid mail configuration: ${errores}`);
  }
  const env = leido.data;
  const urlPublica = urlPublicaDe(env.APP_URL, env.DOMAIN);
  if (!env.SMTP_HOST) return { activo: false, urlPublica };
  const puerto = env.SMTP_PORT ?? 587;
  const seguro = puerto === 465;
  return {
    activo: true,
    urlPublica,
    host: env.SMTP_HOST,
    puerto,
    seguro,
    exigirTls: !seguro && Boolean(env.SMTP_USER) && !HOST_LOCAL.test(env.SMTP_HOST),
    usuario: env.SMTP_USER ?? null,
    contrasena: env.SMTP_PASSWORD ?? null,
    remitente: env.CORREO_REMITENTE!
  };
}
