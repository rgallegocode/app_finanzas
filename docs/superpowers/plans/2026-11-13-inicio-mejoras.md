# Mejoras de Inicio — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Inicio con cupo diario real, cierre de meses pasados, misma regla en modo presupuesto, categorías plegables y búsqueda/atajos ampliados.

**Architecture:** La lógica va en funciones puras de `src/domain/` (`goal.ts`, `search.ts`) con tests unitarios; `src/screens/Home.tsx` solo pinta. Textos nuevos en `src/i18n/es.ts`. Tests de interfaz en `src/App.test.tsx` (modo demo).

**Tech Stack:** React 18 + TypeScript estricto, Dexie (`useLiveQuery`), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-13-inicio-mejoras-design.md`

## Global Constraints

- Importes siempre en céntimos enteros (`Cents`); formato solo con `fmt.money` / `fmt.percent`.
- Todo texto visible sale de `src/i18n/es.ts` vía `t()`; nunca literales en componentes.
- Iconos de `lucide-react`, nunca emojis nuevos.
- Antes de cada commit: `npm run typecheck && npm run lint && npm test` en verde (y `npm run format` si Prettier se queja).
- Mensajes de commit en español, estilo de los existentes («Inicio: …»).

## Review Focus

1. Ya te habías pasado del mes antes de hoy y hoy gastas: cupo 0 y «Hoy te has pasado» con lo de hoy, sin cifras absurdas → test en Task 1.
2. Último día del mes (`daysLeft = 1`): el cupo es todo lo disponible → test en Task 1.
3. Un recurrente cobrado hoy no reduce el cupo de hoy → test en Task 1 (lo garantiza que `todaySpent` excluye `recurringId`; test de Home en Task 1).
4. Mes pasado sin ingresos ni presupuesto: el cierre muestra solo «Gastado», sin filas vacías ni NaN → test en Task 2.
5. Objetivo fijado pero sin ingresos y sin presupuesto: Inicio dice que apuntes ingresos en vez de ofrecer fijar objetivo otra vez → Task 5.

---

### Task 1: Cupo del día y presupuesto con recurrentes pendientes (puntos 1 y 3)

**Files:**

- Modify: `src/domain/goal.ts` (`homeSummary`, `HomeSummary`)
- Modify: `src/screens/Home.tsx` (tarjeta superior)
- Modify: `src/i18n/es.ts`
- Test: `src/domain/goal.test.ts`, `src/App.test.tsx`

**Interfaces:**

- Produces: `homeSummary(input)` acepta además `todaySpent: Cents` (gastos de hoy **sin** `recurringId`). `HomeSummary` añade `leftToday: Cents | null` (null fuera del mes en curso o sin `source`). `perDay` pasa a ser el cupo fijado al empezar el día.

- [ ] **Step 1: Tests en `goal.test.ts` (`describe('homeSummary')`, `base` gana `todaySpent: 0`)**

```ts
it('el cupo de hoy se fija al empezar el día y baja euro a euro', () => {
  // Presupuesto 1.000 €, gastado 500 € (20 € hoy), 18 días.
  const s = homeSummary({ ...base, todaySpent: 2000 });
  expect(s.perDay).toBe(Math.floor((50000 + 2000) / 18)); // 2888
  expect(s.leftToday).toBe(2888 - 2000);
});

it('si hoy te pasas del cupo, leftToday es negativo', () => {
  const s = homeSummary({ ...base, todaySpent: 5000 });
  expect(s.leftToday).toBe(Math.floor(55000 / 18) - 5000);
  expect(s.leftToday).toBeLessThan(0);
});

it('ya pasado del mes antes de hoy: cupo 0 y todo lo de hoy es exceso', () => {
  const s = homeSummary({ ...base, spent: 110000, todaySpent: 1500 });
  expect(s.perDay).toBe(0);
  expect(s.leftToday).toBe(-1500);
});

it('último día: el cupo es todo lo que queda', () => {
  const s = homeSummary({ ...base, today: '2026-11-30', todaySpent: 1000 });
  expect(s.daysLeft).toBe(1);
  expect(s.perDay).toBe(50000 + 1000);
  expect(s.leftToday).toBe(50000);
});

it('con presupuesto también descuenta los recurrentes por cobrar', () => {
  const s = homeSummary({ ...base, pendingRecurring: 9000 });
  expect(s).toMatchObject({ source: 'budget', available: 50000 - 9000 });
});

