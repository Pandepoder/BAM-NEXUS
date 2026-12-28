import { registrarError } from "./registro";

export type Resultado<T> = { ok: true; datos: T } | { ok: false };

/** Una consulta que falla deja sin datos a su bloque, no a la pantalla. */
export function intentar<T>(bloque: string, consulta: Promise<T>): Promise<Resultado<T>> {
  return consulta.then(
    (datos) => ({ ok: true as const, datos }),
    (error: unknown) => {
      registrarError(`No se pudo leer «${bloque}»`, error);
      return { ok: false as const };
    }
  );
}
