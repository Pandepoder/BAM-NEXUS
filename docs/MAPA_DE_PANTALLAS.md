# Mapa de pantallas

Una ficha por pantalla del panel: para qué sirve, quién entra, qué ve cada quien, qué cuida de la
privacidad, dónde está el código y qué pruebas la cubren. Las reglas generales están en
[CLAUDE.md](../CLAUDE.md); las decisiones, en [PLAN_AUDITORIA_MENUS.md](PLAN_AUDITORIA_MENUS.md) (D1 a D12) y
[PLAN_EXPERIENCIA_SENCILLA.md](PLAN_EXPERIENCIA_SENCILLA.md).

Quién entra a cada pantalla lo dice una sola lista, `ACCESO_A_PANTALLAS` en `packages/ui/capacidades.ts`;
esta guía la repite para leerla rápido, pero si no coinciden, manda el código.

Las pruebas se nombran sin `.test.ts`: las de integración están en `apps/web/tests/` (y `tests/integration/`),
las de unidad en `apps/web/src/lib/` o `tests/unit/`; `mapa/html.test.ts` vive junto a su pantalla.

> Estado: completo al 2026-10-18, una ficha por pantalla del panel. Las que dicen «ficha de referencia»
> describen la pantalla como está; no se rediseñaron en el plan de auditoría de menús.
>
> **Fase 1 del plan de limpieza (2026-12-06):** solo hay cuatro roles, `admin`, `pm`, `especialista` y
> `cliente`; dirección, líder, capturista y brigadista ya no existen en el código. Las fichas de Incidencias,
> Directorio, Registrar y Levantar incidencia ya lo dicen. Las de pantallas que ya no están en
> `ACCESO_A_PANTALLAS` (Escucha Social, Estructura Electoral, Logística, Mapa, Administración por municipio,
> Sin municipio confirmado) describen el sistema anterior: el mapa se rehace al cerrar el plan de limpieza.
>
> **Fase 2 del plan de limpieza (2026-12-06):** la Agenda ofrece tipos de actividad de BAM (migración 0034) y ya no
> tiene «Mi día», metas ni insignias; tampoco el Directorio. Salieron `GET /api/yo/progreso` y
> `PUT /api/equipo/personas/[id]/meta`. Las fichas de Agenda y Resumen ya lo dicen.
>
> **QR del ticket (2026-12-06):** el QR del sistema anterior (registro de ciudadanos y brigadas) ya no existía; ahora
> cada ticket tiene el suyo, una etiqueta para pegar en el equipo o la hoja de entrega. Ver la ficha del ticket.
>
> **Citas con clientes (2026-12-06):** el cliente pide una videollamada, llamada o reunión en persona; BAM la confirma
> con fecha, responsable y enlace o lugar (migración 0035). Si hay SMTP configurado, cada cambio se avisa por correo.
> Ver la ficha de Citas.
>
> **Fase 3 del plan de limpieza (2026-12-06):** salieron las visitas a ciudadanos del sistema anterior (pantallas,
> APIs, módulo y su paso por la Agenda y la ficha del ciudadano; las tablas siguen en la base hasta la Fase 4), el
> código muerto (`/api/resumen`, `/api/admin/promover`, `/api/auth/invitacion`, `/api/equipo/mis-contactos`,
> `/api/incidencias/bulk` y los módulos `inbox`, `logistics` y `routes`) y, del perfil, los ciudadanos y las colonias
> y secciones: ahora enseña la carga de pedidos de la persona. Las fichas de Perfil, Agenda, Ficha del ciudadano y
> Resumen ya lo dicen.
>
> **Fase 4 del plan de limpieza (2026-12-07):** permisos por persona que solo administración enciende («Edita
> equipos» para un PM; «Abre pedidos» y «Acepta sus propios pedidos» para un especialista); liderar un equipo ya no
> da poderes. Una sola sede: nadie elige oficina y toda la administración lo ve todo, así que las fichas de
> Administración por municipio y Sin municipio confirmado quedan como historia. El Directorio, el alta, la ficha del
> contacto y la importación ya no piden ni enseñan colonia, sección ni territorio. Salieron el worker del outbox, el
> motor de proyecciones, el centro de mando y `src/http`. Las fichas de Incidencias, Directorio, Ficha del contacto,
> Registrar contacto, Importar, Equipos, Alta interna y Usuarios y permisos ya lo dicen.

## Pantallas retiradas

Siguen existiendo solo para que un enlace o marcador viejo no se rompa.

| Dirección vieja | Lleva a | Desde |
|---|---|---|
| `/inbox` | `/` (el inicio de cada rol) | — |
| `/admin-inbox` («Todos los reportes») | `/admin-incidencias?vista=todas` | D2, 2026-10 |
| `/historial-incidencias` | `/admin-incidencias?vista=cerradas` | D2, 2026-10 |
| `/settings` («Ajustes») | `/perfil?pestana=seguridad` (nombre y contraseña); sin sesión, antes al login | D1, 2026-10 |

`/avisar-incidencia` («Avisar de una incidencia») se borró en la Fase 1 del plan de limpieza; `/equipo/mis-contactos`,
`/equipo/mis-visitas` y `/crm/my-visits`, en la Fase 3. Responden 404.

## Documentos históricos

| Documento | Qué es |
|---|---|
| `docs/cliente/TONALA_OS_V1_QUE_FALTA.*` | Lista de pendientes de la versión 1 (cuando se llamaba Tonalá OS). Ya no está al día |
| `docs/PRODUCT_OPERABILITY_PLAN_V1.md`, `docs/PRODUCT_OPERABILITY_PLAN_MOBILE_FIRST.md`, `docs/ROADMAP_V1.md` | Planes de la versión 1 |

---

## Fichas

### Con el teclado (en todas las pantallas)

- El primer Tab ofrece «Saltar al contenido». Las ventanas atrapan el foco, se cierran con Escape y lo devuelven a quien
  las abrió. Adjuntar archivos y abrir una foto también se hace con Enter. Medición: `docs/auditoria-ux/fase-7/`.

### Buscador del panel · Ctrl+K (en todas las pantallas)

- **Para qué:** ir a una pantalla, un pedido o un contacto sin recorrer el menú. No es una pantalla: es una ventana
  que se abre con Ctrl+K (⌘K en Mac), desde «Buscar» en el menú y la barra superior, o la lupa del teléfono.
- **Quién:** todos. Pantallas: las de su menú (`ACCESO_A_PANTALLAS`). Pedidos: los que ya ve (`incidentScopeCondition`),
  nunca actividades de la Agenda. Contactos: solo quien abre el Directorio, con su alcance (`contactosVisibles`).
- **Por qué coincide:** pantalla por nombre o módulo; pedido por folio, título y, para el equipo, nombre o empresa del
  cliente; contacto por nombre o teléfono completo (por su huella). La descripción de un pedido se busca en la Bandeja.
