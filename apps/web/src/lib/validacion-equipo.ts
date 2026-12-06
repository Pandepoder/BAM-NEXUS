import { z } from "zod";

/** Texto opcional: vacío o solo espacios cuenta como «sin dato». */
const textoOpcional = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullish());

/**
 * Datos de un equipo, al crearlo o editarlo. Al editar, todos los campos son opcionales (solo se
 * cambia lo que llega).
 */
const campos = {
  name: z.string().trim().min(1, "El equipo necesita un nombre.").max(120, "El nombre es demasiado largo."),
  leaderId: z.string().uuid("Elige a quién lidera el equipo."),
  zone: textoOpcional(120),
  municipality: textoOpcional(100),
  section: textoOpcional(20)
};

export const equipoNuevo = z.object(campos);
export const cambiosDeEquipo = z.object(campos).partial();

/** El primer motivo de rechazo, en una frase para quien llenó el formulario. */
export function motivoDeRechazo(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos del equipo.";
}

/** El nombre canónico del municipio, o null. */
export function municipioCanonico(texto: string | null | undefined): string | null {
  const limpio = texto?.trim();
  return limpio ? limpio.slice(0, 100) : null;
}
