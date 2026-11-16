# Reglas del proyecto

## Antes de hacer commit o push

- Ejecutar `npx prettier --write` sobre todo archivo creado o modificado, incluidos los Markdown
  de `docs/` (planes y specs). El CI (`npm run format:check`) bloquea el despliegue a GitHub Pages
  si algún archivo no está formateado.
- Verificar con el mismo CI que corre en GitHub: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run test:e2e`.
  En Windows sin Chromium de Playwright: `PW_CHANNEL=msedge npm run test:e2e` (usa el Edge instalado).