- **Privacidad:** lo escrito va en el cuerpo de `POST /api/buscar` y no se guarda; un contacto llega solo con su nombre,
  sin teléfono ni correo; el cliente no recibe nombres de clientes. Tope de 120 búsquedas por minuto y persona.
- **Código:** `src/components/BuscadorDelNexo.tsx`, `src/lib/buscador.ts` (puro), `src/lib/buscador-servicio.ts`,
  `app/api/buscar/route.ts`; el atajo vive en `ShellWrapper.tsx`.
- **Pruebas:** `buscador` (unidad) y `buscador` (integración, alcance por rol).

### Incidencias · `/admin-incidencias`

- **Para qué:** aceptar lo que llega de campo, asignarlo y seguir su avance; buscar y revisar lo cerrado.
- **Casos de uso:** I1 a I8 (`PLAN_AUDITORIA_MENUS.md` §6.1).
- **Quién entra:** `admin`, `pm` y `especialista` (`GESTION_TICKETS`); para el especialista es su «Bandeja de
  pedidos». El cliente sigue los suyos en `/mis-tickets`.
- **Quién ve qué:** `condicionDeIncidencias` (`lib/incidencias-consulta.ts`): `incidentScopeCondition`
  (`lib/incident-visibility.ts`) sin actividades de la Agenda. Es la única: su gemela en SQL escrito a mano
  (`sqlCondicionIncidencias`), que nadie llamaba, se borró. Quién la trabaja: `incidenciasQuePuedeTrabajar` (= `puedeSobreIncidencia` en el
  servidor; `matriz-incidencias.test.ts` comprueba que coinciden). Lo que se ve y no se trabaja dice «Solo
  consulta».
- **Privacidad:** «Reportó» y «Atiende» llegan recortados del servidor: fuera del alcance, «Otra estructura» /
  «Otro equipo». El buscador viaja en el cuerpo de `POST /api/incidencias/consulta`, nunca en la dirección.
- **Archivos:** `admin-incidencias/page.tsx` (primera página en el servidor), `IncidenciasClient.tsx` (vistas,
  buscador, chips, páginas), `TarjetaIncidencia.tsx`, `HojasDeIncidencia.tsx` («Asignar» y «Más»),
  `StatusSelector.tsx` (`modo`: acciones o desplegable), `lib/incidencias-filtros.ts` (filtros sin base),
  `lib/incidencias-consulta.ts` (consulta, indicadores, `contarPorAceptar`).
- **APIs:** `POST /api/incidencias/consulta`; `PATCH /api/map/reports/[id]` (estado, sección, asignación);
  server action `updateReportStatusAction`.
- **Chips → código:** «Por aceptar» `por_aceptar=1`, «Sin asignar» `responsable=sin`, «Más de 7 días»
  `antiguedad=7`, «Sin sección» `sin_seccion=1`, «Asignadas a mí» `responsable=mias`, «Vencidos» `corte=vencidos`, «Vencen
  hoy» `corte=hoy`; en «Más filtros → Situación», también `corte=en_curso` y `con_cliente`, y con periodo
  (`semanas=4|12|26`; sin él, la actual) `recibidos`, `cerrados`, `entregados` y `tarde`. `cliente=sin` deja los internos. Se leen en
  `leerFiltrosDeIncidencias` (`lib/incidencias-filtros.ts`); la condición de cada uno y su número (`indicadores`)
  están en `consultarIncidencias` (`lib/incidencias-consulta.ts`), siempre dentro de `condicionDeIncidencias`.
  Pruebas del chip: `incidencias-consulta` (lo que trae y su número por perfil, también contra la otra brigada de
  la misma dirección).
- **El número del menú:** `contarPorAceptar`, el mismo que el chip «Por aceptar» (`(shell)/layout.tsx`).
- **«Por aceptar» (en pantalla, «Por revisar»):** entran así los pedidos del cliente y los del especialista con
  «Abre pedidos» (si además tiene «Acepta sus propios pedidos», los suyos nacen aceptados); administración y PM los
  abren ya aceptados. **Solo administración o un PM aceptan** uno pendiente (`pedidosQuePuedeAceptar` en SQL,
  `motivoSiNoPuedeAceptar` en `permisos-incidencias.ts`; la server action y `PATCH /api/incidencias/[id]` lo
  revisan). Quien lo abrió no ve «Aceptar»: ve «Retirar», y queda rechazado. El cliente que retira el suyo deja «Lo
  retiró quien avisó.» (`motivoSiAvisoPorAceptar`). El chip y el número del menú cuentan solo lo que quien mira
  puede aceptar.
- **Pruebas:** `incidencias-consulta`, `incidencias-filtros`, `matriz-incidencias`, `pedidos-por-aceptar`,
  `incidencias-brigadas`.
- **Decisiones:** D2 (una sola pantalla). D9 (avisos de campo) se retiró en la Fase 1 del plan de limpieza.

### Ficha del ticket · `/tickets/[id]` y Nuevo pedido · `/mis-tickets/nuevo`

- **Para qué:** seguir un ticket (estado, quién lo atiende, entregables y conversación) y trabajarlo; el cliente
  aprueba la entrega o pide cambios. «Nuevo pedido» es el alta del cliente.
- **Quién entra:** a la ficha, todos (`/tickets`), pero el acceso es por registro: `cargarContextoIncidencia`
  (`permisos-incidencias.ts`) y fuera del alcance «no existe». Nuevo pedido: solo `cliente`.
- **Quién ve qué:** el cliente no ve notas internas ni el correo del cliente; la gestión (estado, asignación,
  entregables) es del equipo de BAM que puede trabajar el ticket (`lib/tickets-detalle.ts`).
- **QR del ticket:** el botón «QR del ticket» abre la etiqueta (`components/QrDelTicket.tsx`): folio, departamento
  y un QR con el enlace a la ficha, armado en el navegador con `qrcode` (`lib/qr-del-ticket.ts`). «Imprimir
  etiqueta» imprime solo la etiqueta, de 6 cm (`globals.css`, «ETIQUETA DEL TICKET»). La etiqueta no lleva
  nombres ni el título. Al escanearlo sin sesión, el middleware manda a `/login?from=/tickets/<id>` y después
  regresa a la ficha.
- **«¿Volvió a fallar?»:** en un pedido cerrado, el cliente ve «Pedir soporte otra vez» →
  `/mis-tickets/nuevo?relacionado=<id>`. El pedido nuevo sale con el departamento del anterior y su descripción
  termina con «Sale del pedido BAM-…: «título».», a la vista antes de enviar. `pedidoRelacionado` lee el anterior
  con el mismo alcance que la ficha: con un id ajeno no hay referencia.
