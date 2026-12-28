# BAM NEXUS · Fase 1: auditoría UX

Fecha: 23 de diciembre de 2026. Sin cambios de código.

**Alcance:** 52 capturas en 375 y 1440 px, con los cuatro roles, sobre `next start` y la base de pruebas. Más lectura de código para las cifras, los estados y los componentes.

**Límites:** son 10 pedidos creados el mismo día, así que no sirve para juzgar densidad ni tendencias. No hubo prueba con personas usuarias, lector de pantalla ni teléfono físico, y no se evaluaron a fondo los estados de error ni el modo sin conexión.

---

## 1. Veredicto frente al objetivo de 5 segundos

| Pregunta | Hoy | Por qué |
| :--- | :--- | :--- |
| ¿Qué urge? | A medias | La frase del saludo lo dice; las cifras lo esconden. «4 vencidos» es la nota pequeña de «Vencen esta semana 2». |
| ¿Cómo va la semana? | No | No hay avance semanal: ni entregados contra comprometidos ni recibidos contra cerrados. |
| ¿Cuál es mi siguiente acción? | En 1440 px sí; en 375 px no | En teléfono la primera pantalla no muestra ningún pedido: la lista empieza en y=787, bajo la barra inferior. |

Capturas: [375 px](capturas/01-admin-inicio-primer-vistazo-375.jpg) · [1440 px](capturas/01-admin-inicio-primer-vistazo-1440.jpg)

Lo que empuja la lista hacia abajo: la tarjeta «Primeros pasos», el saludo (300 px en teléfono, 256 en escritorio) y las cuatro cifras. Más abajo, el mosaico por departamento y «Módulos del nexo» repiten el menú; Inicio mide 3559 px en teléfono.

---

## 2. Defectos encontrados

Severidad de Nielsen: 4 crítico, 3 mayor, 2 menor, 1 cosmético.

| # | Sev. | Defecto | Evidencia |
| :-- | :-: | :--- | :--- |
| D1 | 4 | **Regresión mía del turno anterior:** en teléfono, las pestañas de «Mis pedidos» (portada del cliente) y de «Citas con clientes» se enciman y cortan sus números. Lo causa `.content button { min-width: 44px }` en `nexus.css`. Comprobado: sin esa regla caben completas. | [cliente](capturas/40-cliente-mis-pedidos-375.jpg) · [citas](capturas/05-admin-citas-375.jpg) |
| D2 | 3 | **La cifra no coincide con su destino.** «Nuevos hoy 10» abre los 2 por revisar; «En curso 5» abre los 4 sin asignar, y esos 4 cuentan todo lo abierto, no solo lo que está en curso. | [Inicio](capturas/01-admin-inicio-1440.jpg), `InicioNexo.tsx` |
| D3 | 3 | **No hay forma de ver la lista de vencidos.** La bandeja no tiene ese filtro; «Más de 7 días» mide antigüedad, no vencimiento. | `incidencias-filtros.ts` |
| D4 | 3 | **«Vencidos» incluye lo que ya espera al cliente.** De los 4, uno está en revisión y la lista de Inicio solo enseña 3. | BAM-0003 |
| D5 | 3 | **Archivar borra la fecha de entrega.** Pasar de «Entregado» a «Archivado» sobrescribe `closed_at`. Falsearía el % a tiempo y los días de cierre. | `api/incidencias/[id]/route.ts:269`, `admin-incidencias/actions.ts:46` |
| D6 | 3 | **Vencido solo por color.** En la bandeja, «Fecha compromiso» cambia de ámbar a rojo sin texto ni icono distinto. | `TarjetaIncidencia.tsx:88` |
| D7 | 3 | **Usuarios en teléfono:** la tabla mide 912 px en 293 visibles; rol y acciones quedan fuera. | [captura](capturas/11-admin-usuarios-375.jpg) |
| D8 | 3 | **El cajón «Más» no es un diálogo:** no recibe el foco, no cierra con Escape y no se anuncia. | [captura](capturas/17-menu-cajon-375.jpg) |
| D9 | 2 | La etiqueta «hoy» de cada pedido es su fecha de alta, pero se lee como «vence hoy». | [bandeja](capturas/02-admin-bandeja-1440.jpg) |
| D10 | 2 | Con un filtro activo, el encabezado sigue diciendo «8 pedidos abiertos» aunque la lista tenga 2. | bandeja `?por_aceptar=1` |
| D11 | 2 | El botón «+» flotante tapa cifras, pestañas y botones en teléfono. | [Inicio](capturas/01-admin-inicio-primer-vistazo-375.jpg), [Directorio](capturas/07-admin-directorio-375.jpg) |
| D12 | 2 | No existe enlace para saltar al contenido. | — |
| D13 | 2 | 137 textos usan 9 a 11 px. | clases `text-[9px]` a `text-[11px]` |