it('en un mes pasado no se descuentan recurrentes pendientes ni hay cupo', () => {
  const s = homeSummary({ ...base, month: '2026-10', pendingRecurring: 9000, todaySpent: 2000 });
  expect(s).toMatchObject({ available: 50000, perDay: null, leftToday: null });
});
```

Ajustar el test existente «sin objetivo usa el presupuesto» si cambia algo (con `pendingRecurring: 0` no debe cambiar).

- [ ] **Step 2: `npx vitest run src/domain/goal.test.ts`** → FAIL (`leftToday` undefined, `available` sin descontar).

- [ ] **Step 3: Implementar en `homeSummary`**
  - `available`: con `source === 'budget'` y mes en curso también resta `pendingRecurring` (mes pasado/futuro: `budgeted - spent`).
  - `perDay = daysLeft ? Math.max(0, Math.floor((available + todaySpent) / daysLeft)) : null`.
  - `leftToday = perDay === null ? null : perDay - todaySpent`.
  - Rama sin `source`: `leftToday: null`.

- [ ] **Step 4: `npx vitest run src/domain/goal.test.ts`** → PASS.

- [ ] **Step 5: Home**
  - Calcular `todaySpent = sumAmounts(list.filter(e => e.date === today && !e.recurringId))` y pasarlo.
  - Cifra grande: `fmt.money(Math.max(0, s.leftToday))`. Si `s.leftToday < 0`, debajo una línea `status-over` con `t('home.overToday', { amount: fmt.money(-s.leftToday) })`.
  - Resto (hasta fin de mes, ritmo, dinero del mes) sin cambios.
  - `es.ts`: `'home.overToday': 'Hoy te has pasado {amount}'`.

- [ ] **Step 6: Test de interfaz en `App.test.tsx`**

```ts
it('el cupo de hoy baja lo mismo que gastas hoy', async () => {
  const user = await openDemo();
  const card = () => screen.getByRole('region', { name: 'Hoy puedes gastar' });
  const before = within(card()).getByText(/€$/, { selector: '.available-total' }).textContent!;
  await user.click(screen.getByRole('button', { name: 'Añadir gasto' }));
  await user.type(await screen.findByLabelText(/Importe/), '1');
  await user.click(screen.getByRole('button', { name: /Cafés/ }));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByText(/Gasto guardado/);
  // Si el cupo era ≥ 1 €, baja exactamente 1,00 €; si no, aparece «Hoy te has pasado».
  // Convertir con parseo de «1.234,56 €» → céntimos y comparar.
});
```

Completar el parseo con un helper local `cents(text: string): number` dentro del test.

- [ ] **Step 7: `npm run typecheck && npm run lint && npm test`** → todo verde.

- [ ] **Step 8: Commit** `Inicio: el cupo de hoy baja con lo que gastas hoy y el presupuesto descuenta recurrentes pendientes`

---

### Task 2: Cierre de meses pasados (punto 2)

**Files:**

- Modify: `src/domain/goal.ts` (nueva `monthClose`)
- Modify: `src/screens/Home.tsx`
- Modify: `src/i18n/es.ts`
- Test: `src/domain/goal.test.ts`, `src/App.test.tsx`

**Interfaces:**

- Produces:

```ts
export interface MonthClose {
  spent: Cents;
  income: Cents;
  saved: Cents | null; // income − spent; null sin ingresos
  rate: number | null; // saved / income; null sin ingresos
  budgetLeft: Cents | null; // budgeted − spent; null sin presupuesto
  goalDiff: Cents | null; // saved − goalAmount(goal, income); null sin objetivo o sin ingresos
}
export function monthClose(input: {
  income: Cents;
  spent: Cents;
  budgeted: Cents;
  goal: SavingsGoal | null;
}): MonthClose;
```

- [ ] **Step 1: Tests**

```ts
describe('monthClose', () => {
  it('ahorro, presupuesto y objetivo', () => {
    expect(
      monthClose({
        income: 200000,
        spent: 150000,
        budgeted: 140000,
        goal: { kind: 'percent', value: 0.2 },
      }),
    ).toEqual({
      spent: 150000,
      income: 200000,
      saved: 50000,
      rate: 0.25,
      budgetLeft: -10000,
      goalDiff: 10000,
    });
  });
  it('sin ingresos ni presupuesto solo hay gastado', () => {
    expect(
      monthClose({ income: 0, spent: 30000, budgeted: 0, goal: { kind: 'amount', value: 50000 } }),
    ).toEqual({
      spent: 30000,
      income: 0,
      saved: null,
      rate: null,
      budgetLeft: null,
      goalDiff: null,
    });
  });
});
```

- [ ] **Step 2: `npx vitest run src/domain/goal.test.ts`** → FAIL (no existe `monthClose`).
- [ ] **Step 3: Implementar `monthClose`** (reutiliza `goalAmount`).
- [ ] **Step 4: Tests** → PASS.

- [ ] **Step 5: Home** — si `month < monthOf(today)` (comparación de `YYYY-MM` como texto), la tarjeta superior se sustituye por una `section.card.summary` con `aria-labelledby` a un `<p className="summary-label">` con `t('home.closeTitle', { month: fmt.month(month) })`, y un `<dl className="available-stats">` con filas `stat-row`:
  - «Gastado» siempre; «Ingresado» y «Ahorrado» (`{money} · {percent}`, `status-ok`/`status-over`) solo si `income > 0`.
  - Si `budgetLeft !== null`: línea `closeBudgetOk` (status-ok) o `closeBudgetOver` (status-over).
  - Si `goalDiff !== null`: `closeGoalOk` o `closeGoalShort`.
  - Textos:

```ts
'home.closeTitle': 'Cierre de {month}',
'home.closeSpent': 'Gastado',
'home.closeIncome': 'Ingresado',
'home.closeSaved': 'Ahorrado',
'home.closeBudgetOk': 'Dentro del presupuesto: sobraron {amount}',
'home.closeBudgetOver': 'Te pasaste {amount} del presupuesto',
'home.closeGoalOk': 'Objetivo de ahorro cumplido',
'home.closeGoalShort': 'Te faltaron {amount} para tu objetivo de ahorro',
```

- [ ] **Step 6: Test de interfaz**

```ts
it('un mes pasado muestra su cierre, no lo que puedes gastar', async () => {
  const user = await openDemo();
  await user.click(screen.getByRole('button', { name: 'Mes anterior' }));
  expect(await screen.findByText(/^Cierre de /)).toBeTruthy();
  expect(screen.queryByText(/puedes gastar/i)).toBeNull();
  expect(screen.getByText('Gastado')).toBeTruthy();
});
```

- [ ] **Step 7: `npm run typecheck && npm run lint && npm test`** → verde.
- [ ] **Step 8: Commit** `Inicio: cierre del mes en los meses pasados`

---

### Task 3: «Por categoría» con 4 filas y «Ver todas» (punto 4)

**Files:**

- Modify: `src/components/CategoryBars.tsx`
- Modify: `src/screens/Home.tsx`
- Modify: `src/i18n/es.ts`
- Test: `src/App.test.tsx`

**Interfaces:**

- Produces: `CategoryBars` acepta `limit?: number`. Sin `limit`, igual que hoy (Detalles no cambia). Con `limit` y más filas que el límite, muestra las `limit` mayores y un botón `btn btn-secondary full` con `aria-expanded`. Estado con `useHistoryState('catsExpanded', false)` (de `src/app/router.ts`), llamado siempre.

- [ ] **Step 1: Test de interfaz** (la demo tiene más de 4 categorías con gasto; si no, el test lo comprueba antes)

```ts
it('Inicio enseña 4 categorías y se puede desplegar el resto', async () => {
  const user = await openDemo();
  const region = await screen.findByRole('region', { name: 'Por categoría' });
  expect(within(region).getAllByRole('listitem')).toHaveLength(4);
  const more = within(region).getByRole('button', { name: /^Ver todas \(\d+\)$/ });
  await user.click(more);
  expect(within(region).getAllByRole('listitem').length).toBeGreaterThan(4);
  await user.click(within(region).getByRole('button', { name: 'Ver menos' }));
  expect(within(region).getAllByRole('listitem')).toHaveLength(4);
});
```

- [ ] **Step 2: `npx vitest run src/App.test.tsx`** → FAIL.
- [ ] **Step 3: Implementar** — textos `'home.showAllCats': 'Ver todas ({n})'` (n = total de categorías) y `'home.showLessCats': 'Ver menos'`; Home pasa `limit={4}`. El ancho de las barras sigue relativo a la mayor de todas.
- [ ] **Step 4: `npm run typecheck && npm run lint && npm test`** → verde (el test existente «al pulsar una categoría…» coge el primer botón de la región, que sigue siendo una categoría).
- [ ] **Step 5: Commit** `Inicio: cuatro categorías y opción de ver todas`

---

### Task 4: La búsqueda también encuentra ingresos (punto 5a)

**Files:**

- Modify: `src/domain/search.ts`
- Modify: `src/app/data.ts`
- Modify: `src/screens/Home.tsx`
- Modify: `src/i18n/es.ts`
- Test: `src/domain/search.test.ts`, `src/App.test.tsx`

**Interfaces:**

- Produces: `searchIncomes(incomes: Income[], query: string, limit = 200): Income[]` (nota o importe exacto, mismas reglas que `searchExpenses`, sin categoría; mismo orden). `useAllIncomes(enabled: boolean): Income[] | undefined` en `data.ts`, igual que `useAllExpenses`.

- [ ] **Step 1: Tests en `search.test.ts`**

```ts
describe('searchIncomes', () => {
  const inc = (date: string, cents: number, note: string) =>
    ({
      id: note,
      date,
      amount: cents,
      note,
      createdAt: `${date}T10:00:00.000Z`,
      updatedAt: '',
      deleted: false,
    }) as Income;
  const xs = [inc('2026-10-28', 215000, 'Nómina octubre'), inc('2026-11-03', 4500, 'Bizum cena')];
  it('busca en la nota sin tildes', () =>
    expect(searchIncomes(xs, 'nomina').map((i) => i.note)).toEqual(['Nómina octubre']));
  it('busca por importe exacto', () =>
    expect(searchIncomes(xs, '45').map((i) => i.note)).toEqual(['Bizum cena']));
});
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implementar** extrayendo de `searchExpenses` un helper privado compartido para normalizar la consulta (palabras + importe), sin duplicar lógica.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Home** — buscando, `groupMovementsByDay(results, incomeResults)`; el contador usa la suma de ambos. Textos: `'search.label': 'Buscar movimientos'`, `'search.empty': 'Ningún movimiento coincide con «{query}».'`, placeholder `'Buscar en todos los meses: nota, categoría o importe'` (igual).
- [ ] **Step 6: App test** — actualizar «busca gastos en todos los meses» a la etiqueta `'Buscar movimientos'` y el vacío a `/Ningún movimiento coincide/`; añadir búsqueda `'nómina'` → `/\d+ resultados?/`.
- [ ] **Step 7: `npm run typecheck && npm run lint && npm test`** → verde.
- [ ] **Step 8: Commit** `Inicio: la búsqueda también encuentra ingresos`