- **Archivos:** `tickets/[id]/page.tsx`, `TicketDetalleClient.tsx`, `mis-tickets/nuevo/page.tsx`,
  `NuevoPedidoClient.tsx`; `lib/tickets-detalle.ts`, `lib/qr-del-ticket.ts`, `components/QrDelTicket.tsx`.
- **APIs:** `GET`/`PATCH /api/incidencias/[id]`, `POST /api/incidencias/[id]/comentarios`, `POST /api/incidencias`.
- **«¿Prefieres verlo en vivo?»:** en un pedido abierto, el cliente ve «Agendar una reunión sobre este pedido» →
  `/mis-citas/nueva?ticket=<id>`, con el pedido ya elegido (ver la ficha de Citas).
- **Pruebas:** `qr-del-ticket` (unidad: el enlace y el dibujo, módulo por módulo contra la librería; integración:
  quién abre la ficha y el pedido relacionado), `pedidos-por-aceptar`.

### Citas · `/mis-citas`, `/mis-citas/nueva` (cliente) y `/citas` (BAM)

- **Para qué:** el cliente pide una reunión con BAM —videollamada, llamada o en persona— con una fecha y hora
  preferidas, otra opción si quiere, la duración (30, 60 o 90 min), de qué quiere hablar y, si es sobre uno, el
  pedido. BAM la confirma con fecha, responsable y enlace o lugar; le cambia el horario; o le dice que no se puede,
  con el motivo. Cualquiera de los dos la cancela mientras no haya pasado.
- **Quién entra:** «Mis citas» y «Pedir una cita», solo `cliente` (menú Pedidos y la barra del teléfono). «Citas con
  clientes», `admin`, `pm` y `especialista` (`INTERNOS`, menú Equipo).
- **Quién ve qué y quién decide:** `lib/citas-servicio.ts`. El cliente ve las suyas; administración y PM, todas; el
  especialista, las que atiende y las de los pedidos que ve. Fuera de eso una cita «no existe» (404). Deciden
  administración y PM; el especialista, las que atiende y las de los pedidos que puede trabajar
  (`puedeSobreIncidencia`), y solo se pone a sí mismo como responsable. El especialista que atiende una cita no ve
  por eso el pedido: folio y título solo si lo ve. El correo y el teléfono del cliente los ve BAM, no el cliente.
- **Reglas:** horario a futuro con media hora de aviso y dentro de 6 meses; hasta 5 citas abiertas por cliente
  (`MAXIMO_CITAS_ABIERTAS`); una videollamada se confirma solo con un enlace `https://` y una en persona con el
  lugar; una por confirmar se rechaza (no se cancela) y una confirmada se cancela (BAM, con motivo). Doble toque
  con la misma clave (`clientRequestId`), una sola cita. Todo en hora del centro de México (UTC−6, sin horario de
  verano): `isoDeHoraMexico` y `partesEnMexico` en `lib/citas.ts`.
- **Videollamada:** no hay cuenta de Google, Zoom ni Teams conectada: BAM crea la reunión y pega el enlace.
  «Agregar a mi calendario» arma un `.ics` en el navegador (`archivoIcs`), con la hora en UTC, el enlace y el
  responsable; no pasa por ningún servicio.
- **El número del menú:** `contarCitasPorConfirmar`, las por confirmar que le tocan a cada quien (`(shell)/layout.tsx`).
- **Archivos:** `mis-citas/page.tsx`, `MisCitasClient.tsx`, `mis-citas/nueva/page.tsx`, `NuevaCitaClient.tsx`,
  `citas/page.tsx`, `CitasClient.tsx`, `components/citas/PiezasDeCita.tsx`; `lib/citas.ts` (nombres, límites, hora
  y `.ics`), `lib/citas-servicio.ts`, `lib/citas-correos.ts` y `lib/correo.ts` (avisos); tabla `client_appointments`
  (migración `0035_citas_con_clientes.sql`).
- **APIs:** `GET`/`POST /api/citas`; `PATCH /api/citas/[id]` con `accion` `confirmar`, `rechazar` o `cancelar`.
- **Auditoría:** `citas.request`, `citas.confirm`, `citas.reschedule`, `citas.reject`, `citas.cancel`.
- **Avisos por correo (opcionales):** con `SMTP_HOST` en el entorno, cada cambio manda un correo por persona
  (`lib/citas-correos.ts` decide a quién y qué dice; `lib/correo.ts` lo manda por SMTP con `nodemailer`):
  - **Pide el cliente:** a él, un acuse; a administración, PM, quien trabaja el pedido y quien lidera su equipo,
    «Nueva cita por confirmar».
  - **BAM confirma o cambia:** al cliente y a quien la atiende, con el `.ics` adjunto; si cambia el responsable,
    también a quien la atendía.
  - **BAM dice que no se puede:** al cliente, con el motivo y el enlace para pedir otra fecha.
  - **Cancela el cliente:** a quien la atiende o, si nadie la había confirmado, al equipo. **Cancela BAM:** al cliente
    y a quien la atiende.
  - Nadie recibe aviso de lo que hizo él mismo (salvo el acuse del cliente) ni a una cuenta dada de baja. Folio y
    título del pedido, solo a quien lo ve.
  - Se manda en segundo plano después de guardar: si el correo falla, la cita ya quedó. Hasta 3 intentos; no hay
    cola en la base, así que un reinicio a la mitad pierde ese correo (`correo.fallo` en el registro, con el código
    del error y sin direcciones). Sin `SMTP_HOST` no se manda nada y nada falla (`correo.apagado` al arrancar).
  - No hay aviso por WhatsApp ni recordatorio antes de la cita.
- **Pruebas:** `citas` (unidad: la hora de México, los límites, el enlace y el `.ics`), `citas-correos` (unidad: a
  quién le llega cada cambio y lo que dice, escapado), `correo` en `packages/config` (la configuración SMTP),
  `citas-con-clientes` (integración: las CHECK de la tabla, quién pide, ve y decide, el límite de 5 y la auditoría) y
  `citas-correos` (integración: destinatarios reales con roles y pedido, y que un correo que falla no deshace la
  cita).

### Escucha Social · `/escucha-social`

- **Para qué:** anotar lo que pide o propone un vecino, ligado a él, y darle seguimiento hasta cerrarlo o
  turnarlo a una dependencia.
- **Casos de uso:** E1 a E6 (`PLAN_AUDITORIA_MENUS.md` §6).
- **Quién entra:** los cinco perfiles (`capacidades.ts`). Quien coordina abre en «Pendientes»; quien no
  coordina, en «Las que anoté».
- **Quién ve qué:** `condicionPorAutor` (lista, detalle y capa del mapa). Quién la trabaja (estado y notas):
  `condicionParaTrabajarPorAutor`; lo que se ve y no se trabaja dice «Solo consulta». Turnar: solo
  administración, sobre lo que ve (`turnarPeticion`). La matriz completa es la del plan §4.3 y la prueba
  `matriz-escucha.test.ts`.
