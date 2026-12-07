/**
 * Las pestañas del perfil y cuál se abre con `?pestana=` (plan de auditoría de menús, fase 7). Ajustes se retiró
 * y `/settings` lleva a `/perfil?pestana=seguridad`: el nombre y la contraseña viven ahí. «Seguridad» solo existe
 * en el perfil propio, y «Agenda» no en el de un cliente; con una pestaña que no hay, se abre la primera.
 * «contactos» y «territorio» salieron en la Fase 3 del plan de limpieza: un enlace viejo abre «pedidos».
 */
export const PESTANAS_DEL_PERFIL = ["pedidos", "agenda", "seguridad"] as const;

export type PestanaDelPerfil = (typeof PESTANAS_DEL_PERFIL)[number];

const esPestana = (v: unknown): v is PestanaDelPerfil => (PESTANAS_DEL_PERFIL as readonly unknown[]).includes(v);

export function pestanaInicial(pedida: string | string[] | undefined, esPropio: boolean, conAgenda = true): PestanaDelPerfil {
  const p = Array.isArray(pedida) ? pedida[0] : pedida;
  if (!esPestana(p)) return "pedidos";
  if (p === "seguridad" && !esPropio) return "pedidos";
  if (p === "agenda" && !conAgenda) return "pedidos";
  return p;
}
