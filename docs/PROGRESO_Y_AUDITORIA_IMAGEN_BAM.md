# CRM-BAM — Documentación de Progreso y Auditoría de Cambio de Imagen

**Fecha de corte:** 5 de diciembre de 2026  
**Repositorio:** `CRM-EL-main/` (base heredada *Jalisco OS* → objetivo **CRM-BAM**)  
**Referencia de identidad visual auditada:** [ROUGH LOGO LEMA HEX.pdf](file:///c:/Users/gino_/Downloads/ROUGH%20LOGO%20LEMA%20HEX.pdf)

---

## Parte 1 · Estado Real del Progreso (Migración Jalisco OS → CRM-BAM)

### 1.1 Semáforo de fases ejecutadas

| Fase / Oleada | Alcance | Estado | Avance real |
| :--- | :--- | :---: | :--- |
| **Oleada 0 · Limpieza y estabilización** | Eliminación de `.git`/`.next`/pesados, poda electoral/territorial, reparación de referencias, `CLAUDE.md`/`AGENTS.md` | **Completada (Verde)** | 100% verificado |
| **Oleada 1 · Núcleo de marca BAM** | Extracción vectorial directa del PDF (5 SVGs), `icon.png`, `apple-icon.png`, `manifest.ts`, Century Gothic local, `marca.ts`, `layout.tsx`, `AppShell.tsx`, `MarcaAcceso.tsx`, `/login` y `/register` | **Completada (Verde)** | 100% verificado |
| **Oleada 2 · Tema CSS, Tailwind y gráficas** | Tokens `bam.*` + remapeo tonal `blue`/`indigo` a Petróleo BAM, `globals.css`, `workspace-design.css`, `publico.css` (purga de ~520 líneas de CSS muerto), `graficas.tsx`, `AnalyticsClient.tsx`, `CapaDeCelebracion.tsx`, `boton-mas.ts`, `not-found.tsx`, `PantallaDeError.tsx` | **Completada (Verde)** | 100% verificado |
| **Oleada 3 · Barrido visual TSX y legales** | Encabezados BAM en `ResumenClient.tsx`, `LeaderProfileClient.tsx`, `PersonalLinkModal.tsx`, `QueEsEsto.tsx` y reescritura BAM en `/privacidad` y `/terminos` | **Completada (Verde)** | 100% verificado |
| **Oleada 4 · Sistema de tickets multi-cliente** | Migración SQL aditiva `0031` (preservando 100% de los datos existentes), roles `pm`/`especialista`/`cliente`, aislamiento estricto por cliente (pedidos, comentarios públicos y adjuntos), invitaciones de un solo uso SHA-256 cerrando el registro público (`403`), 5 departamentos BAM, portal `/mis-tickets`, `/mis-tickets/nuevo`, detalle `/tickets/[id]`, hilo público/interno, adjuntos de documentos y actualización de `/admin-incidencias` y `/reportes` | **Completada (Verde)** | 100% verificado |
| **Oleada 5 · Limpieza de deuda técnica y auditoría de datos** | Poda de `scripts/geo/`, `docs/cliente/`, `walkthrough.md` y 54 scripts heredados; retiro de 13 paquetes NPM huérfanos (`-86` paquetes en `node_modules`) con `pnpm-lock.yaml` sincronizado; retiro de modales/QRs muertos (`EnlaceBrigada`, `PersonalLinkModal`, `QrImagen`), glosario electoral muerto y warning de Tailwind; alineación de `.env*`, `docker-compose.yml`, `seed-data.ts`, `bootstrap.ts`, `qa-suite.ts` (`pnpm qa`), `README.md` y reporte `HALLAZGOS_Y_VERIFICACION_DATOS_BAM.txt` | **Completada (Verde)** | 100% verificado |

### 1.2 Diagnóstico técnico verificado (Oleadas 0–5 cerradas en verde)

| Comando / Comprobación | Resultado | Detalle exacto |
| :--- | :---: | :--- |
| `pnpm typecheck` (raíz) | **PASS** | 0 errores (`exit 0`) |
| `pnpm --filter @tonala/web exec tsc --noEmit` | **PASS** | 0 errores (`exit 0`) |
| `pnpm lint` (`eslint .` + `check-module-boundaries.mjs`) | **PASS** | 0 errores y 0 violaciones de fronteras (`exit 0`) |
| `pnpm test:unit` | **PASS** | **54/54 suites en verde · 431/431 pruebas pasando** (`exit 0`) |
| `vitest run apps/web/tests/imagenes-solo-propias.test.ts` | **PASS** | Validación de activos `/brand/bam-*.svg` en verde (2/2 pruebas, `exit 0`) |
| `pnpm build` (`next build`) | **PASS** | Build de producción limpio incluyendo `/mis-tickets`, `/mis-tickets/nuevo`, `/tickets/[id]`, `/api/auth/invitacion`, `/api/incidencias/[id]/comentarios`, `/icon.png`, `/apple-icon.png` y `/manifest.webmanifest` (`exit 0`) |

---

### 1.3 Inventario exacto de lo completado

#### Fase 1 — Eliminación física
- Eliminados: `.git`, `.next`, `apps/web/.next`, `apps/web/public/geo`, `apps/web/public/media`, `apps/web/public/plantilla-ciudadanos.xlsx`.

#### Fase 2 — Poda modular y preservación
- **Migración crítica:** `apps/web/app/api/map/reports/{route.ts,[id]/route.ts,bulk/route.ts}` movidos a `apps/web/app/api/incidencias/` (conviviendo con `api/incidencias/consulta/route.ts`).
- **Vistas eliminadas (9):** `(shell)/mapa`, `(shell)/estructura-electoral`, `(shell)/escucha-social`, `(shell)/administracion-municipal`, `(shell)/sin-municipio`, `(shell)/logistica`, `conoceme`, `registro`, `unirme`.
- **APIs eliminadas (8):** `api/map`, `api/electoral`, `api/escucha-social`, `api/public`, `api/prospectos`, `api/catalog`, `api/crm/colonies`, `api/equipo/buscar/secciones`.
- **Componentes eliminados (10):** `LocationPicker.tsx`, `AddressAutocomplete.tsx`, `ColonySelector.tsx`, `MarcaMunicipio.tsx`, `ConstelacionJalisco.tsx`, `BienvenidaConoceme.tsx`, `DomicilioDeLaCuenta.tsx`, `SeccionBuscable.tsx`, `LoQueHaPedido.tsx`, `equipo/componentes/Prospectos.tsx`.
- **Helpers y pruebas huérfanas eliminadas:** ~20 módulos en `apps/web/src/lib/` (mapas, secciones, municipios, escucha social, logística, prospectos, OSM, medios/videos públicos) + 13 suites exclusivas de módulos eliminados + 28 scripts de mapas/Voronoi/colonias en `scripts/`.
- **Módulos protegidos intactos (verificados):** `admin-incidencias/`, `avisar-incidencia/`, `historial-incidencias/`, `admin-equipos/`, `admin-usuarios/`, `crm/contacts/`, `auditoria/`, `analytics/`, `reportes/`, `resumen/`, `equipo/`, `api/upload/`, `lib/auditoria.ts`.

#### Fase 3 — Archivos ya reparados (32 archivos)
- **Shell y navegación (7):** [capacidades.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/capacidades.ts), [role-home.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/role-home.ts), [boton-mas.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/boton-mas.ts), [QuickCreateFab.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/QuickCreateFab.tsx), [AppShell.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/AppShell.tsx), [ShellWrapper.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/src/components/ShellWrapper.tsx), [layout.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/app/(shell)/layout.tsx).
- **Acceso, middleware y config (7):** [middleware.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/middleware.ts), [page.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/app/page.tsx), [login/page.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/app/login/page.tsx), [MarcaAcceso.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/src/components/MarcaAcceso.tsx), [marca.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/src/lib/marca.ts), [next.config.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/next.config.ts), [primeros-pasos.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/src/lib/primeros-pasos.ts).
- **Vistas y APIs ya reparadas antes del corte (9):** `admin-equipos/TableroEquipos.tsx`, `admin-equipos/TeamsClient.tsx`, `admin-incidencias/HojasDeIncidencia.tsx`, `admin-incidencias/TarjetaIncidencia.tsx`, `crm/contacts/[id]/EditarDomicilio.tsx`, `crm/contacts/[id]/page.tsx`, `api/auth/profile/route.ts`, `api/auth/register/route.ts`, `api/crm/contacts/[id]/territory/route.ts`.
- **Pruebas y scripts actualizados (9):** `role-home.test.ts`, `atajos-por-rol.test.ts`, `capacidades.test.ts`, `menu-claro.test.ts`, `problemas.test.ts`, `imagenes-solo-propias.test.ts`, `avisos-de-campo.test.ts`, `incidencias-brigadas.test.ts`, `matriz-incidencias.test.ts`, `scripts/test-ui-contrast.ts`.

---

### 1.4 Cierre de pendientes técnicos (todos resueltos en Oleada 0)

> [!TIP]
> **Todos los bloqueantes quedaron resueltos:** se corrigieron las regresiones en [AppShell.tsx](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/packages/ui/AppShell.tsx) (`BarChart` + prop `puedeReportar` para `QuickCreateFab`) y [qa-suite.ts](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/scripts/qa-suite.ts), se repararon los 21 archivos con imports rotos + 6 rutas muertas + 3 suites de integración, se movió la carga de entorno en `scripts/db/generate-*-sections.ts` dentro de sus funciones `run*` para desbloquear las pruebas de seeds, se actualizó `importar-ciudadanos.test.ts` tras borrar el `.xlsx`, y se reescribieron [CLAUDE.md](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/CLAUDE.md) y [AGENTS.md](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/AGENTS.md).

#### Hallazgo adicional del PDF para Oleada 1 (verificado con PyMuPDF)
- **Página 1 (`ROUGH LOGO LEMA HEX.pdf`):** contiene **5 trazos vectoriales nativos** separados (isotipo flama+plumilla, letras `B`, `A`, `M` y barra base) con `0` imágenes raster — extraídos directamente a SVGs limpios y favicons de alta resolución sin pérdida.
- **Página 2:** contiene el lema *"Existimos PARA SERVIR / CREAMOS PARA Vivir"* con las fuentes embebidas (`BillionDreams` + `CenturyGothic-BoldItalic`), exportado directamente a curvas SVG (`bam-lema-oscuro.svg`).
- **Permisos confirmados:** el socio de BAM confirmó plenos permisos sobre marca y tipografías; `Century Gothic` (`century-gothic-regular.ttf` y `century-gothic-bold.ttf`) quedó alojada localmente y conectada por `next/font/local`.

#### Deuda colateral opcional (para Oleada 4)
- Dependencias NPM de mapas sin uso en [apps/web/package.json](file:///c:/Users/gino_/Desktop/CRM-BAM/CRM-EL-main/apps/web/package.json): `leaflet`, `react-leaflet`, `leaflet.markercluster`, `react-leaflet-cluster`, `maplibre-gl`, `@turf/boolean-point-in-polygon`, `@turf/helpers`, `@types/leaflet*`.

---

## Parte 2 · Auditoría Integral de Cambio de Imagen a BAM

### 2.1 Identidad visual extraída de `ROUGH LOGO LEMA HEX.pdf`

| Elemento | Especificación del PDF | Observación de marca |
| :--- | :--- | :--- |
| **Isologotipo (Pág. 1)** | Flama en trazo abierto envolviendo una plumilla de diseño, sobre wordmark geométrico **`BAM`** + barra horizontal sólida debajo. Presentado en `#D72828` sobre blanco. | Comunica **energía creativa + oficio digital/diseño** (plumilla dentro de la flama). Ideal para una firma contratista de Diseño, Marketing, Multimedia, Programación y Soporte IT. |
| **Lema (Pág. 2)** | *"Existimos PARA SERVIR / CREAMOS PARA Vivir"* | Contraste dual: script fluida (`#EAE2B7`) en *"Existimos"* y *"Vivir"* + sans geométrica bold (`#FBBF48`) en *"PARA SERVIR"* y *"CREAMOS PARA"*. |
| **Tipografías (Pág. 3)** | 1. **Century Gothic** (sans geométrica)<br>2. **Billion Dreams** (script)<br>3. **OMAEWAMO REGULAR** (display modular cuadrada) | Century Gothic cargada en local (`next/font/local`); lema y logotipo vectorizados en SVG exactos del PDF. |
| **Paleta HEX (Pág. 3)** | `#0C3148` Petróleo Profundo · `#D72828` Rojo BAM · `#F07F12` Naranja Flama · `#FBBF48` Dorado Ámbar · `#EAE2B7` Arena Crema | Paleta cálida-editorial de alto contraste cuando `#0C3148` actúa como ancla oscura y `#D72828`/`#F07F12`/`#FBBF48` como energía de marca. |

---

### 2.2 Auditoría de Contraste y Accesibilidad (WCAG 2.1)

> [!CAUTION]
> **Regla crítica de accesibilidad aplicada:** La combinación de la página 2 del PDF (`#EAE2B7` y `#FBBF48` sobre fondo blanco) arroja **1.31:1** y **1.66:1**, incumpliendo WCAG AA. Igualmente, colocar el logotipo `#D72828` directamente sobre el fondo oscuro `#0C3148` arroja **2.73:1 (FAIL)**. Todo el tema aplicado en Oleadas 1–3 cumple estrictamente la matriz verificada siguiente.

#### Matriz matemática exacta (luminancia relativa WCAG 2.1)

| Par de colores | Ratio | Nivel WCAG | Dictamen de uso en CRM-BAM |
| :--- | :---: | :---: | :--- |
| `#0C3148` Petróleo sobre `#FFFFFF` Blanco | **13.56:1** | **AAA** | Texto principal, encabezados, topbar, sidebar oscura con texto blanco |
| `#0C3148` Petróleo sobre `#FAF8F2` Papel cálido | **12.77:1** | **AAA** | Fondo base del panel con tinta `#0C3148` |
| `#EAE2B7` Arena sobre `#0C3148` Petróleo | **10.37:1** | **AAA** | Texto secundario/suave y acento *"Existimos / Vivir"* sobre sidebar y login oscuro |
| `#FBBF48` Dorado sobre `#0C3148` Petróleo | **8.17:1** | **AAA** | Acentos activos en sidebar oscura y *"PARA SERVIR / CREAMOS PARA"* sobre oscuro |
| `#F07F12` Naranja sobre `#0C3148` Petróleo | **5.00:1** | **AA** | Íconos activos, indicadores en fondo oscuro, o texto `#0C3148` sobre botón `#F07F12` |
| `#D72828` Rojo BAM sobre `#FFFFFF` Blanco | **4.97:1** | **AA** | Logo principal sobre blanco, botón CTA rojo con texto blanco, badges de marca |
| `#D72828` Rojo BAM sobre `#FAF8F2` Papel cálido | **4.68:1** | **AA** | Logo y acentos sobre superficie papel cálido |
| `#9F4C04` Naranja Oscuro sobre `#FAF8F2` | **5.50:1** | **AA+** | Etiquetas, avisos y acentos cálidos legibles sobre fondo claro |
| `#D72828` Rojo BAM sobre `#0C3148` Petróleo | **2.73:1** | **FAIL** | Evitado: en fondos oscuros se usa versión `#FFFFFF`/`#FBBF48` |
| `#F07F12` Naranja sobre `#FFFFFF` Blanco | **2.71:1** | **FAIL** | Evitado para texto sobre claro; sustituido por `#9F4C04` |
| `#FBBF48` Dorado sobre `#FFFFFF` Blanco | **1.66:1** | **FAIL** | Solo como fondo con texto `#0C3148` o bordes decorativos |
| `#EAE2B7` Arena sobre `#FFFFFF` Blanco | **1.31:1** | **FAIL** | Solo como superficie suave de tarjetas/fondos secundarios con texto `#0C3148` |

---

### 2.3 Hoja de Ruta y Estado Final

```mermaid
flowchart LR
    O0["Oleada 0: Estabilizar Build\n✅ COMPLETADA"]
    O1["Oleada 1: Identidad Base\n✅ COMPLETADA"]
    O2["Oleada 2: Tema CSS y Gráficas\n✅ COMPLETADA"]
    O3["Oleada 3: Barrido UI y Legal\n✅ COMPLETADA"]
    O4["Oleada 4: Dominio BAM\n⏳ SIGUIENTE FASE"]

    O0 --> O1 --> O2 --> O3 --> O4
```

1. **Oleada 0 — Cierre del build limpio:** ✅ **Completada y verificada en verde.**
2. **Oleada 1 — Núcleo de marca BAM:** ✅ **Completada y verificada en verde.**
   - 5 SVGs vectoriales extraídos directamente del PDF en `apps/web/public/brand/bam-*.svg` (y retirados los 4 archivos legados `el-*` / `monograma-*`).
   - `apps/web/app/icon.png` (512×512), `apps/web/app/apple-icon.png` (180×180), `apps/web/app/manifest.ts`.
   - Tipografía Century Gothic local (`century-gothic-regular.ttf` y `century-gothic-bold.ttf`) conectada mediante `next/font/local` (cero peticiones externas).
   - Actualizados `marca.ts`, `RedesPublicas.tsx`, `tipografia-publica.ts`, `app/layout.tsx`, `AppShell.tsx`, `MarcaAcceso.tsx`, `login/*` y `register/*`.
3. **Oleada 2 — Re-tematizado de estilos globales, fuentes y gráficas:** ✅ **Completada y verificada en verde.**
   - `tailwind.config.ts` con tokens `bam.*`, fuente sans Century Gothic y remapeo tonal `blue`/`indigo` a Petróleo BAM.
   - `globals.css`, `workspace-design.css` y `publico.css` re-tematizados a la paleta BAM WCAG 2.1 AA/AAA, purgando ~520 líneas de CSS huérfano (Leaflet, `BienvenidaConoceme` y portada `/conoceme`).
   - Actualizados `analytics/graficas.tsx`, `analytics/AnalyticsClient.tsx`, `CapaDeCelebracion.tsx`, `packages/ui/boton-mas.ts`, `not-found.tsx` y `PantallaDeError.tsx`.
4. **Oleada 3 — Barrido visual TSX y páginas legales:** ✅ **Completada y verificada en verde.**
   - Actualizados encabezados y acentos en `resumen/ResumenClient.tsx`, `perfil/[id]/LeaderProfileClient.tsx`, `PersonalLinkModal.tsx` y `QueEsEsto.tsx`.
   - Reescritas `/privacidad` y `/terminos` para el dominio operativo y de seguridad de BAM / CRM-BAM.
5. **Oleada 4 — Sistema de tickets multi-cliente (preservando datos existentes):** ✅ **Completada y verificada en verde.**
   - **Migración SQL 100% aditiva (`db/migrations/0031_crm_bam_tickets_multi_cliente.sql`):** añade roles `pm`, `especialista` y `cliente` sin tocar roles legados; agrega `user_profiles.company_name`, tabla `user_invitations` (tokens con hash SHA-256), secuencia/trigger `BAM-XXXX` para `event_reports.ticket_code`, columnas `client_user_id`, `priority` y `due_at`, categorías BAM (`diseno`, `marketing`, `multimedia`, `programacion`, `soporte_it`) conservando las 15 categorías históricas, estados `en_revision` y `cambios_solicitados`, `activity_history.visibility` con valor por defecto `'internal'` para que ninguna nota histórica se filtre a clientes, y soporte `document` en `uploaded_files`.
   - **Aislamiento estricto por cliente:** el rol `cliente` solo accede a `/mis-tickets`, `/mis-tickets/nuevo`, `/tickets/[id]` (solo sus pedidos), `/perfil` y `/reportar-problema`; `incident-visibility.ts`, `contact-visibility.ts`, `permisos-incidencias.ts` y `archivos.ts` garantizan que nunca vea tickets, notas internas ni adjuntos de otros clientes ni módulos internos.
   - **Invitaciones emitidas solo por administración:** `POST /api/auth/register` rechaza cualquier alta pública sin invitación válida (`403`), `/admin-usuarios` genera enlaces de invitación de un solo uso con expiración de 7 días y auditoría (`user.invite`, `user.invite_accept`, `user.invite_revoke`).
   - **Flujo completo de tickets:** portal de cliente (`/mis-tickets`, `/mis-tickets/nuevo`), detalle unificado (`/tickets/[id]`) con entregables, aprobación o solicitud de cambios en estado `en_revision`, hilo de comentarios público/interno (`/api/incidencias/[id]/comentarios`), carga segura de documentos (`.pdf`, `.zip`, `.docx`, `.xlsx`, `.pptx`, `.txt`, `.csv` hasta 25 MB), bandeja operativa BAM (`/admin-incidencias`) con filtros por departamento/prioridad/cliente y alta interna (`/reportes`).
   - **Paso operativo pendiente en servidor de BD:** respaldar la base de datos y ejecutar `pnpm db:migrate` para aplicar la migración aditiva `0031`.
6. **Oleada 5 — Limpieza de deuda técnica y reporte de verificación de datos:** ✅ **Completada y verificada en verde.**
   - Eliminados `scripts/geo/`, `docs/cliente/`, `walkthrough.md`, 53 scripts obsoletos en `scripts/` y `scripts/db/`, y los componentes huérfanos `PersonalLinkModal.tsx` y `QrImagen.tsx` (enlaces QR rotos hacia `/unirme` y `/register`).
   - Desinstaladas 13 dependencias NPM sin uso (Leaflet, MapLibre, Turf, Playwright, Puppeteer, QRCode → `-86` paquetes en `node_modules`) y sincronizado `pnpm-lock.yaml`.
   - Corregido el glob de `apps/web/tailwind.config.ts` (eliminado el warning de escaneo en `next build`), actualizados `packages/config`, `.env*`, `docker-compose.yml` (conservando nombres de volúmenes para no desconectar datos existentes), `seed-data.ts`, `bootstrap.ts`, `scripts/qa-suite.ts` (`pnpm qa`) y `README.md`.
   - Documentados 12 hallazgos verificables de datos corporativos, legales, de cifrado, infraestructura y campos históricos en `HALLAZGOS_Y_VERIFICACION_DATOS_BAM.txt`.