---

## 3. Heurísticas de Nielsen

| Heurística | Nota (0 a 4) | Lo principal |
| :--- | :-: | :--- |
| 1. Visibilidad del estado | 2 | Sin avance semanal; D6, D10. Solo 4 rutas tienen esqueleto de carga. |
| 2. Lenguaje del mundo real | 3 | Conviven «ticket» y «pedido». Quedan «en campo», «padrón», «municipios» y «hora de Jalisco» del sistema anterior. D9. |
| 3. Control y libertad | 2 | D8. 14 confirmaciones con `confirm()` nativo; no hay deshacer. |
| 4. Consistencia | 2 | Seis formas distintas de dibujar una cifra y al menos seis de pestañas. D2. |
| 5. Prevención de errores | 2 | D5. Los formularios validan bien y no duplican al doble clic. |
| 6. Reconocer antes que recordar | 3 | Las filas muestran folio, prioridad, estado y responsable. No hay buscador global. |
| 7. Eficiencia | 1 | Ctrl+K no hace nada, no hay atajos ni asignación en lote. D3. |
| 8. Diseño mínimo | 2 | Saludo, mosaico y módulos compiten con lo urgente. D11. |
| 9. Recuperarse de errores | 3 | Hay pantallas de error por sección; no las probé a fondo. |
| 10. Ayuda | 3 | «Primeros pasos», ayudas contextuales y «Reportar un problema». |

**Total: 23 de 40.** Es una valoración mía, útil para comparar antes y después, no una medición.

**Lo que conviene conservar:** el seguimiento de cuatro pasos del portal del cliente, las acciones directas en cada pedido de la bandeja («Aceptar», «Asignar», «Enviar a revisión»), la ficha del pedido y los formularios con cola sin conexión.

---

## 4. Inventario de componentes

| Patrón | Hoy | Para la fase 3 |
| :--- | :--- | :--- |
| Botón | 225 `<button>`; la clase común `nx-boton` se usa 8 veces | Un componente con variantes y todos sus estados |
| Cifra (KPI) | Inicio, Bandeja, Perfil, Usuarios, Problemas y Análisis, cada uno a su manera | `KpiCard` |
| Pestañas y filtros | Bandeja, Citas, Mis pedidos, Agenda, Análisis, Equipos | `SegmentedControl` |
| Modal y hoja | 12 archivos arman el suyo; `HojaInferior` en 4; `role="dialog"` en 7 | Un solo diálogo/hoja con foco y Escape |
| Buscador con lista | `PredictiveCombobox` y `SelectorBuscable` | Uno |
| Chips de estado y prioridad | `nexus/Chips` más variantes sueltas | `nexus/Chips` |
| Carga, vacío, error | 4 `loading.tsx`, `EsqueletoDeCarga`, `PantallaDeError` | Los tres estados por bloque de datos |
| Navegación | `AppShell`, `BarraOculta`, `QuickCreateFab` | Se conservan; se añade `CommandPalette` |

### Deuda de estilos (fase 2)

- 5 hojas CSS con 232 `!important`; 149 están en `workspace-design.css`.
- 81 colores hexadecimales distintos en CSS y 70 en TSX (192 usos).
- Tres paletas paralelas: `--bam-*`, `--nx-*` y `bam.*` de Tailwind.
- Palanca útil: los radios `rounded-lg` a `rounded-3xl` ya se redefinen en `tailwind.config.ts`, así que 12 y 20 px se cambian en un solo lugar.

