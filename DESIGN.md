# Sistema de diseño de BAM NEXUS

Fuente de la identidad: **BAM Identity Book** (diciembre de 2026). Los valores del panel viven en un solo archivo, [`apps/web/app/tokens.css`](apps/web/app/tokens.css); este documento explica para qué se usan.

## Tokens

Tres niveles en `tokens.css`:

1. **Primitivos** (`--bam-*`, `--neutro-*`): los valores, como canales «R G B».
2. **Semánticos** (`--action-primary`, `--surface-nav`, `--text-primary`, `--status-*`, `--data-*`, `--shadow-*`…): para qué se usa cada valor. **Las hojas de estilo leen estos.**
3. **De componente** (`--card-*`, `--control-*`, `--glass-*`, `--modal-*`): las piezas.

`globals.css`, `workspace-design.css`, `nexus.css` y `scroll.css` no escriben colores sueltos (`tests/unit/tokens.test.ts` lo comprueba). `tailwind.config.ts` apunta a las mismas variables. Las páginas de acceso (`publico.css`) conservan sus propios valores.

## Color

| Primitivo | HEX | Papel en el panel |
| :--- | :--- | :--- |
| Petróleo | `#0C3148` | `--text-primary`, acciones secundarias, saludo |
| Noche | `#071F2E` | `--surface-nav`: barra lateral y cajón del teléfono |
| Rojo | `#D72828` | `--action-primary`; encima, solo blanco |
| Flama | `#F07F12` | Gráficas y datos (`--data-2`); nunca texto sobre claro |
| Dorado | `#FBBF48` | `--highlight`, solo sobre oscuro |
| Arena | `#EAE2B7` | Elemento activo del menú y texto sobre oscuro |
| Papel | `#F7F5EF` | `--surface-page` |

Proporción aproximada: 70 neutros, 20 petróleo y noche, 10 rojo y acentos. En `tailwind.config.ts`, `slate` y `gray` son una rampa de papel a petróleo y `white` es blanco.

- Todo texto cumple 4.5:1, también en el peor caso detrás del vidrio.
- El estado nunca depende solo del color: siempre icono o texto.
- La flama pura no llega a 3:1 sobre claro: una serie de gráfica que se distinga por color lleva etiqueta directa y borde, o `--data-2-strong`.
- El aro de foco es flama honda sobre claro, dorado sobre oscuro y blanco sobre rojo. Lo decide el fondo, no la pieza: una superficie oscura fija `--aro` y todo lo de dentro lo hereda. `--aro-lejos` lo mete hacia dentro donde no cabe por fuera (menú, segmentado). Ningún campo ni botón lo quita con `outline: none`.

## Elevación y material

| Nivel | Qué es | Cómo se ve |
| :--- | :--- | :--- |
| `z0` | Malla de color fija (`.nx-malla`) | Los cinco HEX de BAM en tres capas de degradados radiales sobre papel (`--malla-fondo`, `--malla-medio`, `--malla-frente`) |
| `z1` | Tarjetas de vidrio | Blanco al 40 % con brillo en diagonal, filo de luz, `blur(18px) saturate(1.5)` y sombra teñida (`--card-*`) |
| `z2` | Armazón de vidrio | Menú: noche al 85 %. Barras superior e inferior: papel al 90 %. `blur(16px)` y filo de luz |
| `z3` | Modales, hojas, avisos | `--shadow-3`; capas 110 (modal) y 1200 (aviso) |

Con `prefers-reduced-transparency`, o sin `backdrop-filter`, todo pasa a sólido y la malla se apaga. La barra superior va al 90 % y no al 80 % porque sobre contenido oscuro el texto secundario no pasaba AA.

Reglas de la malla y del vidrio:

- Sobre la malla va texto suelto: `tests/unit/tokens.test.ts` calcula la mezcla de las tres capas, con el scroll, y exige 4.5:1 en su punto más oscuro. Si subes un color y falla, baja ese o sepáralo de los demás.
- **Vidrio teñido** para lo que ya tenía color: portada (`--card-tinte-rojo`), encabezados oscuros (`--card-tinte-petroleo`) y aviso de entrega (`--card-tinte-dorado`). Los recuadros dentro de una tarjeta usan `--hueco-*`, sin desenfoque propio.
- El desenfoque crea una capa propia que atraparía una ventana (`fixed`) o un menú: se quita solo en la tarjeta que los contiene, y no se usa en listas ni en una tarjeta dentro de otra.
- Ventanas, menús flotantes y avisos son sólidos: tapan lo que tienen detrás. Si una ventana nace dentro de una tarjeta, va en un portal (ver «Teclado y foco»).

