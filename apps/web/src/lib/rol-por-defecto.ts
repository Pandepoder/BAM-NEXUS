/**
 * El rol que aparece elegido al aprobar una solicitud o dar de alta una cuenta: el de menos permisos.
 * La lista llega ordenada por nombre, así que «el primero» es Administrador y nunca puede ser el que
 * queda puesto por omisión. Sin «cliente» entre los que se pueden dar, no se preselecciona ninguno.
 */
export function rolPorDefecto(roles: ReadonlyArray<Readonly<{ id: string; key: string }>>): string {
  return roles.find((rol) => rol.key === "cliente")?.id ?? "";
}
