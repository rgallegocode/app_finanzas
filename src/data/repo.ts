import { budgetAlert, type BudgetAlert } from '../domain/alerts';
import { budgetId, copyPreviousBudgets } from '../domain/budget';
import { generateDueExpenses, generateDueIncomes, periodStart } from '../domain/recurring';
import type {
  Budget,
  Category,
  Expense,
  Holding,
  Income,
  InvestmentOp,
  MonthKey,
  Recurring,
  Setting,
  Syncable,
} from '../domain/types';
import { monthOf, monthRange, todayISO } from '../lib/dates';
import type { TableName } from '../sync/sheetSchema';
import type { FinanzasDB } from './db';

/**
 * Todas las escrituras pasan por aquí: guardan en IndexedDB con una nueva marca updatedAt y
 * dejan la fila en la cola de pendientes, en una sola transacción. La sincronización con la hoja
 * ocurre después, en segundo plano.
 */

const nowISO = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

/** Avisa al motor de sincronización de que hay algo nuevo en la cola. */
type Listener = () => void;
const listeners = new Set<Listener>();
export function onLocalChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function save<T extends Syncable>(
  db: FinanzasDB,
  table: TableName,
  records: T[],
): Promise<void> {
  if (records.length === 0) return;
  await db.transaction('rw', [db.table(table), db.outbox], async () => {
    await db.table(table).bulkPut(records);
    if (db.tracksChanges) {
      await db.outbox.bulkPut(records.map((r) => ({ id: `${table}|${r.id}`, table, key: r.id })));
    }
  });
  listeners.forEach((fn) => fn());
}

function touch<T extends Syncable>(record: T): T {
  return { ...record, updatedAt: nowISO() };
}

// ---- Gastos ----

export async function addExpense(
  db: FinanzasDB,
  data: Pick<Expense, 'date' | 'amount' | 'categoryId' | 'note'>,
): Promise<Expense> {
  const now = nowISO();
  const expense: Expense = {
    id: newId(),
    ...data,
    recurringId: '',
    createdAt: now,
    updatedAt: now,
    deleted: false,
  };
  await save(db, 'expenses', [expense]);
  return expense;
}

export async function updateExpense(db: FinanzasDB, expense: Expense): Promise<void> {
  await save(db, 'expenses', [touch(expense)]);
}

export async function deleteExpense(db: FinanzasDB, expense: Expense): Promise<void> {
  await save(db, 'expenses', [touch({ ...expense, deleted: true })]);
}

export async function restoreExpense(db: FinanzasDB, expense: Expense): Promise<void> {
  await save(db, 'expenses', [touch({ ...expense, deleted: false })]);
}

/** Estado del presupuesto de la categoría del gasto, tras guardarlo (null si no hay que avisar). */
export async function budgetAlertFor(
  db: FinanzasDB,
  categoryId: string,
  date: string,
  today = todayISO(),
): Promise<BudgetAlert | null> {
  const month = monthOf(date);
  const budget = await db.budgets.get(budgetId(month, categoryId));
  if (!budget || budget.deleted) return null;
  const { start, end } = monthRange(month);
  const spent = (await db.expenses.where('date').between(start, end, true, true).toArray())
    .filter((e) => !e.deleted && e.categoryId === categoryId)
    .reduce((s, e) => s + e.amount, 0);
  return budgetAlert(budget.amount, spent, date, today);
}

// ---- Ingresos ----

export async function saveIncome(
  db: FinanzasDB,
  data: Pick<Income, 'date' | 'amount' | 'note' | 'categoryId'> & { id?: string },
): Promise<void> {
  const existing = data.id ? await db.incomes.get(data.id) : undefined;
  const now = nowISO();
  await save(db, 'incomes', [
    {
      ...data,
      id: data.id ?? newId(),
      // Editar la nómina de un mes no la desvincula de su recurrente.
      recurringId: existing?.recurringId ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deleted: false,
    },
  ]);
}

