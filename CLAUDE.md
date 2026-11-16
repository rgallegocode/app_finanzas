# Reglas del proyecto

## Nada llega a `main` sin pasar el CI

`main` está protegida en GitHub: no admite push directo (ni del administrador) y solo acepta
cambios por pull request cuando los checks `check` (lint, formato, tipos, tests) y `layout`
(e2e de maquetación) han pasado sobre la rama al día con `main`. Cada push a `main` despliega a
producción (GitHub Pages), así que esto garantiza que solo se publica código que pasa todo.

Flujo para cada cambio:

1. Crear una rama desde `main` actualizada (`git switch -c <rama>`), hacer commit y `git push -u origin <rama>`.
2. Abrir el PR y activar el merge automático: `gh pr create --fill && gh pr merge --squash --auto`.
   GitHub lo fusiona solo cuando el CI pasa; si falla, se queda abierto: arreglar y volver a hacer push.
3. Tras el merge: `git switch main && git pull`.

No hace falta correr la batería completa en local; el CI es la fuente de verdad.

## Antes de hacer commit

- Ejecutar `npx prettier --write` sobre todo archivo creado o modificado, incluidos los Markdown
  de `docs/` (planes y specs). Si no, el check `check` del PR falla.
- Para comprobar en local lo mismo que el CI: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run test:e2e`.
  En Windows sin Chromium de Playwright: `PW_CHANNEL=msedge npm run test:e2e` (usa el Edge instalado).