---

## 5. El encargo contra los datos

| Pedido | ¿Se puede? | Condición |
| :--- | :--- | :--- |
| Anillo «Entregas de la semana» | Sí | La fecha compromiso es opcional; sin ella el pedido no entra. |
| Sparklines | Solo recibidos y cerrados | «En curso», «Con el cliente» y «Vencidos» no guardan historia. |
| % a tiempo y mediana de cierre | Sí | Leer la entrega de `activity_history`, no de `closed_at` (D5). No requiere migración. Los pedidos sin registro de entrega se excluyen y se dice cuántos. |
| Barras recibidos contra cerrados | Sí | — |
| Carga por departamento y estado | Sí | — |
| Ranking y dona de clientes | Sí | Por la cuenta cliente del pedido; los internos van como «Sin cliente». |
| Agenda con citas y vencimientos | Sí | — |
| Command palette | Sí | Ya hay consultas por `POST` para pedidos y directorio; falta revisar la del rol cliente. |
| KPI totalmente clicable | Requiere trabajo | Filtros nuevos en la bandeja: vencidos, vence hoy y en revisión. |

---

## 6. El encargo contra las reglas y decisiones previas

### Ajustes técnicos que propongo aplicar

| El encargo pide | Problema medido | Ajuste |
| :--- | :--- | :--- |
| Barra superior de vidrio al 80 % | Con un bloque oscuro debajo, el texto secundario queda en 4.38:1 | 90 % (5.46:1) |
| Flama para gráficas | 2.71:1 sobre blanco; el mínimo para gráficos es 3:1 | Etiqueta directa y borde, o la flama oscura `#9F4C04` (5.98:1) en series que se leen por color |
| Sobre rojo, solo blanco | Correcto: dorado sobre rojo da 2.99:1 | El anillo del hero va en blanco |

La barra lateral en noche al 85 % sí pasa: arena 8.15:1 y blanco 10.66:1 en el peor caso.

### Decisiones que son tuyas

| # | Decisión | Mi recomendación |
| :-- | :--- | :--- |
| 1 | **Menú lateral.** El encargo pide colapsable de 264 a 76 px; antes elegiste la barra escondida con pestaña y botón para fijar. | 264 ↔ 76: un carril de iconos que se despliega al acercar el cursor y se puede fijar. Conserva tu idea y no esconde la navegación. |
| 2 | **Voces del Identity Book.** El encargo pide Century Gothic en display, Figtree en interfaz y sentence case. Hoy hay títulos en mayúsculas cursivas, saludo en Billion Dreams, cifras en Omaewamo y llama a rayas. | Seguir el encargo dentro del panel y dejar la script y la llama solo en el acceso. |
| 3 | **Qué es «a tiempo».** Contar contra la fecha en que BAM envió a revisión o contra la aprobación del cliente. | Envío a revisión, contando solo pedidos que terminaron entregados: la demora del cliente no penaliza a BAM. |
| 4 | **La fecha compromiso puede ser del cliente.** Su «fecha ideal de entrega» se guarda como compromiso y luego se le muestra como «Entrega estimada». | Contarla por ahora y rotular la métrica «contra la fecha del pedido»; separarlas pediría una migración aditiva. |

---

## 7. Qué sigue

La fase 2 (tokens, material, tipografía y radios) necesita las decisiones 1 y 2. Las 3 y 4 pueden esperar a la fase 5.

D1 es un error en lo que entregué antes, en la portada del cliente; conviene corregirlo ya, sin esperar a las fases. D5 debe resolverse antes de la fase 6.

Los documentos también están atrasados: `MAPA_DE_PANTALLAS.md` todavía dice que Análisis es de «administración y dirección» y describe pantallas retiradas.

---

## 8. Capturas

Carpeta [`capturas/`](capturas/). Prefijos: `00` acceso, `01` a `17` administración, `20` PM, `30` especialista, `40` a `44` cliente. Cada pantalla en `-375` y `-1440`.