Las tarjetas escritas con utilidades (`bg-white rounded-2xl …`) toman el mismo vidrio en `piezas.css`; las que llevan un borde de color con significado lo conservan.

## Modo oscuro

Lo enciende el interruptor «Modo oscuro», lo último del menú lateral y del cajón de «Más». Se recuerda en ese equipo (cookie `bam_tema`, que lee el servidor para no cargar primero en claro) y solo alcanza al panel: el acceso, las páginas públicas y la etiqueta QR que se imprime siguen en claro.

- **Malla:** manda `#0C3148`, sobre un petróleo casi negro. Rojo, flama, dorado y arena quedan como brasas. `tests/unit/tokens.test.ts` exige que sea el color dominante y que el texto pase 4.5:1 en el punto más claro.
- **Dónde se cambia:** un solo bloque en `tokens.css` (`:root:has(.shell[data-tema="oscuro"])`). Los tonos de Tailwind (`red-700`, `blue-50`…) tienen su versión oscura en `tailwind.config.ts`, distinta si se usan de texto, de fondo o de borde.
- **Al escribir pantallas:** nada de colores sueltos. Texto con `--text-primary` o `--text-muted`; sobre arena o blanco fijo, `--text-on-light`; blanco translúcido sobre un encabezado oscuro, `bg-luz/10` y no `bg-white/10`.
- **Las pastillas de estado, prioridad y departamento** conservan su fondo claro en los dos modos: su color significa lo mismo siempre.

## Forma y espacio

- Radios: **20 px** tarjetas (`rounded-2xl`, `rounded-3xl`), **12 px** controles (`rounded-md` a `rounded-xl`), píldora en chips y avatares.
- Espacio en base 8, con 4 para ajustes.

## Tipografía

Una sola letra: **Century Gothic**. Solo tiene dos pesos, así que cada escalón se hace con tamaño **y** peso.

| Nivel | Tamaño | Peso | Dónde |
| :--- | :--- | :--- | :--- |
| Saludo y cifra principal | 36 (24 el saludo en teléfono) | Negrita | Portadas de Inicio y Mis pedidos, indicadores |
| 1 · Pantalla | 30 (unos 22 en teléfono) | Negrita | Nombre de la pantalla en la barra |
| 2 · Sección | 24 | Negrita | `.nx-titular-doble`, ficha de pedido, persona o equipo |
| 3 · Tarjeta o ventana | 20 | Negrita | `h2`, `.nx-titulo` |
| 4 · Apartado | 18 | Negrita | `h2` o `.nx-titulo` con `text-sm` o `text-xs` |
| Subtítulo | 18 a 14 | Normal | La frase bajo un título; el nombre de un indicador |
| Lo que manda | 15 o 14 | Negrita | Nombres (`.nx-nombre`), botones, vencimientos, prioridad alta o urgente, etiquetas de campo |
| Lectura | 15 o 14 | Normal | Descripciones, valores de los campos, menú |
| Apoyo | 14 o 12, `--text-muted` | Normal | Fechas, ayudas, responsable; las pastillas de estado y área van a 12, normal, con su color |

- `font-medium` y `font-semibold` salen normales: si algo manda, `font-bold`; si no, normal. Si en una pantalla todo va en negrita, nada destaca. Junto a una cifra en negrita, su nombre va normal.
- Es una letra ancha: los títulos de 24 px o más llevan `letter-spacing: -0.025em`; los de 18 y 20, `-0.01em`. El texto corrido no se toca.
- Escala: **36, 24, 18, 15, 14 y 12 px** (`--text-*`; en Tailwind, `text-xs` a `text-5xl`). 30 y 20 son solo de títulos. Nada por debajo de 12. En teléfono los campos miden 16 px para que iOS no haga zoom.
- Cifras tabulares en todo el panel. **Frases en minúscula normal**, sin antetítulos.
- **Billion Dreams no se usa:** BAM no tiene su licencia. El lema del acceso también se escribe en Century Gothic.
- **Pendiente de confirmar:** la licencia de Century Gothic para servirla en la web.

## Marca

- Dentro de Nexus va **la firma «Bam» con la llama** (`/brand/bam-firma-arena.svg`, arena `#EAE2B7`): en el acceso a **104 px de alto como mínimo**, en la barra lateral a 76 px y en el menú del teléfono a 72 px. Sobre claro, `bam-firma-rojo.svg`.
- En la pantalla de carga va en dos capas (`bam-firma-fuego.svg` y `bam-firma-letras.svg`): arde la llama y las letras no se mueven. El icono de la pestaña conserva la llama sola, porque a ese tamaño las letras no se leen.
- No se deforma, gira ni recolorea. Sobre claro va en rojo; sobre noche, en arena.
- El lema va escrito en Century Gothic, con «servir» y «vivir» en negrita, solo en las pantallas de acceso.