export async function deleteIncome(db: FinanzasDB, income: Income): Promise<void> {
  await save(db, 'incomes', [touch({ ...income, deleted: true })]);
}

export async function restoreIncome(db: FinanzasDB, income: Income): Promise<void> {
  await save(db, 'incomes', [touch({ ...income, deleted: false })]);
}

// ---- Recurrentes ----

export async function saveRecurring(
  db: FinanzasDB,
  data: Omit<Recurring, 'id' | 'updatedAt' | 'deleted' | 'generateFrom'> & { id?: string },
): Promise<Recurring> {
  const existing = data.id ? await db.recurring.get(data.id) : undefined;
  const today = todayISO();
  let generateFrom = existing?.generateFrom ?? periodStart(data.frequency, today);
  // Al reanudar uno pausado no se rellenan los cobros del tiempo en pausa.
  if (existing && !existing.active && data.active) generateFrom = today;
  // Si cambia la frecuencia o cada cuánto se cobra, se empieza a contar en el periodo actual
  // (si no, al pasar de «cada 3 meses» a «cada mes» se rellenarían los meses saltados).
  if (existing && (existing.frequency !== data.frequency || existing.interval !== data.interval))
    generateFrom = periodStart(data.frequency, today);
  const record: Recurring = {
    ...data,
    id: data.id ?? newId(),
    generateFrom,
    updatedAt: nowISO(),
    deleted: false,
  };
  await save(db, 'recurring', [record]);
  await generateRecurringExpenses(db);
  return record;
}

export async function setRecurringActive(
  db: FinanzasDB,
  r: Recurring,
  active: boolean,
): Promise<void> {
  await saveRecurring(db, { ...r, active });
}

export async function deleteRecurring(db: FinanzasDB, r: Recurring): Promise<void> {
  await save(db, 'recurring', [touch({ ...r, deleted: true, active: false })]);
}

/**
 * Genera los cobros pendientes de todos los recurrentes activos hasta hoy: gastos y, de los
 * recurrentes de ingreso, ingresos. Devuelve cuántas filas se crearon.
 */
export async function generateRecurringExpenses(
  db: FinanzasDB,
  today = todayISO(),
): Promise<number> {
  const recurring = await db.recurring.toArray();
  if (!recurring.some((r) => r.active && !r.deleted)) return 0;
  const existingExpenses = new Set(
    (await db.expenses.where('recurringId').notEqual('').primaryKeys()) as string[],
  );
  const existingIncomes = new Set(
    (await db.incomes.where('recurringId').notEqual('').primaryKeys()) as string[],
  );
  const expenses = generateDueExpenses(recurring, existingExpenses, today);
  const incomes = generateDueIncomes(recurring, existingIncomes, today);
  await save(db, 'expenses', expenses);
  await save(db, 'incomes', incomes);
  return expenses.length + incomes.length;
}

// ---- Presupuestos ----

export async function setBudget(
  db: FinanzasDB,
  month: MonthKey,
  categoryId: string,
  amount: number | null,
): Promise<void> {
  const id = budgetId(month, categoryId);
  const existing = await db.budgets.get(id);
  if (amount === null) {
    if (existing && !existing.deleted)
      await save(db, 'budgets', [touch({ ...existing, deleted: true })]);
    return;
  }
  const budget: Budget = { id, month, categoryId, amount, updatedAt: nowISO(), deleted: false };
  await save(db, 'budgets', [budget]);
}

/** Devuelve cuántas categorías se copiaron. */
export async function copyBudgetFromPreviousMonth(
  db: FinanzasDB,
  month: MonthKey,
): Promise<number> {
  const all = await db.budgets.toArray();
  const rows = copyPreviousBudgets(all, month, nowISO());
  await save(db, 'budgets', rows);
  return rows.filter((r) => !r.deleted).length;
}

// ---- Categorías ----

