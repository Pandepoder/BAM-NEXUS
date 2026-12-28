"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Lo único que se arma por código son las gráficas marcadas con `data-al-llegar`; lo ligado al scroll
 * vive en `app/scroll.css`. Sin JavaScript o pidiendo menos movimiento, `data-movimiento` no se pone
 * y las gráficas se ven completas desde el principio.
 */
export function InterfaceMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup = () => {};
    const configure = () => {
      cleanup();
      if (preference.matches) return;
      document.documentElement.setAttribute("data-movimiento", "");
      const alLlegar = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          alLlegar.unobserve(entry.target);
          entry.target.setAttribute("data-visible", "");
        });
      }, { threshold: 0.15 });
      const scan = () => {
        document.querySelectorAll("[data-al-llegar]:not([data-visible])").forEach(element => alLlegar.observe(element));
      };
      scan();
      const mutations = new MutationObserver(scan);
      mutations.observe(document.body, { childList: true, subtree: true });
      cleanup = () => {
        alLlegar.disconnect();
        mutations.disconnect();
        document.documentElement.removeAttribute("data-movimiento");
      };
    };
    configure();
    preference.addEventListener("change", configure);
    return () => { cleanup(); preference.removeEventListener("change", configure); };
  }, [pathname]);
  return null;
}