- **Privacidad:** el nombre del vecino solo llega a quien puede ver su ficha (`contactIdRestriction`, como el
  Directorio); si no, «un vecino». Ligar a un vecino que no se ve es 404. La capa del mapa
  manda solo tipo, estado y punto. El buscador viaja en el cuerpo de `POST /api/escucha-social/consulta`. El
  formulario avisa si el texto parece un teléfono (`pareceTelefono`): el texto no va cifrado.
- **En otras pantallas:** «Lo que ha pedido» en la ficha del ciudadano (`components/LoQueHaPedido.tsx`, D10:
  todas sus peticiones a quien ve al vecino; las notas, solo de las que también ve en Escucha). Capa
  «Peticiones» del mapa (`useCapaPeticiones` en `mapa/capas.ts`, globo con «Ver petición»). «Petición de un
  vecino» en el «+» (`boton-mas.ts`).
- **Archivos:** `escucha-social/page.tsx` (`?nueva=1`, `&contacto=`, `?peticion=`), `EscuchaSocialClient.tsx`
  (pestañas, buscador, chips, páginas), `FormularioPeticion.tsx`, `DetallePeticion.tsx`,
  `lib/escucha-social.ts` (catálogos y filtros, sin base), `lib/escucha-social-servicio.ts` (consulta, alta,
  estado, turno, ficha y mapa).
- **APIs:** `GET/POST /api/escucha-social` (`?contacto=` para la ficha), `GET/PATCH /api/escucha-social/[id]`
  (`turno` para turnar o quitarlo), `POST /api/escucha-social/consulta`, `GET /api/map/escucha`.
- **Formulario:** quién lo pide → qué es → qué te pidieron. La frase es opcional: sin ella, la primera oración
  del texto (`tituloDesdeTexto`). Cada paso deja el cursor en el siguiente (5 toques en la calle).
- **Turno:** la fecha es el día de Jalisco (`fechaDeTurno`, mediodía de ese día). Las gestiones que la versión
  anterior marcó como formales llegan sin dependencia ni fecha (`TurnoDeGestion` con `null`) y se leen
  «Turnada (sin dependencia anotada)».
- **Sin señal:** cola `escucha` de `cola-de-envios.ts`, con `clientRequestId` (índice único parcial, `0028`).
- **Auditoría:** `social.status_change`, `social.turn`, `social.unturn`.
- **Pruebas:** `escucha-social.test.ts` (integración y migración `0028`), `matriz-escucha.test.ts`,
  `src/lib/escucha-social.test.ts`, `atajos-por-rol.test.ts`.
- **Decisiones:** D6 (turnar), D10 (la ficha), D12 (el «+»).

### Estructura Electoral · `/estructura-electoral`

- **Para qué:** saber qué secciones del municipio ya tienen coordinación, representante general (RG) y
  representantes de casilla (RC) para el día de la elección, y nombrar, cambiar o quitar a quien falta.
- **Casos de uso:** S1 a S5 (`PLAN_AUDITORIA_MENUS.md` §6.3).
- **Quién entra:** `admin`, `direction`, `territorial_coordinator` (`capacidades.ts`, `MANDO`). El maestro elige
  municipio (`?municipio=`); los demás ven el suyo; sin municipio, un aviso.
- **Quién ve qué (D11):** el maestro y la administración municipal cuentan todo el municipio; dirección y líder,
  solo su estructura (`nombradosVisibles`: la cuenta en `sqlRestriccionPersonas` o el ciudadano en
  `contactosVisibles`). Nunca reciben conteos ni nombres de otra estructura, tampoco buscándolos.
- **Quién nombra:** cuentas de su mando (`commandUserIds`; la administración, la gente de su municipio; el
  maestro, cualquiera) o ciudadanos que ve (D4), en secciones de su municipio. Casilla opcional si es RC (D5).
- **Quién cambia o quita:** la administración en su municipio; quien coordina, si la persona nombrada está bajo
  su mando o la nombró alguien de su mando (`puedeCambiarNombrado`; las filas viejas, por la persona). Lo demás
  sale como «Solo consulta: lo nombró otra estructura».
- **Sugerencias al nombrar RC:** ciudadanos visibles que respondieron en la encuesta que quieren ser
  representantes de casilla (`participation_form` con «casilla»), primero los que viven en esa sección. Los dos
  formularios de alta ofrecen esa respuesta desde la fase 4.
- **Archivos:** `estructura-electoral/page.tsx`, `EstructuraClient.tsx` (barras, chips, buscador, tarjetas),
  `Nombrar.tsx`, `DetalleSeccion.tsx` (colonias y quién la cubre), `lib/estructura-electoral.ts` (roles,
  casilla, filtros, sin base), `lib/estructura-electoral-servicio.ts` (cobertura, candidatos, nombrar, cambiar,
  quitar).
- **APIs:** `POST /api/electoral/cobertura`, `POST /api/electoral/candidatos`, `POST /api/electoral/representatives`,
  `PATCH` y `DELETE /api/electoral/representatives/[id]`; «Agregar una colonia» usa `POST /api/electoral/sections`
  (la comparten «Levantar incidencia» y la hoja «Más» de Incidencias: no cambiar sus permisos).
- **Datos:** migración `0029` (ciudadano o cuenta, casilla, quién nombró, un solo vocabulario de roles con reglas
  `NOT VALID`). Un rol viejo fuera del catálogo («Promotor») se enseña como «Otro: …» y no cuenta.
- **Auditoría:** `electoral.assign`, `electoral.change`, `electoral.remove`.
- **Pruebas:** `estructura-electoral.test.ts` (con la migración), `matriz-estructura.test.ts`,
  `src/lib/estructura-electoral.test.ts`.
- **Decisiones:** D4, D5, D11.

### Logística e Inventarios · `/logistica`

- **Para qué:** saber qué material hay en los almacenes del municipio, entregarlo, recibir lo que regresa y ver qué
  se está acabando.
- **Casos de uso:** L1 a L4 (`PLAN_AUDITORIA_MENUS.md` §6.4).
- **Quién entra:** `admin` y `direction` (`capacidades.ts`; la guarda está en `logistica/layout.tsx`). Almacenes:
  el maestro todos; administración y dirección, los de su municipio; sin municipio, ninguno (`almacenesVisibles`).
- **Quién hace qué (§4.5):** alta de almacén y de artículos, editar, entregar, resurtir y recibir devoluciones:
  administración y dirección. Archivar y devolver a la lista: solo administración (`puedeArchivar`). Se entrega a
  personas activas del alcance (`allowedUserIds`; el maestro, a cualquiera).