---

### Task 5: «Fijar objetivo de ahorro» desde Inicio (punto 5b)

**Files:**

- Modify: `src/components/SavingsGoal.tsx`
- Modify: `src/screens/Home.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**

- Produces: `export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void })` en `SavingsGoal.tsx`: `Sheet` + `GoalForm` con `initial = parseGoal(useSetting(SAVINGS_GOAL_KEY))`. `SavingsGoalSummary` pasa a usarlo.

- [ ] **Step 1: Test de interfaz** — la demo (`src/data/demo.ts`) siembra presupuesto del mes actual y objetivo. Tras `openDemo()`, vaciar ambos directamente en la base de la demo: `const db = new FinanzasDB(DB_NAMES.demo, false); await db.budgets.clear(); await db.settings.delete(SAVINGS_GOAL_KEY);` (comprobar nombres de tabla en `src/data/db.ts`; si `delete` deja el ajuste vivo para la UI, usar `setSetting(db, SAVINGS_GOAL_KEY, null)` de `src/data/repo.ts`). Entonces: aparecen los botones `Crear presupuesto` y `Fijar objetivo de ahorro`; pulsar el segundo abre el diálogo `Objetivo de ahorro mensual`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implementar en Home** el estado sin `source`:
  - Mes en curso, sin objetivo válido: `t('home.noBudget') · [Crear presupuesto] · [Fijar objetivo de ahorro]` (este abre `GoalSheet`).
  - Mes en curso, con objetivo pero `income === 0`: `t('goal.needIncome')` y `[Crear presupuesto]`.
  - Otros meses: como hoy (solo «Crear presupuesto»).
- [ ] **Step 4: `npm run typecheck && npm run lint && npm test`** → verde.
- [ ] **Step 5: Commit** `Inicio: fijar el objetivo de ahorro sin ir a Detalles`

---

### Final

- [ ] `npm run build` sin errores.
- [ ] Probar en el navegador en modo demo (`npm run dev`): mes actual, mes anterior, desplegar categorías, buscar «nómina», en claro y oscuro y a ancho de móvil.
