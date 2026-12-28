"use client";

import { ChevronDown } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { SemanaDePedidos } from "@/lib/analisis-pedidos";
import { diaDeSemana } from "@/lib/analisis-textos";

const SERIES = [
  { clave: "recibidos", texto: "Recibidos", clase: "nx-serie--1" },
  { clave: "cerrados", texto: "Cerrados", clase: "nx-serie--2" }
] as const;

/** Lo que llegó y lo que salió cada semana, en un solo eje. Los mismos números están en la tabla. */
export function SemanasClient({ semanas }: Readonly<{ semanas: SemanaDePedidos[] }>) {
  const datos = semanas.map((s, i) => ({ ...s, dia: diaDeSemana(s.lunes), actual: i === semanas.length - 1 }));
  const nombre = (s: (typeof datos)[number]) => `Semana del ${s.dia}${s.actual ? " (en curso)" : ""}`;
  return (
    <>
      <ul className="nx-leyenda" aria-hidden="true">
        {SERIES.map((s) => (
          <li key={s.clave}><span className={`nx-muestra ${s.clase}`} />{s.texto}</li>
        ))}
      </ul>
      <div className="nx-grafica" role="img" aria-label="Pedidos recibidos y cerrados por semana. Los números están en la tabla.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%" accessibilityLayer={false}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="dia" tickLine={false} axisLine={false} minTickGap={12} />
            <YAxis width={28} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: "var(--surface-hover)" }}
              content={({ active, payload }) => {
                const s = active ? (payload?.[0]?.payload as (typeof datos)[number] | undefined) : undefined;
                return s ? (
                  <div className="nx-globo">
                    <p>{nombre(s)}</p>
                    {SERIES.map((x) => (
                      <p key={x.clave}><span className={`nx-muestra ${x.clase}`} /><strong>{s[x.clave]}</strong> {x.texto.toLowerCase()}</p>
                    ))}
                  </div>
                ) : null;
              }}
            />
            {SERIES.map((s) => (
              <Bar key={s.clave} dataKey={s.clave} className={s.clase} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="nx-detalle">
        <summary>Ver los números <ChevronDown size={16} aria-hidden="true" /></summary>
        <table className="nx-tabla">
          <thead>
            <tr><th scope="col">Semana del</th><th scope="col">Recibidos</th><th scope="col">Cerrados</th></tr>
          </thead>
          <tbody>
            {[...datos].reverse().map((s) => (
              <tr key={s.lunes}><th scope="row">{s.dia}{s.actual ? " (en curso)" : ""}</th><td>{s.recibidos}</td><td>{s.cerrados}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