- **Privacidad (P1):** dirección ve los almacenes de su municipio, que tienen entregas de otra dirección. Los nombres
  de quien recibe y de quien registra salen solo si la persona está en el alcance de quien mira; lo demás dice
  «Otras estructuras», y en «Entregado a personas» va sumado. Las notas de otra estructura no se enseñan. Se
  recorta en el servidor (`historial`, `enManos`).
- **Por agotarse (D7):** mínimo por artículo (`min_quantity`); con las existencias en o por debajo, sale en la
  tarjeta del resumen, en el chip y en la tarjeta del artículo.
- **Reglas de los movimientos:** una salida no deja existencias negativas; una devolución no pasa de lo que esa
  persona tiene; un artículo archivado no se mueve. La fila del artículo se bloquea (`FOR UPDATE`): dos movimientos
  a la vez no se pasan.
- **Archivos:** `logistica/page.tsx`, `InventarioClient.tsx` (resumen, pestañas, buscador, chips, tarjetas,
  historial), `MovimientoHoja.tsx` (entregar, resurtir, devolución), `EnManos.tsx`, `EditarArticulo.tsx`,
  `CreateItemModal.tsx`, `CreateWarehouseModal.tsx`, `actions.ts`, `lib/logistica.ts` (consultas y cambios),
  `lib/logistica-tipos.ts` (sin base: tipos, por agotarse, buscador).
- **Datos:** migración `0030` (mínimo, archivado, `updated_at`, tipo `devolucion` y reglas `NOT VALID`, índice por
  fecha).
- **Auditoría:** `inventory.edit`, `inventory.archive`, `inventory.restore`. Los movimientos quedan en
  `inventory_transactions`.
- **Pruebas:** `logistica.test.ts` (P1, devoluciones, archivar, por agotarse, por fecha, migración),
  `matriz-logistica.test.ts`, `src/lib/logistica-tipos.test.ts`.
- **Decisiones:** D7; corrige P1.

### Perfil · `/perfil` y `/perfil/[id]`

- **Para qué:** quién es una persona, en qué equipos está, su carga de pedidos y su Agenda (Fase 3 del plan de
  limpieza: los ciudadanos que registró y sus colonias y secciones salieron). El propio, además, cambia su nombre,
  foto, domicilio y contraseña.
- **Casos de uso:** P1 y P2 (`PLAN_AUDITORIA_MENUS.md` §6.5).
- **Quién abre qué (§4.6):** `puedeVerPerfil` (`lib/perfil.ts`), la misma regla para el perfil y para
  «Registrados por…» del Directorio: el propio; el maestro, cualquiera (queda en la auditoría); la administración, la
  gente de su municipio; el resto, su estructura (`teammateUserIds`). Si no: 404.
- **Pedidos (Fase 3):** de alguien de BAM, los que tiene asignados; de un cliente, los que pidió. Cifras: abiertos,
  de prioridad alta o urgente y cerrados; abiertos por estado (en el orden de `ESTADOS_ABIERTOS`, con sus colores);
  y los 20 abiertos más urgentes (`PEDIDOS_EN_EL_PERFIL`; a igual prioridad, los más antiguos), cada uno con su folio,
  estado, prioridad, de quién es (o quién lo atiende) y enlace a `/tickets/<id>`. «Ver en la Bandeja de pedidos»
  (`/admin-incidencias?responsable=<id>`, o `?cliente=<id>` para administración y PM) o, en el propio perfil de un
  cliente, «Mis pedidos»: solo si quien mira puede abrir esa pantalla.
- **Agenda:** 30 actividades (`ACTIVIDADES_EN_EL_PERFIL`) asignadas a la persona o creadas por ella, con el tipo de la
  Agenda y el lugar, y «ver todas en la Agenda» (`/equipo?vista=todas&scope=equipo&responsable=<id>`, solo para
  `INTERNOS`). Los totales y el cumplimiento se cuentan en la base, no sobre las 30 de la lista; las canceladas no
  cuentan para el cumplimiento. Un cliente no tiene Agenda.
- **Privacidad:** los pedidos y las actividades se recortan a lo que quien mira puede ver (`incidentScopeCondition`):
  entrar al perfil de alguien no amplía lo que se ve; un cliente nunca ve pedidos de otro. El domicilio, solo la propia
  persona y la administración que la gobierna.
- **Pestañas (fase 7):** `?pestana=pedidos|agenda|seguridad` abre esa pestaña y la pone a la vista
  (`lib/perfil-pestanas.ts`). «Seguridad» (nombre y contraseña) solo existe en el perfil propio y «Agenda», no en el
  de un cliente; con una pestaña que no hay (también las viejas `contactos` y `territorio`), abre «Pedidos». Ahí lleva
  lo que fue Ajustes (`/settings`).
- **Archivos:** `perfil/page.tsx` (el propio), `perfil/[id]/page.tsx`, `LeaderProfileClient.tsx`, `lib/perfil.ts`,
  `lib/perfil-pestanas.ts`, `lib/equipos-de-persona.ts`.
- **Pruebas:** `perfil-liviano.test.ts` (la carga de pedidos de alguien de BAM y de un cliente, lo que ve cada quien,
  la Agenda y sus totales, quién abre qué perfil, «Registrados por…»), `perfil-equipo.test.ts`,
  `perfil-pestanas.test.ts` (con la redirección de `/settings`).

### Directorio · `/crm/contacts`

- **Para qué:** buscar y abrir a los contactos de BAM (clientes, prospectos y aliados): nombre, teléfono, correo y a
  quién está asignado; sin colonia ni sección (Fase 4). Chip «Asignados a mí» y «Registrados por…». Exportar a CSV.
- **Quién entra:** administración, PM y especialista (`INTERNOS`). **Qué ve:** `contactosVisibles`
  (`contact-visibility.ts`): administración, todo (una sola sede); el PM y el especialista, lo ligado a su gente
  (lo que registraron, atienden o tienen asignado, y su cascada); sin equipo, lo suyo.
- **Privacidad:** el texto del buscador viaja en el cuerpo de `POST /api/directorio/consulta` y nunca en la
  dirección (O2, 2026-10); la dirección lleva solo `registro`, `asignados` y `page`. Un enlace viejo con `?q=`
  todavía busca, y uno con `pan=` o `ubicacion=sin` (filtros que salieron en la Fase 4) se lee sin ellos.
  «Exportar» es un formulario `POST` con el texto en el cuerpo; tiene tope y queda en la auditoría
  (`contacts.export`, con la búsqueda). El `GET` de la exportación se conserva para scripts viejos.
- **«Registrados por…» (fase 6):** `?registro=<id>` filtra a lo que registró (o refirió) esa persona, solo si quien
  mira puede abrir su perfil (`puedeVerPerfil`); un id ajeno o inventado se ignora sin decir si existe.