## Fotografía

- La del Identity Book (Pexels), en `/brand/fotos/`, siempre con velo petróleo bajo el texto. Nunca entregables reales de clientes.
- Una por área: Diseño, Marketing, Multimedia, Programación y Soporte IT. **La de Soporte IT es provisional** (una textura de luz): falta una foto del área.
- Portada del portal del cliente: `portada.webp`. Acceso: sin fotografía; lleva la fogata (`components/Fogata.tsx`): lenguas con el contorno de la llama del logotipo en rojo, naranja y dorado, un resplandor y brasas. En el teléfono, solo resplandor y brasas. Tiene botón de pausa y con «reducir movimiento» se queda quieta.
- **Pendiente de confirmar:** que la licencia de cada fotografía cubra este uso.

## Composición

- **Un título por pantalla:** lo pone la barra superior. El `h1` de la página queda para lector de pantalla y debajo va `.nx-encabezado` (una frase y las acciones).
- La portada (`components/nexus/Saludo.tsx`) solo en Mis pedidos, con fotografía. Inicio usa `TarjetaHero`.
- **Inicio** (`.nx-inicio`): doce columnas, 24 px entre tarjetas y 1400 px de ancho máximo. Portada 8 y agenda 4; cuatro cifras de 3; la lista 8 y el pulso 4. En teléfono, una columna con la lista antes que las cifras. Todo número que se toca abre una lista con ese mismo número.
- **Análisis** (`.nx-analisis`): la misma rejilla. Pestañas y periodo en un renglón; cuatro cifras de 3; barras 7 y carga 5. En Clientes, lista 8 y reparto 4.
- **Título de sección** (`.nx-titular-doble`): 24 px en negrita.
- **Mosaico de áreas** (`components/nexus/MosaicoDepartamentos.tsx`): una tesela grande y cuatro medianas; dos columnas en teléfono. Solo en el portal: cada tesela abre un pedido del área.
- En el portal, los pedidos van antes que el mosaico: primero el seguimiento. Sin pedidos, el mosaico es la pantalla.
- Sin franjas laterales de color y sin degradados en texto. En los botones, solo el tinte del relieve.
- Una sola acción roja por zona; la navegación («Abrir») va como enlace, separada de las decisiones.

## Componentes

Un patrón por problema. Viven en `apps/web/src/components/ui/` (las pastillas, en `components/nexus/Chips.tsx`) y sus estilos en `app/piezas.css`, que solo lee tokens. Antes de escribir una tarjeta, un filtro o un aviso en una pantalla, usa la pieza.

| Pieza | Para qué | Reglas |
|---|---|---|
| `Boton`, `BotonEnlace` | Acciones | Variantes `primario` (rojo, una por zona), `secundario`, `contorno`, `fantasma`, `peligro`, `claro` (sobre petróleo), `sobre-rojo`. `cargando` bloquea y anuncia. |
| `ChipEstado`, `ChipPrioridad`, `ChipCategoria` | Estado, prioridad y área | Estado y prioridad llevan icono y texto. |
| `Segmentado` | Elegir una entre pocas | Filtro (`aria-pressed`) o pestañas (`pestanas`, con flechas). No encoge texto: se desliza. |
| `SegmentadoDeEnlaces` | Lo mismo, cuando elegir cambia la dirección | Son enlaces (`aria-current`): «atrás» vuelve a lo anterior. |
| `Panel`, `ReintentarBloque` | Un bloque de datos con título, y su error | Cada bloque falla y se reintenta solo. |
| `Esqueleto`, `Vacio`, `ErrorDeBloque` | Cargando, sin datos, fallo | El esqueleto tiene la forma de lo que viene; el vacío propone el siguiente paso; el error, reintentar. |
| `TarjetaKpi` | Una cifra con contexto | Con `href`, toda la tarjeta es el enlace. `serie` solo con historial real. Sin con qué calcularla, una raya y nunca un cero. |
| `FilaDePedido` | Un pedido en una lista | Folio, prioridad, estado, título, cliente, responsable y fecha. |
| `FechaDeEntrega` | La fecha comprometida | Vencida o próxima: palabras e icono, no solo color. |
| `TarjetaCliente` | Un cliente de un vistazo | Abiertos, vencidos y próxima entrega. `medida` añade la barra cuando va en una lista de más a menos. |
| `TarjetaHero` + `AnilloDeProgreso` | La portada del día | Sobre rojo, texto en blanco. El anillo se dibuja una vez. |
| `TarjetaAgenda` | El día | Fecha grande, citas y vencimientos. |

