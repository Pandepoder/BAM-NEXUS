# Fase 6 · Análisis y Clientes

**Pregunta que responde cada pestaña**

| Pestaña | Pregunta | Para quién |
| :--- | :--- | :--- |
| Pedidos | ¿Entregamos al ritmo en que nos piden, y a tiempo? | Administración y PM |
| Clientes | ¿Qué cliente necesita atención? | Administración y PM |
| Contactos | La demografía que ya existía, ahora en segundo plano | Administración y PM |

La ruta (`/analytics`), el nombre del menú y los permisos no cambian. La pestaña y el periodo van en la dirección (`?vista=clientes`, `?periodo=4`), así que se pueden guardar y volver atrás.

## Composición

```
Escritorio (12 columnas, 24 px, máximo 1400 px)
┌ Pedidos · Clientes · Contactos ┐            ┌ 4 · 12 · 26 semanas ┐
├ Recibidos ─┬ Cerrados ─┬ A tiempo ─┬ Días para entregar ─┤   3 + 3 + 3 + 3
├ Recibidos contra cerrados, por semana ──┬ Carga por departamento ┤   7 + 5
└ Cómo se mide (se abre) ─────────────────┴ (ocupa las dos filas) ─┘

┌ Pedidos · Clientes · Contactos ┐
├ Todos · Con trabajo abierto · Con vencidos ─────────────────────┤
├ Clientes, de más a menos ───────────────┬ Reparto (dona) ────────┤   8 + 4
└ N pedidos internos ─────────────────────┴────────────────────────┘
```

En teléfono, una columna y las cifras en 2 × 2.

## Qué cuenta cada cifra

El periodo son semanas completas de lunes a domingo, en hora de Ciudad de México, contando la actual.

| Cifra | Regla | Abre |
| :--- | :--- | :--- |
| Recibidos | Creados en el periodo | Esos pedidos |
| Cerrados | Los que salieron de la bandeja en el periodo: entregados, rechazados o archivados. La nota dice cuántos se entregaron | Esos pedidos |
| A tiempo | De los que tenían fecha en el periodo y ese día ya pasó: entregados a tiempo ÷ (entregados a tiempo + tarde + abiertos y vencidos) | Los que quedaron fuera de tiempo |
| Días para entregar | Mediana de días de calendario entre que llega y se entrega | Los entregados |
| Barras | Recibidos y cerrados de cada semana; suman lo mismo que las dos primeras cifras | — |
| Carga | Abiertos ahora, por departamento, en tres etapas; el texto da el estado exacto | La bandeja de ese departamento |
| Clientes | Pedidos, abiertos, vencidos y próxima entrega por cliente | Los pedidos de ese cliente |
| Dona | Cuatro clientes con más, y «Otros» | — |

- **A tiempo mide a BAM, no al cliente:** cuenta el día en que BAM envió a revisión la versión que se aprobó, no el día en que el cliente la aprobó. Un pedido que espera al cliente no entra hasta que se resuelve. Los rechazados y cancelados no entran.
- **La fecha de entrega sale del historial.** Archivar reescribe la fecha de cierre del pedido. Lo cerrado sin historial queda fuera y se dice cuántos son.
- **La fecha compromiso puede haberla puesto el cliente** al pedir; el sistema no distingue quién la puso.

## Gráficas

- **Barras:** petróleo y flama, un solo eje. Se distinguen con daltonismo (ΔE 37 en el peor caso). La flama no llega a 3:1 sobre blanco: lleva contorno, y «Ver los números» da la tabla.
- **Carga:** los cinco colores de estado no sirven apilados: «En proceso» y «En revisión» casi no se distinguen (ΔE 3.9 con daltonismo). La barra usa tres etapas y el estado exacto va escrito.
- **Dona:** cada cliente conserva su color al cambiar de filtro. Petróleo, flama, acero y flama honda se distinguen entre sí (ΔE 16 en el peor caso); «Otros» va en gris.

## Acabado: qué cambió al verlo con datos

| Propuesta | Quedó | Por qué |
| :--- | :--- | :--- |
| «En las 12 semanas anteriores, 0» | «Desde la semana del 9 nov» | Antes de esa fecha no había pedidos: no es una comparación |
| «Cómo se mide» a todo el ancho | Debajo de las barras | La carga es más alta y dejaba un hueco |
| Próxima entrega en su propio renglón | Al final del renglón de cifras, desde tableta | Caben más clientes a la vista |
| Sin ningún pedido, dos avisos iguales | Uno | El segundo no añadía nada |

## La prueba de cada cifra

`apps/web/tests/analisis-pedidos.test.ts`, sobre una base desechable: recibidos y periodo anterior, cerrados, a tiempo, mediana, cerrados sin historial, barras, carga, cada columna de clientes, internos y alcance (administración, PM, especialista y cuenta sin equipo). Cada una se prueba en el borde: el último segundo del domingo y el primero del lunes, reabiertos, archivados y rechazados. Además, cada número se compara con la lista que abre.

## Queda fuera

- La pestaña Contactos solo cambió de lugar. Su gráfica de crecimiento conserva dos ejes.
- Las capturas usan pedidos de ejemplo de la base de demostración.