- **«Importar desde Excel»:** el botón solo lo ve administración y lleva a `/crm/importar` (ficha abajo).
- **Archivos:** `crm/contacts/page.tsx` (la primera página), `DirectorioClient.tsx`, `lib/directorio-consulta.ts`
  (la consulta), `lib/directorio-filtros.ts` (filtros sin base: qué va en la dirección y qué no).
- **APIs:** `POST /api/directorio/consulta`; `POST` (y `GET`) `/api/crm/contacts/export`.
- **Pruebas:** `directorio-consulta`, `directorio-filtros` (unidad: la dirección nunca lleva el texto),
  `visibilidad-contactos`, `contact-visibility` (unidad), `perfil-liviano` (`?registro=`).

### Ficha del contacto · `/crm/contacts/[id]`

- **Para qué:** sus datos (teléfono, correo, cumpleaños, domicilio si lo hay), Llamar y WhatsApp, «Origen» con su
  nombre de `lib/origenes-contacto.ts` (por ejemplo «Prospección directa» o «Lista de Excel»), «Quién lo atiende»
  (con «Asignar»), cómo prefiere que lo contacten y sus notas. Sin territorio, colonia, sección ni «Red» (Fase 4):
  salió `POST /api/crm/contacts/[id]/territory`.
- **Quién entra:** quien ve al contacto (`veCiudadano`); si no, 404. Lo que abre el maestro queda en la auditoría
  (`registrarConsultaDelMaestro`).
- **Quién hace qué:** corregir datos y domicilio, quien ya lo ve («Editar datos»); asignar, la regla de
  `assignment`.
- **Archivos:** `crm/contacts/[id]/page.tsx`, `DatosPersonales.tsx`, `components/AccionesDeContacto.tsx`.
- **APIs:** `/api/crm/contacts/[id]` y sus `notes` y `assignment`.
- **Pruebas:** `datos-del-ciudadano`, `acciones-de-contacto` (unidad).

### Registrar contacto · `/crm/nuevo`

- **Para qué:** el alta en pocos toques, también sin señal (`clientRequestId`). Pide nombre(s), primer apellido,
  cumpleaños (día y mes) y **teléfono o correo** (con uno basta); el teléfono repetido se avisa al escribirlo.
  «Origen y responsable»: de dónde llegó (`ORIGENES_DEL_ALTA`), fecha del primer contacto e «Integrante que tuvo el
  contacto», solo gente de BAM (`ROLES_DEL_EQUIPO_BAM`) con su rol al lado. Domicilio, puesto y primera nota son
  opcionales. Sin Visita domiciliaria, «Conóceme mejor», colonia ni sección (Fase 4).
- **Quién entra:** administración y PM (`MANDO`). El especialista no registra.
- **Archivos:** `crm/nuevo/page.tsx`, `NuevoContactoForm.tsx`, `lib/origenes-contacto.ts`.
- **APIs:** `POST /api/crm/contacts` (con `clientRequestId`), `POST /api/crm/contacts/telefono-repetido` (el teléfono
  en el cuerpo, nunca en la dirección).
- **Pruebas:** `altas-de-campo`, `datos-del-ciudadano` (teléfono repetido), `rutas-experiencia-sencilla`,
  `cola-de-envios`.

### Importar desde Excel · `/crm/importar`

- **Para qué:** meter al Directorio a las personas de una lista de Excel. Se llega desde el Directorio; no está en el
  menú.
- **Quién entra:** solo administración (una sola sede: no se elige municipio, y uno que venga en la petición se
  ignora).
- **Cómo funciona:** el archivo (.xlsx, hasta 2,000 personas y 5 MB) se lee en el navegador; al servidor solo
  viajan los renglones, en el cuerpo. Primero la vista previa (nada se guarda): cada renglón sale listo, repetido
  o con error, con qué corregir. Después se guardan los listos, en tandas de 100, con una clave por renglón
  (`clientRequestId`): reenviar no duplica. No va por la cola sin señal: es trabajo de escritorio.
- **Cada renglón** necesita nombre y **teléfono o correo** (con uno basta); la calle es opcional y ya no se leen
  colonia, sección ni ubicación (Fase 4). El teléfono va en 10 dígitos («+52 33…» se acepta y se guarda en diez).
  Las columnas se reconocen por su título, sin importar acentos ni mayúsculas, y con otros nombres («Celular»,
  «Email», «Domicilio»…): la lista está en `COLUMNAS` de `lib/importar-ciudadanos.ts`. Plantilla:
  `public/plantilla-ciudadanos.xlsx`.
- **Repetidos:** el teléfono que ya está en el Directorio (por su huella, también con 52 o 521 delante) no se
  guarda; el mismo teléfono o correo dos veces en el archivo, tampoco (el correo se compara solo dentro del
  archivo). «Ver ficha» solo si quien importa la puede abrir.
- **A quién quedan:** los registra quien importa, con origen «Lista de Excel» (`importacion`); «¿Quién los
  atiende?» (opcional) es alguien de BAM (`ROLES_DEL_EQUIPO_BAM`, con su rol al lado); un cliente o un id inventado
  es un error 400.
- **Auditoría:** cada persona con su «Alta de ciudadano»; cada revisión (`contacts.import_review`) y cada tanda
  (`contacts.import`), solo con números.
- **Archivos:** `crm/importar/page.tsx`, `ImportarClient.tsx`; `lib/importar-ciudadanos.ts` (columnas y datos, sin
  base), `lib/importar-ciudadanos-servicio.ts`, `lib/importar-ciudadanos-api.ts`; `ciudadanosConLosTelefonos` en
  `lib/telefono-repetido.ts`.
- **APIs:** `POST /api/crm/contacts/importar/revision`, `POST /api/crm/contacts/importar` (una tanda).
- **Pruebas:** `importar-ciudadanos` (unidad: columnas, teléfonos, fechas, la plantilla) e `importar-ciudadanos`
  (integración: la matriz de quién sí y quién no, la vista previa, guardar con solo correo, reenvío, repetidos,
  privacidad de la respuesta, el responsable).

### Agenda · `/equipo`

- **Para qué:** las actividades (vistas Hoy, Vencidas, Próximas, Con seguimiento, Historial, Esta semana, Este
  mes, Todas), el resumen del equipo y los recordatorios.
- **Solo actividades (7 dic 2026):** la Agenda lee las filas con tipo de actividad; los pedidos (sin tipo) comparten
  tabla pero viven en la bandeja, que usa la regla inversa. Antes un pedido sin fecha salía en «Próximas» como
  «Programada para 31 dic 1969» y sumaba en la insignia. «Responsable» ofrece solo al equipo de BAM (admin, PM,
  especialista): ni clientes ni roles retirados.