### Botones neumórficos (`app/botones.css`)

Relieve de sombras suaves, con la luz arriba a la izquierda (`--neu-*`). Tres materiales: claro (papel), de color (rojo, petróleo, verde) y sobre oscuro, donde la luz baja y la sombra sube.

| Estado | Cómo se ve |
|---|---|
| Reposo | Elevado, con un filo de 1 px |
| Al pasar | La sombra crece; no se mueve |
| Presionado | Hundido (`inset`) y `scale(0.98)` |
| Elegido | Hundido o en petróleo dentro de su canal; nunca solo por la sombra |
| Deshabilitado | Plano y atenuado |

La sombra no carga con el contraste: el texto cumple AA, el aro de foco no cambia y con colores forzados aparece un borde. El tinte de los botones de color solo oscurece. Los enlaces de texto, las filas que se tocan enteras y las opciones de una lista no llevan relieve.

**Estados** de lo que se toca: normal, al pasar (150 ms, solo puntero fino), foco visible, presionado (`scale(0.98)`), elegido y deshabilitado. Las entradas en lista (`nx-escalonada`) duran 220 ms con escalón de 40 ms. Todo se apaga con «reducir movimiento».

**Catálogo**: con `CATALOGO_DE_COMPONENTES=1`, `/catalogo-de-componentes` enseña cada pieza y sus estados con datos de ejemplo (pide sesión; sin la variable responde 404).

## Gráficas

- Un solo eje. Barras delgadas con la punta redondeada (4 px) y 2 px entre una y otra; sin animación de trazo.
- El color es de la serie o del cliente, no de su lugar: filtrar no repinta. Orden: petróleo, flama, acero (`--data-3`) y flama honda; «Otros», en gris (`--data-rest`). Los cuatro se distinguen entre sí con daltonismo (ΔE 16 o más).
- La flama y el gris llevan contorno, porque solos no llegan a 3:1. La letra va en tinta, nunca en el color de la serie.
- Toda gráfica tiene leyenda y los mismos números escritos: en la lista o en «Ver los números».
- Los colores de estado no se apilan: «En proceso» y «En revisión» no se distinguen con daltonismo. Se agrupan en tres etapas y el estado exacto va escrito.

## Menú lateral

Desde 768 px es un **riel de iconos** de 76 px, siempre a la vista, con la llama, los iconos y sus pendientes (`packages/ui/RielDelMenu.tsx`). Al poner el cursor encima (100 ms de pausa) se despliega a 264 px en 260 ms y **empuja** el panel; al salir se recoge en 180 ms, tras 220 ms de margen.

- El panel se desplaza con su mismo ancho: mientras el menú está abierto, su borde derecho sale de la ventana. Así el texto no se reacomoda ni las gráficas se vuelven a dibujar.
- Los iconos no se mueven entre un estado y otro; las etiquetas aparecen escalonadas (30 ms).
- Dónde estás: bloque de arena, barra roja e icono en tinta, y `aria-current`.
- Con teclado se abre al entrar, sin animación, y se cierra con Escape sin perder el foco. Con el dedo, cada icono navega y el botón de fijar lo despliega.
- «Fijar menú» lo deja abierto y ajusta el panel al ancho que queda; se recuerda en ese equipo (cookie `bam_menu_fijo`). En el teléfono siguen la barra de abajo y el cajón de «Más».
- De arriba abajo: llama, «Buscar», los grupos del menú y la ficha de quien usa el sistema (foto o iniciales, nombre y rol), que lleva a «Mi perfil». La ficha vive aquí y no en la barra superior: un solo lugar. Con menos de 800 px de alto se compacta el espacio, no las letras.

## Barra superior

Papel de vidrio al 90 %, fija al deslizar. Solo dos cosas: a la izquierda, dónde estás (el título sobre su barra roja); a la derecha, cómo ir a otra parte (el buscador). En el teléfono, el buscador es un botón redondo de 44 px junto a la foto.

- `.nx-buscar` parece un campo hundido pero es un botón: abre el buscador. Dice qué encuentra esa persona («pantallas, pedidos o contactos», o sin contactos si no abre el Directorio) y su tecla, que se oculta con el dedo.

## Buscador (Ctrl+K)

`src/components/BuscadorDelNexo.tsx`. Se abre con Ctrl+K (⌘K en Mac), desde el riel, la barra superior o el teléfono. Es un `<dialog>` nativo: atrapa el foco, cierra con Escape, con la «✕» o tocando fuera, y devuelve el foco.

