/**
 * Cuando el botón que se pulsó desaparece («Reintentar», «Ver todos»), el navegador manda el foco al
 * principio de la página. Esto lo deja en la zona de contenido, o en `destino`: el siguiente Tab sigue
 * desde ahí. Si la persona ya enfocó otra cosa, no se toca.
 */
export function rescatarFoco(destino?: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    (destino?.isConnected ? destino : document.getElementById("contenido"))?.focus({ preventScroll: true });
  });
}