- **Tipos de actividad (Fase 2 del plan de limpieza):** de fábrica, Reunión con cliente, Entrega, Revisión interna,
  Grabación o sesión de fotos, Soporte en sitio y Llamada (migración 0034). Los 8 del sistema anterior quedaron
  archivados: no se ofrecen, pero las actividades viejas siguen mostrando su tipo. «Administrar opciones» tiene
  dos pestañas, Tipos de actividad y Etiquetas; cada tipo lleva un departamento de BAM u «Otro» (uno nuevo nace en
  «Otro»). Los perfiles de prospecto salieron.
- **Quién entra:** el personal interno (`INTERNOS`: admin, PM y especialista). **Qué ve:** «Mi agenda» o «Todo mi
  equipo» (`scope=equipo`) y una persona (`responsable=<id>`, solo de su alcance).
- **Archivos:** `equipo/page.tsx`, `AgendaClient.tsx`, `equipo/componentes/*`; `lib/bitacora-consulta.ts`,
  `lib/actividades*.ts`, `lib/recordatorios.ts`, `lib/catalogo-actividades.ts`.
- **APIs:** `/api/equipo/tareas`, `/api/equipo/opciones`, `/api/equipo/buscar/*`.
- **Visitas:** las visitas a ciudadanos del sistema anterior ya no salen ni se agendan, cierran, reprograman o
  cancelan desde la Agenda (Fase 3 del plan de limpieza); completar una actividad es siempre
  `PATCH /api/equipo/tareas/[id]`.
- **Pruebas:** `bitacora-consulta` (cada vista y sus números, «Mi agenda» y «Todo mi equipo», `responsable=` solo
  dentro del alcance, el buscador, quién ve la actividad de quién),
  `catalogo-de-bam` (los tipos de BAM, lo archivado, la migración dos veces, el departamento, los perfiles),
  `rutas-experiencia-sencilla` (cierres repetidos), `pedidos-por-aceptar`, `incidencias-brigadas`, `cola-de-envios`.
- Ficha de referencia.

### Equipos · `/admin-equipos` y `/admin-equipos/[id]`

- **Para qué:** el tablero de equipos (arrastrar a otro equipo **copia**, no mueve), crear y editar equipos, sus
  integrantes y las solicitudes del QR.
- **Quién entra:** administración y PM (`MANDO`). **Quién hace qué** (`permisos-equipos.ts`): crear, editar y
  cambiar el líder, administración o el PM con «Edita equipos» (Fase 4; liderar un equipo ya no da permiso sobre
  él); borrar, solo administración. Al frente de un equipo va una persona activa de BAM, nunca un cliente.
- **Archivos:** `admin-equipos/page.tsx`, `TableroEquipos.tsx`, `TeamsClient.tsx`, `actions.ts`, `[id]/page.tsx`,
  `[id]/TeamDetailClient.tsx`, `[id]/SolicitudesPendientes.tsx`; `lib/integrantes-equipo.ts`, `lib/admision.ts`.
- **APIs:** `/api/admin/teams`.
- **Pruebas:** `tablero-equipos`, `alcance-mando`, `perfil-equipo`.
- Ficha de referencia.

### Mapa · `/mapa`

- **Para qué:** secciones, ciudadanos, incidencias y peticiones sobre el mapa; «Reportar aquí» con el GPS;
  `?incidencia=<id>` centra y abre una incidencia. El centro de mando exporta a CSV y, solo administración, limpia
  las resueltas en lote.
- **Quién entra:** todos; lo que trae cada capa lo acota su API.
- **Capas:** `/api/map/contacts`, `/api/map/reports` (y `/bulk`, solo administración), `/api/map/escucha` (sin
  nombres), `/api/map/teams`, `/api/map/users`. Cada capa en su gancho de `mapa/capas.ts`; los globos, en
  `mapa/html.ts`.
- **Ciudadanos:** círculo del color de la red; punteado si es el centro de su sección (sin GPS). Los que llegaron
  en una lista de Excel (`importado`), cuadro verde con una hoja; un grupo va en verde solo si todos llegaron así.
- **Archivos:** `mapa/page.tsx`, `capas.ts`, `html.ts`, `CentroDeMando.tsx`, `PanelDelMapa.tsx`,
  `ModalesDeIncidencia.tsx`.
- **Pruebas:** `mapa/html.test.ts`, `matriz-incidencias`, `matriz-escucha`, `incidencias-brigadas`,
  `pedidos-por-aceptar`.
- Ficha de referencia.

### Alta interna · `/reportes`

- **Para qué:** abrir un pedido para un cliente o una tarea interna: un solo control de departamento (los 5 de BAM u
  «Otro servicio»), título, prioridad, brief y adjuntos; opcionales, el cliente dueño, la fecha compromiso, el
  equipo y el especialista. Se llega desde la Bandeja («Nuevo pedido») y el «+».
- **Quién entra:** administración y PM; el especialista, solo con «Abre pedidos». El rol lo dice
  `ACCESO_A_PANTALLAS` (`INTERNOS`) y la persona, `permisos.coordina` (la pantalla, el botón «Nuevo pedido» y el
  «+» lo revisan; la API, `requierePermisoDeAbrirPedidos`). El cliente usa `/mis-tickets/nuevo`.
- **«Por aceptar»:** al especialista sin «Acepta sus propios pedidos» la pantalla le avisa antes de enviar, y al
  guardar dice «¡Pedido enviado!… Queda «por aceptar»» según el estado que devuelve el servidor.
- **Archivos:** `reportes/page.tsx`, `ReportesClient.tsx`.
- **APIs:** `POST /api/incidencias` (sin señal, tipo `incidencia`, con `clientRequestId`).
- **Pruebas:** `matriz-incidencias`, `pedidos-por-aceptar`, `incidencias-brigadas`, `atajos-por-rol` (unidad: el «+»).

### Resumen · `/resumen`

- **Para qué:** que administración y PM sepan en segundos qué urge, cómo va la semana y qué sigue: portada con una
  sola acción y el anillo «Entregas de la semana», «Tu siguiente movimiento», cuatro cifras, la agenda de hoy, el
  pulso del equipo y, al final, «Primeros pasos». Los módulos están en el menú y en Ctrl+K.
- **Qué cuenta cada cifra** (`lib/inicio-nexo.ts`, hora de Ciudad de México, semana de lunes a domingo):
  - *Vencidos:* abiertos con fecha de un día anterior; los que están «en revisión» no (esperan al cliente). *Vence
    hoy:* lo mismo, con fecha de hoy.
  - *En curso:* aceptados, en proceso y con cambios. *Con el cliente:* en revisión. *Recibidos:* creados desde el lunes.
  - *Entregas de la semana:* entregados entre los que tienen fecha de esta semana, sin rechazados ni cancelados. Un
    archivado cuenta solo si su historial registra la entrega.
  - *Pulso:* pedidos abiertos por persona y cuántos vencidos; también nombra a quien no tiene ninguno.
