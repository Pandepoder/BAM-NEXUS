# Inicio · fase 5: wireframe

Fecha: 27 de diciembre de 2026. Propuesta por aprobar; la pantalla `/resumen` no ha cambiado.

Va en gris a propósito: aquí se decide qué hay, en qué orden y qué cuenta cada cifra. El color, el vidrio, los botones y el movimiento vienen después. Las cifras salen de los pedidos de la base de pruebas; la única cita está marcada como ejemplo, porque esa base no tiene citas.

Láminas: [escritorio](wireframe-escritorio.png) · [teléfono](wireframe-telefono.png) · [tableta](wireframe-tableta.png) · [estados](wireframe-estados.png) · [HTML](wireframe-inicio.html)

## Bloques

| # | Bloque | Columnas | Qué responde | A dónde lleva |
| :-: | :--- | :-: | :--- | :--- |
| 1 | Saludo, frase del día, un botón y anillo «Entregas de la semana» | 8 | Qué urge y cómo va la semana | Según el día: vencidos, lo de hoy, por aceptar o la bandeja |
| 2 | Agenda de hoy | 4 | Qué toca hoy | La cita, el pedido o la Agenda |
| 3 | Cuatro cifras | 3 cada una | Cómo está el trabajo | La bandeja con esa misma lista |
| 4 | Tu siguiente movimiento | 8 | Qué hago ahora | El pedido |
| 5 | Pulso del equipo | 4 | Quién tiene carga y qué falta repartir | La bandeja de esa persona, o los que no tienen responsable |
| 6 | Primeros pasos | 12 | Guía de quien empieza, hasta que la cierra | La guía |

**Teléfono y tableta:** 1, 4, 3, 2, 5, 6. La lista sube sobre las cifras y muestra 3 pedidos en vez de 6. En 375 px los tres caben antes de deslizar; hoy no cabe ninguno. El código sigue ese orden, así que en escritorio el tabulador pasa del saludo a la lista.

## Cómo se cuenta cada cifra

Todas se limitan a lo que puede ver quien mira. Los días y las semanas (lunes a domingo) son de Ciudad de México.

| Cifra | Regla | Cambio frente a hoy |
| :--- | :--- | :--- |
| Vencidos | Abiertos, con fecha de un día anterior a hoy, sin los que ya esperan al cliente | Hoy es una nota al pie, cuenta los que están en revisión y da por vencido lo que vence hoy en cuanto pasa la hora |
| Vence hoy | Los mismos, con fecha de hoy | Nueva |
| En curso | Aceptado, En proceso o Cambios solicitados; la nota cuenta los que no tienen responsable **dentro** de esos | Hoy la nota cuenta otro conjunto |
| Con el cliente | En revisión | Gana enlace a su lista |
| Recibidos esta semana | Creados desde el lunes. La línea va por semanas y empieza en la primera con pedidos | Sustituye a «Nuevos hoy» |
| Anillo | Entregados entre los que tienen fecha de esta semana. Fuera: rechazados, cancelados y sin fecha | Nueva |
| Pulso | Abiertos por persona y cuántos vencidos. También sale quien tiene cero | Hoy no aparece quien está libre |

- Un pedido archivado cuenta en el anillo como entregado solo si su historial registra la entrega. Si no, queda fuera del cálculo.
- El anillo mide entregados, no puntualidad. El «% a tiempo» es de Análisis (fase 6).
- «Vencidos», «En curso» y «Con el cliente» no llevan línea de tendencia: el sistema no guarda su historia.

**Orden de la lista:** vencidos, lo de hoy, urgentes y el resto por fecha. Hoy manda la prioridad, y un vencido de prioridad media queda debajo de uno alto que vence en una semana.

## Qué sale de Inicio

| Sale | Dónde queda |
| :--- | :--- |
| «Módulos del nexo» | En el menú y en el buscador (Ctrl+K), con las mismas pantallas |
| «Trabajo por departamento» | Filtro de la bandeja; la gráfica de carga llega a Análisis en la fase 6 |
| «Nuevos hoy» y «Vencen esta semana» | Los reemplazan «Recibidos esta semana», «Vencidos» y «Vence hoy» |
| Segundo botón del saludo | «Ver la agenda» pasa a la tarjeta de agenda |

## Qué implica el acabado

- Filtros nuevos en la bandeja: vencidos, vence hoy, en curso, con el cliente y recibidos esta semana. Sin ellos, las cifras no abrirían su lista.
- Cada bloque carga por separado, para que un fallo no tire toda la pantalla.
- Una prueba por cifra, incluido el alcance de cada rol.
- Sin migraciones ni cambios de permisos.

## Límites

- Con dos personas en el equipo queda un hueco bajo «Pulso del equipo» en escritorio; se llena con más gente (hasta 6).
- Inicio responde a medias «qué cliente necesita atención»: dice cuántos pedidos esperan al cliente y de quién es cada pedido. La lista por cliente es la fase 6.
- El botón «+» sigue flotando en teléfono y puede tapar algo al deslizar; el final de la página deja espacio para él.

## Acabado (27 de diciembre de 2026)

Construido sobre este wireframe. Capturas: `inicio-escritorio.png`, `inicio-tableta.png`, `inicio-telefono.png`, `inicio-carga.png`, `inicio-error.png` e `inicio-vacio.png`.

Lo que cambió respecto al dibujo:

| Wireframe | Acabado | Por qué |
| :--- | :--- | :--- |
| «Recibidos esta semana» | «Recibidos», y debajo «Esta semana; la pasada, 2» | El título largo se partía en teléfono |
| Error en cada cifra | Un solo aviso para las cuatro, con «Reintentar» | Salen de la misma lectura: fallan juntas |
| Área en cada fila | En teléfono no sale | Sin ella caben tres pedidos sin deslizar en 375 × 812 |

Cada cifra tiene su prueba en `apps/web/tests/inicio.test.ts`, que además compara el número con la lista que abre.