export async function saveCategory(
  db: FinanzasDB,
  data: Pick<Category, 'name' | 'icon' | 'color' | 'kind'> & { id?: string },
): Promise<void> {
  const all = await db.categories.toArray();
  const existing = all.find((c) => c.id === data.id);
  const order =
    existing?.order ??
    Math.max(-1, ...all.filter((c) => !c.deleted && c.kind === data.kind).map((c) => c.order)) + 1;
  await save(db, 'categories', [
    { ...existing, ...data, id: data.id ?? newId(), order, updatedAt: nowISO(), deleted: false },
  ]);
}

export async function deleteCategory(db: FinanzasDB, c: Category): Promise<void> {
  await save(db, 'categories', [touch({ ...c, deleted: true })]);
}

/** Intercambia la posición de una categoría con su vecina (dir = -1 sube, +1 baja). */
export async function moveCategory(
  db: FinanzasDB,
  categories: Category[],
  id: string,
  dir: -1 | 1,
) {
  const sorted = [...categories].sort((a, b) => a.order - b.order);
  const i = sorted.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return;
  // Renumeramos todo para que el orden quede compacto y estable.
  const reordered = [...sorted];
  [reordered[i], reordered[j]] = [reordered[j]!, reordered[i]!];
  const changed = reordered
    .map((c, order) => ({ c, order }))
    .filter(({ c, order }) => c.order !== order)
    .map(({ c, order }) => touch({ ...c, order }));
  await save(db, 'categories', changed);
}

// ---- Inversiones ----

export async function saveHolding(
  db: FinanzasDB,
  data: Pick<Holding, 'isin' | 'name' | 'color'> & { id?: string },
): Promise<Holding> {
  const all = await db.holdings.toArray();
  const existing = all.find((h) => h.id === data.id);
  const order =
    existing?.order ?? Math.max(-1, ...all.filter((h) => !h.deleted).map((h) => h.order)) + 1;
  const holding: Holding = {
    ...data,
    isin: data.isin.trim().toUpperCase(),
    id: data.id ?? newId(),
    order,
    updatedAt: nowISO(),
    deleted: false,
  };
  await save(db, 'holdings', [holding]);
  return holding;
}

/** Borra la inversión y sus operaciones (como lápidas, igual que los gastos). */
export async function deleteHolding(db: FinanzasDB, holding: Holding): Promise<void> {
  const ops = await db.investmentOps.where('holdingId').equals(holding.id).toArray();
  await save(db, 'holdings', [touch({ ...holding, deleted: true })]);
  await save(
    db,
    'investmentOps',
    ops.filter((o) => !o.deleted).map((o) => touch({ ...o, deleted: true })),
  );
}

export async function saveInvestmentOp(
  db: FinanzasDB,
  data: Pick<InvestmentOp, 'holdingId' | 'date' | 'type' | 'amount' | 'units' | 'note'> & {
    id?: string;
  },
): Promise<void> {
  const existing = data.id ? await db.investmentOps.get(data.id) : undefined;
  const now = nowISO();
  await save(db, 'investmentOps', [
    {
      ...data,
      id: data.id ?? newId(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deleted: false,
    },
  ]);
}

export async function deleteInvestmentOp(db: FinanzasDB, op: InvestmentOp): Promise<void> {
  await save(db, 'investmentOps', [touch({ ...op, deleted: true })]);
}

export async function restoreInvestmentOp(db: FinanzasDB, op: InvestmentOp): Promise<void> {
  await save(db, 'investmentOps', [touch({ ...op, deleted: false })]);
}

// ---- Ajustes sincronizados ----

/** Guarda un ajuste; con `null` lo borra. */
export async function setSetting(db: FinanzasDB, key: string, value: string | null): Promise<void> {
  const existing = await db.settings.get(key);
  if (value === null) {
    if (existing && !existing.deleted)
      await save(db, 'settings', [touch({ ...existing, deleted: true })]);
    return;
  }
  const setting: Setting = { id: key, value, updatedAt: nowISO(), deleted: false };
  await save(db, 'settings', [setting]);
}

// ---- Exportación ----

export async function allLiveExpenses(db: FinanzasDB): Promise<Expense[]> {
  return (await db.expenses.toArray()).filter((e) => !e.deleted);
}