- **Cada cifra abre su lista:** `direccionDeCorte` (`lib/incidencias-filtros.ts`) lleva a la Bandeja con `corte`.
- **Si algo falla:** cada bloque carga aparte y ofrece «Reintentar»; los demás siguen.
- **Quién entra:** administración y PM (`MANDO`; es su pantalla de inicio).
- **Archivos:** `resumen/page.tsx`, `InicioNexo.tsx`, `InicioCargando.tsx`, `ReintentarBloque.tsx`;
  `lib/inicio-nexo.ts`, `lib/inicio-textos.ts` (puro), `lib/fechas-nexo.ts`. `/api/resumen` y
  `lib/resumen-kpis.ts`, que ninguna pantalla usaba, salieron en la Fase 3 del plan de limpieza.
- **Pruebas:** `inicio` (cada cifra, su lista y su alcance por rol), `alcance-mando`; unidad: `inicio-textos`, `fechas-nexo`.
- Ficha de referencia.

### Análisis · `/analytics`

- **Para qué:** tres pestañas, en la dirección.
  - *Pedidos* (la de entrada): recibidos, cerrados, a tiempo y días para entregar en 4, 12 o 26 semanas (`?periodo=`),
    recibidos contra cerrados por semana y carga abierta por departamento y estado.
  - *Clientes* (`?vista=clientes`): de más a menos por pedidos, abiertos o vencidos, y su reparto. Los pedidos sin
    cliente van aparte.
  - *Contactos* (`?vista=contactos`): el directorio en números, como estaba.
- **Quién entra:** administración y PM. **Qué ve:** los pedidos y contactos de su alcance.
- **Las cifras:** cada una abre la bandeja con ese mismo número. «A tiempo» compara la fecha compromiso con el día en que
  BAM envió a revisión la versión aprobada; no entran los rechazados ni los archivados sin entregar. Las fechas salen de
  `activity_history`, no de `closed_at`, que archivar reescribe. Definiciones: `docs/auditoria-ux/fase-6/`.
- **Archivos:** `analytics/`; `lib/analisis-pedidos.ts`, `lib/entregas.ts`, `lib/analisis-textos.ts`,
  `lib/analisis-demografico.ts`.
- **Pruebas:** `analisis-pedidos`, `analisis-demografico` (integración), `analisis-textos` (unidad).

### Reportar un problema · `/reportar-problema` y Problemas reportados · `/problemas-reportados`

- **Para qué:** cualquiera avisa que algo falla o no se entiende, con captura opcional; la administración lo revisa,
  contesta y la persona ve la respuesta.
- **Quién entra:** reportar, todos (solo sobre pantallas y funciones que abre); revisar, administración sobre la
  gente de su alcance (el maestro, todo).
- **Archivos:** `reportar-problema/*`, `problemas-reportados/*`; `lib/problemas.ts`, `lib/problemas-servicio.ts`.
- **APIs:** `/api/problemas`, `/api/problemas/vistos`.
- **Pruebas:** `problemas` (unidad), `reportar-problema`.
- Detalle: `docs/PLAN_EXPERIENCIA_SENCILLA.md` §9.

### Usuarios y permisos · `/admin-usuarios`

- **Para qué:** buscar cuentas (25 por página), dar de alta, cambiar el rol, atender solicitudes pendientes,
  encender los **permisos por persona** y actuar sobre las cuentas (nombre, contraseña, desactivar, reactivar,
  eliminar si no tiene datos).
- **Permisos (Fase 4):** en «⋮ → Permisos» de cada fila, solo los del rol de la persona y apagados al nacer: al PM,
  «Edita equipos»; al especialista, «Abre pedidos y registra actividades» y «Acepta sus propios pedidos» (este
  necesita el primero). Cuentan desde su siguiente clic y quedan en la auditoría.
- **Quién entra:** administración. Una sola sede: toda la administración ve todas las cuentas y gobierna a todas
  menos a sí misma y a la cuenta maestra (`gobierno-de-cuentas.ts`); ya no hay filtro de municipio. Todo queda en
  la auditoría.
- **Privacidad:** el nombre o correo buscado viaja en el cuerpo de `POST /api/admin/usuarios/consulta`, nunca en la
  dirección (O2, 2026-10); rol, estado y página sí van en ella. Un enlace viejo con `?q=` todavía busca.
- **Archivos:** `admin-usuarios/page.tsx` (conteos, solicitudes y la primera página), `TablaDeUsuarios.tsx`
  (buscador, filtros, tabla y páginas), `actions.ts`, `CreateUserModal.tsx`, `RoleSelector.tsx`,
  `UserActions.tsx` (incluye la ventana de permisos), `PendingUsersCard.tsx`; `lib/usuarios-consulta.ts`,
  `lib/usuarios-filtros.ts`.
- **APIs:** `POST /api/admin/usuarios/consulta`, `/api/users/role`.
- **Pruebas:** `usuarios-consulta`, `usuarios-filtros` (unidad), `una-sola-sede` (invitar sin sede, cualquier
  administración invita administradores, todas ven todo), `capacidades`.

### Administración por municipio · `/administracion-municipal` (solo el maestro)

- **Para qué:** quién administra cada municipio, cuándo entró por última vez y qué municipios con gente activa no
  tienen quien los administre; restablecer, reactivar, cerrar sesiones, transferir, retirar o nombrar. Si se pierde
  el acceso al propio maestro: `pnpm admin:rescatar` en el servidor.
- **Archivos:** `administracion-municipal/page.tsx`, `actions.ts`, `ControlesDelPanel.tsx`; `lib/gobierno-de-cuentas.ts`.
- **Pruebas:** `administracion-municipal`.
- Ficha de referencia.

### Sin municipio confirmado · `/sin-municipio` (solo el maestro)

- **Para qué:** asignar su municipio a lo que quedó en «General» (personas sin municipio ni equipo, ciudadanos sin
  sección registrados por ellas).
- **Archivos:** `sin-municipio/page.tsx`, `actions.ts`, `AsignarMunicipio.tsx`.
- **Pruebas:** `municipio-llave`, `administracion-municipal`.
- Ficha de referencia.

### Auditoría de cambios · `/auditoria` (solo el maestro)

- **Para qué:** quién cambió qué y cuándo: roles, municipios, altas, bajas, admisiones, contraseñas, exportaciones
  del padrón y lo que abre el propio maestro. Lo hecho desde la consola sale sin autor.
- **Archivos:** `auditoria/page.tsx`; `lib/auditoria.ts`, `lib/auditoria-acciones.ts` (el nombre de cada acción).
- **Pruebas:** `auditoria-acciones`.
- Ficha de referencia.