- **Qué encuentra:** las pantallas del menú de esa persona (se filtran al instante) y, desde dos letras, hasta seis pedidos y seis contactos de su alcance (`POST /api/buscar`). Lo escrito va en el cuerpo, nunca en la dirección, y se olvida al cerrar.
- **Teclado:** el foco se queda en el campo; las flechas mueven la marca y dan la vuelta, Enter abre y Ctrl+Enter abre en otra pestaña. Las pantallas van primero para que la marca no salte cuando llega lo del servidor. Mientras llega, solo queda a la vista lo que también coincide con lo nuevo.
- **La marca** es la misma del menú: arena, barra roja e icono en tinta. El estado de un pedido lleva icono y palabra.
- **Estados:** silueta de la lista (solo si tarda más de 160 ms), vacío con «Borrar y buscar otra cosa», y error con «Reintentar» sin quitar las pantallas.
- **Superficie:** sólida, 640 px y un velo de noche. En el teléfono ocupa la pantalla desde arriba y no como hoja inferior, para que el teclado no tape los resultados; el campo mide 16 px para que el iPhone no acerque la página.
- **Movimiento:** con el teclado, ninguno. Con cursor o dedo, 180 ms de opacidad y escala desde 0.98.
- No se abre sobre otra ventana: irse a otra pantalla perdería lo que se está llenando.

## Teclado y foco

- **Saltar al contenido** es el primer Tab de cada pantalla (`.nx-saltar`, `#contenido`).
- **Toda ventana** lleva `role="dialog"`, `aria-modal`, un nombre y `<GuardaFoco alCerrar>` (`packages/ui/GuardaFoco.tsx`) como primer hijo: el foco entra, no sale con Tab, Escape cierra y vuelve a quien la abrió. Lo exige `tests/unit/ventanas.test.ts`.
- **Lo que se toca y no es `<button>`** (miniaturas, zona de soltar archivos) usa `comoBoton()` (`src/lib/como-boton.ts`). Lo exige la misma prueba.
- **Si el botón pulsado desaparece** («Reintentar», «Ver todos»), `rescatarFoco()` (`src/lib/foco.ts`) deja el foco en la zona de contenido.
- **Una ventana dentro de una tarjeta de vidrio** se dibuja con `createPortal` en `document.body`: `backdrop-filter` hace que `position: fixed` se mida contra la tarjeta.
- La página no se desplaza con animación (`scroll-behavior`): con teclado cada Tab se volvería un viaje. Un salto pedido por código usa `comoDesplazar()`.

## Movimiento

- Presionar: `scale(0.98)`, 140 ms. Entradas de menús: 180 ms con `--ease-out`.
- Teselas: la foto crece a 1.05 al pasar el cursor (300 ms) y la tesela se hunde a 0.98 al presionar.
- Al abrir una pantalla del menú, sus bloques entran escalonados: 260 ms, 16 px, 40 ms entre uno y otro y 200 ms de tope (`app/(shell)/template.tsx`). No corre al filtrar, al cambiar de pestaña ni al cerrar una ventana, y nunca bloquea el toque.
- **Paralaje:** las tres capas de la malla suben 6, 15 y 26 % de la ventana a lo largo de la página; en la portada con fotografía, la foto y el texto se quedan atrás a dos velocidades; la foto de cada tesela se desliza dentro de su marco.
- Al hacer scroll (`apps/web/app/scroll.css`, ligado al desplazamiento y reversible, sin JavaScript): línea roja de avance arriba; tarjetas, pedidos y secciones se descubren con una máscara de izquierda a derecha al asomar, y los títulos se trazan en la misma dirección un poco después; todo reversible. Solo `translate`, `scale`, `opacity` y `clip-path`. Lo que recibe el foco del teclado se muestra entero. Sin soporte del navegador o con movimiento reducido, todo se ve completo y quieto.
- **Entrada** (`entrada.css`, `EscenaDeEntrada`, `EntradaAlPanel`, `lib/entrada.ts`): al iniciar sesión el fuego sube hasta cubrir la pantalla, al bajar deja la firma encendida con «Preparando BAM NEXUS», y en el panel vuelve a subir y lo descubre. Completa, una vez al día por equipo; después, corta. Si el panel tarda, la llama sigue ardiendo. Con movimiento reducido, solo la firma y un fundido.
- Las únicas animaciones en bucle son la llama de la entrada y la fogata del acceso, que lleva botón de pausa.
- Con `prefers-reduced-motion` nada se desplaza, crece ni gira; se quedan los cambios de color y de opacidad, y lo que giraba al esperar late. Una sola regla al final de `nexus.css`, que también alcanza a las utilidades de Tailwind.
