/**
 * La entrada a BAM NEXUS: al iniciar sesión sube la fogata, se enciende la firma y el fuego descubre el panel.
 * El acceso y el panel son dos páginas distintas; una cookie que dura segundos le dice a la segunda que siga
 * donde se quedó la primera. No lleva ningún dato de la persona.
 */
export type TipoDeEntrada = "completa" | "corta";
export type Entrada = Readonly<{ tipo: TipoDeEntrada; inicio: number }>;

export const COOKIE_ENTRADA = "bam_entrada";
export const SEGUNDOS_DE_LA_COOKIE = 30;
/** Qué día se vio completa por última vez en este equipo (`localStorage`). */
export const CLAVE_DIA_DE_ENTRADA = "bam:entrada";

/** Cuánto se queda el acceso antes de pedir el panel, en ms. */
export const ESPERA_EN_EL_ACCESO: Record<TipoDeEntrada, number> = { completa: 1150, corta: 260 };
/** Desde que se pulsa entrar hasta que el fuego puede descubrir el panel: antes no se alcanza a ver la firma. */
const MINIMO_ANTES_DE_ABRIR: Record<TipoDeEntrada, number> = { completa: 1750, corta: 500 };
/** Lo que tarda el fuego en subir y bajar. Es `--paso` en `entrada.css`. */
export const PASO_DEL_FUEGO: Record<TipoDeEntrada, number> = { completa: 1100, corta: 850 };

export function escribirEntrada({ tipo, inicio }: Entrada): string {
  return `${tipo}-${inicio}`;
}

export function leerEntrada(valor: string | undefined): Entrada | null {
  const partes = /^(completa|corta)-(\d{1,16})$/.exec(valor ?? "");
  return partes ? { tipo: partes[1] as TipoDeEntrada, inicio: Number(partes[2]) } : null;
}

/** Lo que falta para abrir el panel; si el panel tardó más que el mínimo, nada. */
export function faltaParaAbrir({ tipo, inicio }: Entrada, ahora: number): number {
  const minimo = MINIMO_ANTES_DE_ABRIR[tipo];
  return Math.min(minimo, Math.max(0, inicio + minimo - ahora));
}
