# Fase 7 · QA de diseño

Revisado el 27 de diciembre de 2026 sobre la compilación de producción, con los 4 roles, a 1440 y 375 px, en Chromium y con datos de ejemplo.

## Resultado

| Qué | Cómo se midió | Encontrado | Ahora |
| :--- | :--- | :--- | :--- |
| Contraste | Píxeles reales detrás de cada texto: 6,943 textos en 170 vistas | 3 textos bajo 4.5:1 en el panel y 1 en las gráficas de Contactos | 0 fallas; el más justo está en 4.55:1 |
| Contraste sin transparencia | 3,887 textos en 92 vistas, administración, especialista y cliente | — | 0 fallas; el más justo está en 4.55:1 |
| Teclado | Tab por todas las pantallas, contra lo que hay a la vista | Sin aro en los campos de la mayoría de las pantallas; aro de 2.0 a 2.5:1; sin salto al contenido | Aro visible en todo; salto al contenido |
| Ventanas | Abrir, recorrer con Tab, cerrar con Escape | 14 dejaban salir el foco; varias sin Escape | El foco entra, no sale y vuelve a su botón |
| Reducir movimiento | Animaciones activas al cargar, bajar, pasar y presionar | Botones que aún se hundían, giros y desplazamientos suaves | Nada se mueve |
| Reducir transparencia | Desenfoques y superficies en cada pantalla | Velo de las ventanas, cajón y dos barras aún con desenfoque | Todo sólido, sin malla |
| Desbordes, consola y respuestas | 4 roles, 1440 y 375 px | 0 | 0 |

El único texto por debajo de 4.5:1 es «Agregar nota» **deshabilitado** (1.9:1). La norma lo exenta.

## Errores que salieron en la revisión

| Antes | Ahora | Por qué importa |
| :--- | :--- | :--- |
| Al abrir una foto adjunta, el visor quedaba encerrado en la tarjeta | Cubre la pantalla | El vidrio de la tarjeta atrapaba la ventana. Venía del rediseño |
| Subir un archivo o abrir una foto solo se podía con el ratón | También con Enter o espacio | Sin ratón no se podía adjuntar |
| Pasar con Tab por un buscador de personas elegía a la primera | Solo elige si escribiste o usaste las flechas | Cambiaba un dato sin avisar |
| Al pulsar «Reintentar», «Ver todos» o quitar un archivo, el foco volvía al principio | Se queda en la lista o en la zona de subir | Obligaba a recorrer todo de nuevo |
| El esqueleto de Clientes no reservaba el filtro ni la dona, y casi no se veía | Tiene la forma de lo que llega | La pantalla saltaba al cargar |
| En el teléfono, el filtro elegido podía quedar cortado | Se desliza hasta verse entero | No se sabía qué estaba filtrado |
| Quitar un adjunto era un botón de 18 px | 44 px para el dedo | Difícil de atinar |

![Visor de fotos a pantalla completa](visor.jpg)

## Estados de Clientes

Probados en una copia desechable de la base, ya borrada: cargando, error con reintento y filtro sin resultados.

![Cargando, error y sin resultados](estados-de-clientes.jpg)

## Aro de foco

Flama honda sobre claro, dorado sobre oscuro. El recorrido automático señaló otros puntos que resultaron ser el borde del botón vecino; se revisaron a ojo.

![Aro de foco en varias superficies](aro-de-foco.jpg)

## Sin transparencia

![Inicio, ventana y menú en sólido](sin-transparencia.jpg)

## Antes y después

«Antes» son las capturas de la fase 1. Los datos de ejemplo cambiaron entre las dos: compara la composición, no las cifras.

| Pantalla | Comparación |
| :--- | :--- |
| Acceso | [ver](00-acceso.jpg) |
| Inicio (administración, PM) | [ver](01-admin-inicio.jpg), [ver](20-pm-inicio.jpg) |
| Bandeja (administración, especialista) | [ver](02-admin-bandeja.jpg), [ver](30-especialista-bandeja.jpg) |
| Ficha de pedido (BAM, cliente) | [ver](03-admin-ticket.jpg), [ver](42-cliente-ticket.jpg) |
| Alta de pedido (BAM, cliente) | [ver](04-admin-alta-pedido.jpg), [ver](41-cliente-nuevo-pedido.jpg) |
| Citas (BAM, cliente, pedir) | [ver](05-admin-citas.jpg), [ver](43-cliente-mis-citas.jpg), [ver](44-cliente-pedir-cita.jpg) |
| Agenda | [ver](06-admin-agenda.jpg) |
| Directorio, ficha y alta de contacto | [ver](07-admin-directorio.jpg), [ver](08-admin-ficha-contacto.jpg), [ver](09-admin-alta-contacto.jpg) |
| Equipos | [ver](10-admin-equipos.jpg) |
| Usuarios y permisos | [ver](11-admin-usuarios.jpg) |
| Análisis y Clientes (nueva) | [ver](12-admin-analisis.jpg), [ver](18-admin-clientes.jpg) |
| Mi perfil | [ver](13-admin-perfil.jpg) |
| Reportar un problema, problemas reportados | [ver](14-admin-reportar-problema.jpg), [ver](15-admin-problemas.jpg) |
| Auditoría | [ver](16-admin-auditoria.jpg) |
| Mis pedidos (cliente) | [ver](40-cliente-mis-pedidos.jpg) |

## Lo que se queda vigilado

- `tests/unit/ventanas.test.ts`: una ventana sin foco, o algo que solo responda al ratón, hace fallar las pruebas.
- `tests/unit/tokens.test.ts`: ningún color suelto en el CSS del panel.

## Pendiente

- Hasta 9 pantallas por rol no tienen un título principal (`h1`): su nombre está en la barra superior como `h2`. Un lector de pantalla lo lee, pero no como título de la página.
- La gráfica «Crecimiento del directorio» (Contactos) usa dos escalas en un mismo dibujo y se presta a leerla mal.
- «Términos de uso» y «Política de privacidad» del acceso miden menos de 44 px: van dentro de una frase.
- Falta probar en un teléfono real, en Safari y Firefox, y con un lector de pantalla.
- La definición de «a tiempo» de Análisis sigue sin confirmar: hoy cuenta el día en que BAM entrega a revisión.
