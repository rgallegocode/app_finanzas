# Filtro Gastos / Ingresos en Movimientos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Selector «Todo · Gastos · Ingresos» bajo el buscador de Movimientos (Inicio) que filtra la lista del mes y los resultados de búsqueda.

**Architecture:** Estado local en `Home.tsx`. Antes de buscar y agrupar se vacía la lista excluida (`[]`), así `groupMovementsByDay` y el contador de resultados ya cuentan solo lo visible. Se reutiliza el patrón `.segmented` + `role="radiogroup"` de `Recurring.tsx:85`.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library (jsdom, modo demo).

**Spec:** `docs/superpowers/specs/2026-11-16-filtro-movimientos-design.md`

## Global Constraints

- Por defecto «Todo»: sin cambio de comportamiento.
- Textos en `src/i18n/es.ts` y `src/i18n/en.ts` (mismas claves).
- `npx prettier --write` sobre cada archivo tocado antes del commit.

## Review Focus

- Filtro «Ingresos» + búsqueda que solo encuentra gastos → mensaje «Ningún movimiento coincide…», no una lista vacía muda.
- Filtro «Ingresos» en un mes sin ingresos → mensaje «No hay ingresos este mes», no el mensaje genérico de «toca + para el primer gasto».
- Cambiar de filtro con varias páginas cargadas → el botón «Ver más» usa el total filtrado.

---

### Task 1: Selector de tipo en Movimientos

**Files:**

- Modify: `src/screens/Home.tsx` (estado, filtrado en líneas ~79-85, selector tras el `.search-box`, mensaje vacío)
- Modify: `src/i18n/es.ts`, `src/i18n/en.ts`
- Test: `src/App.test.tsx`

**Interfaces:**

- Produces: tipo local `type MovementFilter = 'all' | 'expense' | 'income'`; claves i18n `home.filterLabel`, `home.filterAll`, `home.filterExpenses`, `home.filterIncomes`, `home.emptyExpenses`, `home.emptyIncomes`.

- [ ] **Step 1: Test que falla** en `src/App.test.tsx`, junto a «busca gastos e ingresos en todos los meses»:

```tsx
it('filtra Movimientos por gastos o ingresos, también al buscar', async () => {
  const user = await openDemo();
  const income = () => screen.queryAllByText(/^\+[\d.]+,\d{2} €$/);
  const expense = () => screen.queryAllByText(/^−[\d.]+,\d{2} €$/);
  await user.click(screen.getByRole('radio', { name: 'Ingresos' }));
  expect(expense().length).toBe(0);
  await user.click(screen.getByRole('radio', { name: 'Gastos' }));
  expect(income().length).toBe(0);
  expect(expense().length).toBeGreaterThan(0);
  await user.type(screen.getByLabelText('Buscar movimientos'), 'nómina');
  expect(await screen.findByText(/Ningún movimiento coincide/)).toBeTruthy();
  await user.click(screen.getByRole('radio', { name: 'Todo' }));
  expect(await screen.findByText(/\d+ resultados?/)).toBeTruthy();
});
```

Ajustar el signo de gasto (`−` / `-`) a lo que pinte `MovementList` en el demo, comprobándolo antes.

- [ ] **Step 2:** `npx vitest run src/App.test.tsx -t "filtra Movimientos"` → FAIL (no existe el radio «Ingresos»).

- [ ] **Step 3: Implementar.**
  - `const [filter, setFilter] = useState<MovementFilter>('all')`.
  - Listas efectivas: gastos = `filter === 'income' ? [] : …`, ingresos = `filter === 'expense' ? [] : …`, aplicadas tanto a `results`/`incomeResults` como a `list`/`incomeList` **solo en la agrupación** (el resumen del mes sigue usando las listas completas).
  - Selector tras `.search-box`: `<div className="segmented" role="radiogroup" aria-label={t('home.filterLabel')}>` con tres `label > input[type=radio][name=movement-filter]`, como en `Recurring.tsx:85`. Solo si `loaded`.
  - Vacío sin buscar: si `total === 0` y `filter !== 'all'`, mostrar `home.emptyExpenses` / `home.emptyIncomes`; con `'all'` sigue `home.empty`.
  - Textos: es `Filtrar movimientos` / `Todo` / `Gastos` / `Ingresos` / `No hay gastos este mes.` / `No hay ingresos este mes.`; en `Filter transactions` / `All` / `Expenses` / `Income` / `No expenses this month.` / `No income this month.`

- [ ] **Step 4:** `npx vitest run src/App.test.tsx` → PASS (todo el archivo). Luego `npm run lint && npm run typecheck`.

- [ ] **Step 5: Revisar maquetación** a 320 px: `npm run test:e2e` (el selector no debe desbordar).

- [ ] **Step 6: Commit**

```bash
npx prettier --write src/screens/Home.tsx src/i18n/es.ts src/i18n/en.ts src/App.test.tsx docs/superpowers
git add -A src docs/superpowers
git commit -m "Filtro Todo/Gastos/Ingresos en Movimientos"
```
