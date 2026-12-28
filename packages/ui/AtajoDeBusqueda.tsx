"use client";

import { useEffect, useState } from "react";

/** En una Mac el atajo es ⌘K: ahí Ctrl+K borra hasta el final del renglón. */
export const esMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** La tecla del buscador, para quien tiene teclado. El servidor no sabe cuál es: pinta la más común. */
export function AtajoDeBusqueda() {
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(esMac()), []);
  return <kbd className="nx-tecla" aria-hidden="true">{mac ? "⌘ K" : "Ctrl K"}</kbd>;
}
