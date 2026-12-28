import { describe, expect, it } from "vitest";

import { ACCESO_A_PANTALLAS, rolesDePantalla } from "@tonala/ui";

import type { CifrasDelInicio } from "./inicio-nexo";
import { contextoDeCifras, nombrarLibres, portadaDelDia, serieSemanal } from "./inicio-textos";

const nada = { vencidos: 0, vencenHoy: 0, porRevisar: 0, proximaFecha: null };

describe("la portada de Inicio", () => {
  it("dice lo que urge y ofrece una sola acción: la primera que toca", () => {
    expect(portadaDelDia({ ...nada, vencidos: 2, vencenHoy: 1, porRevisar: 3 })).toEqual({
      resumen: "2 pedidos vencidos, 1 vence hoy y 3 esperan tu revisión.",
      accion: { texto: "Atender los 2 vencidos", href: "/admin-incidencias?corte=vencidos" }
    });
    expect(portadaDelDia({ ...nada, vencidos: 1 })).toEqual({ resumen: "1 pedido vencido.", accion: { texto: "Atender el vencido", href: "/admin-incidencias?corte=vencidos" } });
    expect(portadaDelDia({ ...nada, vencenHoy: 4, porRevisar: 1 })).toEqual({
      resumen: "4 vencen hoy y 1 espera tu revisión.",
      accion: { texto: "Ver lo que vence hoy", href: "/admin-incidencias?corte=hoy" }
    });
    expect(portadaDelDia({ ...nada, porRevisar: 1 }).accion).toEqual({ texto: "Revisar 1 pedido", href: "/admin-incidencias?por_aceptar=1" });
  });

  it("sin nada urgente, dice qué sigue en la hora de Ciudad de México", () => {
    expect(portadaDelDia(nada)).toEqual({ resumen: "Nada vencido ni para hoy.", accion: { texto: "Abrir la bandeja", href: "/admin-incidencias" } });
    // 03:00 del 31 en UTC todavía es el 30 en México.
    expect(portadaDelDia({ ...nada, proximaFecha: "2026-12-31T03:00:00Z" }).resumen).toBe("Nada vencido ni para hoy. Lo siguiente vence el 30 de diciembre.");
  });

  it("quien abre Inicio puede abrir todo a lo que Inicio lleva", () => {
    for (const rol of ACCESO_A_PANTALLAS["/resumen"]) {
      for (const destino of ["/admin-incidencias", "/equipo", "/citas", "/reportes"] as const) expect(rolesDePantalla(destino)).toContain(rol);
    }
  });
});

describe("las cifras de Inicio", () => {
  const cifras: CifrasDelInicio = {
    vencidos: 2, diasDelMasAtrasado: 5, vencenHoy: 0, proximaFecha: null, porRevisar: 0, enCurso: 4, enCursoSinResponsable: 1, conElCliente: 2,
    recibidos: { estaSemana: 3, semanaPasada: 7, serie: [7, 3] }, entregas: { cumplidas: 0, total: 0 }
  };

  it("cada una lleva su explicación", () => {
    expect(contextoDeCifras(cifras)).toEqual({
      vencidos: "El más atrasado, hace 5 días", enCurso: "1 sin responsable", conElCliente: "Esperan su aprobación", recibidos: "Esta semana; la pasada, 7"
    });
    expect(contextoDeCifras({ ...cifras, vencidos: 1, diasDelMasAtrasado: 1 }).vencidos).toBe("Desde ayer");
    expect(contextoDeCifras({ ...cifras, vencidos: 0, diasDelMasAtrasado: null, enCurso: 0, conElCliente: 0 })).toMatchObject({
      vencidos: "Todo al día", enCurso: "Nada en marcha", conElCliente: "Nada por aprobar"
    });
  });

  it("la línea semanal empieza en la primera semana con pedidos, rellena los huecos y no pasa de 8", () => {
    expect(serieSemanal(new Map())).toEqual([0]);
    expect(serieSemanal(new Map([[-1, 2], [0, 10]]))).toEqual([2, 10]);
    expect(serieSemanal(new Map([[-3, 4], [-1, 1]]))).toEqual([4, 0, 1, 0]);
    expect(serieSemanal(new Map([[-30, 9], [-7, 1], [0, 2]]))).toEqual([1, 0, 0, 0, 0, 0, 0, 2]);
  });

  it("nombra a quien está libre sin alargarse", () => {
    expect(nombrarLibres(["Ana"])).toBe("Ana");
    expect(nombrarLibres(["Ana", "Luis"])).toBe("Ana y Luis");
    expect(nombrarLibres(["Ana", "Luis", "Eva", "Sol", "Iván"])).toBe("Ana, Luis, Eva y 2 más");
  });
});
