# Cómo contribuir

¡Gracias por querer mejorar Finanzas! La app prioriza **simplicidad, velocidad y claridad visual** por encima de funciones extra. Antes de una funcionalidad grande, abre una issue para hablarlo.

Fuera de alcance: ingresos, cuentas bancarias, sincronización con bancos, cuentas compartidas, multimoneda y analítica o seguimiento de usuarios.

## Arrancar en local

Requisitos: Node 20 o superior.

```bash
git clone https://github.com/rgallegocode/app_finanzas.git
cd app_finanzas
npm install
npm run dev
```

Abre `http://localhost:5173/app_finanzas/` y pulsa **Probar la demo**: no necesitas cuenta de Google para trabajar en la interfaz.

Para probar el inicio de sesión y la sincronización, crea tu propio Client ID (pasos en el [README](README.md#2-client-id-de-google-para-iniciar-sesión)) y ponlo en `.env.local`:

```bash
cp .env.example .env.local
# VITE_GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
```

## Antes de abrir un pull request

```bash
npm run lint
npm run format       # aplica Prettier
npm run typecheck
npm test
npm run test:e2e     # maquetación en móvil, tablet y ordenador (Playwright)
```

El CI ejecuta lo mismo en cada pull request. La primera vez, `npx playwright install chromium`
descarga el navegador de las pruebas (o usa el Edge instalado: `PW_CHANNEL=msedge npm run test:e2e`).
Si la prueba de maquetación falla, el informe del CI (artefacto `informe-maquetacion`) trae
una captura de cada pantalla en cada tamaño.

## Convenciones de código

- **TypeScript estricto.** Nada de `any` salvo casos justificados.
- **La lógica va fuera de React.** Cálculos, fusión, recurrentes y formato son funciones puras en `src/domain` y `src/lib`, con sus tests al lado (`*.test.ts`). Los componentes solo muestran datos y llaman a `src/data/repo.ts`.
- **Toda escritura pasa por `src/data/repo.ts`**, que actualiza `updatedAt` y encola la fila para sincronizar. No escribas en IndexedDB directamente desde la UI.
- **Importes en céntimos enteros.** Usa `parseAmount` para leer lo que escribe el usuario y `fmt.money` para mostrarlo.
- **Fechas como texto `aaaa-mm-dd`.** Usa las utilidades de `src/lib/dates.ts` (no dependen de la zona horaria).
- **Ningún texto fijo en los componentes:** todo va en `src/i18n/es.ts` y se usa con `t('clave')`.
- **Iconos SVG**, nunca emojis. Usa [Lucide](https://lucide.dev). Los iconos de categoría salen del catálogo de `src/components/categoryIcons.ts`.
- **Accesibilidad:** objetivos táctiles de 44 px o más, `aria-label` en los botones de solo icono, y la información nunca depende solo del color.
- **Si cambias el formato de la hoja**, sube `SCHEMA_VERSION` en `src/sync/sheetSchema.ts` y añade la migración correspondiente.
- Mensajes de commit cortos y en imperativo: «Añade exportación a CSV», «Corrige el cálculo del día 31».

## Añadir un idioma

1. Copia `src/i18n/es.ts` como, por ejemplo, `src/i18n/en.ts`, exporta `export const en: Messages = { ... }` y traduce los valores. TypeScript te avisará si falta alguna clave.
2. Regístralo en `src/i18n/index.ts`: `const catalogs = { es, en };`.
3. Traduce también la política de privacidad (`src/i18n/privacy.es.ts` → `privacy.en.ts`) y elige cuál mostrar en `src/screens/Privacy.tsx`.
4. El idioma activo sale de `settings.locale` en `src/app/config.ts`. Hoy es fijo (`es-ES`). Si añades un selector en Ajustes, guarda la elección en `localStorage` y úsala ahí. Fechas y moneda ya se formatean con `Intl` según ese locale.

## Informar de errores

Usa las plantillas de issues. **No incluyas capturas con tus gastos reales**: reproduce el error en modo demo si es posible.
