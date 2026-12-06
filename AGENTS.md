# Instrucciones para agentes — CRM-BAM

Este repositorio corresponde a **CRM-BAM**, el sistema de gestión de tickets, clientes y operaciones digitales de **BAM** (departamentos: Diseño, Marketing, Multimedia, Programación y Soporte IT; roles objetivo: `admin`, `pm`, `especialista`, `cliente`).

Antes de hacer cambios:
1. Lee [CLAUDE.md](CLAUDE.md) para comandos, arquitectura, reglas de seguridad, privacidad, auditoría y verificación obligatoria.
2. Consulta [docs/PROGRESO_Y_AUDITORIA_IMAGEN_BAM.md](docs/PROGRESO_Y_AUDITORIA_IMAGEN_BAM.md) para el estado de la migración y las directrices visuales WCAG de la marca BAM.
3. Verifica siempre con `pnpm typecheck`, `pnpm --filter @tonala/web exec tsc --noEmit`, `pnpm lint`, `pnpm test:unit` y `pnpm build`.
