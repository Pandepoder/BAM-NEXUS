import { loadMailEnv, type ConfiguracionDeCorreo } from "@tonala/config";

import { registrar } from "@/lib/registro";

/**
 * Correo saliente por SMTP (`nodemailer`), configurado con `loadMailEnv` (`packages/config/correo.ts`).
 *
 * - Sin configurar, no se manda nada y nada falla: los avisos son un extra; lo que vale es lo guardado.
 * - Se manda en segundo plano, después de guardar: la persona no espera al servidor de correo, y si el
 *   correo falla, la cita ya quedó bien.
 * - Hasta 3 intentos por correo. Si el servidor se reinicia entre intentos, ese correo se pierde: no hay cola
 *   en la base. En el registro queda `correo.fallo` con el código del error, nunca la dirección.
 * - Un correo por destinatario: nadie ve a quién más le llegó.
 */

export type Adjunto = { nombre: string; tipo: string; contenido: string };
export type Correo = { para: string; asunto: string; texto: string; html: string; adjuntos?: Adjunto[] };
export type Transporte = { enviar: (correo: Correo, remitente: string) => Promise<void> };

type Estado = { config: ConfiguracionDeCorreo; transporte: Transporte | null } | { invalida: true };

let estado: Estado | null = null;
let deshacerPrueba: (() => void) | null = null;
let esperasEntreIntentos: readonly number[] = [2_000, 10_000];

function leer(): Estado {
  if (estado) return estado;
  try {
    estado = { config: loadMailEnv(), transporte: null };
  } catch (error) {
    // Al arrancar ya se avisó (`revisarCorreoAlArrancar`); aquí solo se apaga el correo.
    registrar("error", "correo.configuracion-invalida", { motivo: error instanceof Error ? error.message : String(error) });
    estado = { invalida: true };
  }
  return estado;
}

/** La dirección pública para los botones del correo, o `null` si no se configuró. */
export function urlPublica(): string | null {
  const e = leer();
  return "invalida" in e ? null : e.config.urlPublica;
}

/** Revisa la configuración al arrancar y deja dicho en el registro si el correo está listo o apagado. */
export function revisarCorreoAlArrancar(): void {
  const e = leer();
  if ("invalida" in e) return;
  registrar("info", e.config.activo ? "correo.listo" : "correo.apagado", e.config.activo ? { puerto: e.config.puerto } : {});
}

async function transporte(): Promise<{ transporte: Transporte; remitente: string } | null> {
  const e = leer();
  if ("invalida" in e || !e.config.activo) return null;
  const config = e.config;
  if (!e.transporte) {
    const nodemailer = await import("nodemailer");
    const smtp = nodemailer.createTransport({
      host: config.host,
      port: config.puerto,
      secure: config.seguro,
      requireTLS: config.exigirTls,
      ...(config.usuario && config.contrasena ? { auth: { user: config.usuario, pass: config.contrasena } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000
    });
    e.transporte = {
      enviar: async (correo, remitente) => {
        await smtp.sendMail({
          from: remitente,
          to: correo.para,
          subject: correo.asunto,
          text: correo.texto,
          html: correo.html,
          ...(correo.adjuntos?.length
            ? { attachments: correo.adjuntos.map((a) => ({ filename: a.nombre, content: a.contenido, contentType: a.tipo })) }
            : {})
        });
      }
    };
  }
  return { transporte: e.transporte, remitente: config.remitente };
}

/** ¿Se mandan correos? Sin esto, ni se arman. */
export function correoActivo(): boolean {
  const e = leer();
  return !("invalida" in e) && e.config.activo;
}

/** El código de un error de SMTP (`EAUTH`, `ECONNECTION`…) y la respuesta del servidor; nunca el mensaje, que trae direcciones. */
function codigoDeError(error: unknown): Record<string, unknown> {
  const e = error as { code?: unknown; responseCode?: unknown } | null;
  return {
    codigo: typeof e?.code === "string" ? e.code : error instanceof Error ? error.name : "desconocido",
    ...(typeof e?.responseCode === "number" ? { respuesta: e.responseCode } : {})
  };
}

const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

async function enviarConReintentos(correo: Correo, contexto: Record<string, unknown>): Promise<boolean> {
  const t = await transporte();
  if (!t) return false;
  for (let intento = 1; ; intento++) {
    try {
      await t.transporte.enviar(correo, t.remitente);
      registrar("info", "correo.enviado", { ...contexto, intento });
      return true;
    } catch (error) {
      const espera = esperasEntreIntentos[intento - 1];
      if (espera === undefined) {
        registrar("error", "correo.fallo", { ...contexto, intentos: intento, ...codigoDeError(error) });
        return false;
      }
      await dormir(espera);
    }
  }
}

const pendientes = new Set<Promise<void>>();

/**
 * Arma y manda unos correos sin que nadie los espere. `armar` corre ya en segundo plano (lee la base de nuevo,
 * con lo recién guardado). `contexto` va al registro (qué aviso y de qué; no `evento`, que es del registro), nunca direcciones.
 */
export function enviarEnSegundoPlano(armar: () => Promise<Correo[]>, contexto: Record<string, unknown>): void {
  if (!correoActivo()) return;
  const tarea: Promise<void> = (async () => {
    const correos = await armar();
    for (const correo of correos) await enviarConReintentos(correo, contexto);
  })()
    .catch((error: unknown) => registrar("error", "correo.fallo", { ...contexto, etapa: "armar", ...codigoDeError(error) }))
    .finally(() => pendientes.delete(tarea));
  pendientes.add(tarea);
}

/** Para las pruebas y para apagar con calma: espera a que salgan los correos en curso. */
export async function esperarCorreosPendientes(): Promise<void> {
  while (pendientes.size > 0) await Promise.allSettled([...pendientes]);
}

/**
 * Pruebas: un transporte en memoria en lugar de SMTP, sin esperas entre intentos. Devuelve con qué volver
 * a dejarlo como estaba.
 */
export function usarTransporteDePrueba(prueba: Transporte, remitente = "BAM NEXUS <citas@bam.prueba>"): () => void {
  deshacerPrueba?.();
  const anterior = { estado, esperas: esperasEntreIntentos };
  const config = { activo: true, urlPublica: "https://nexus.bam.prueba", host: "memoria", puerto: 0, seguro: false, exigirTls: false, usuario: null, contrasena: null, remitente } as const;
  estado = { config, transporte: prueba };
  esperasEntreIntentos = [0, 0];
  deshacerPrueba = () => {
    estado = anterior.estado;
    esperasEntreIntentos = anterior.esperas;
    deshacerPrueba = null;
  };
  return deshacerPrueba;
}
