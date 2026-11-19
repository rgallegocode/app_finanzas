import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useSyncExternalStore } from 'react';
import { localizedCategory, UNKNOWN_CATEGORY } from '../data/defaults';
import type {
  Budget,
  Category,
  CategoryKind,
  Expense,
  Holding,
  Income,
  InvestmentOp,
  ISODate,
  MonthKey,
  Recurring,
} from '../domain/types';
import { PRICES_META_KEY } from '../data/prices';
import { position, type Position } from '../domain/investments';
import type { PricesFile } from '../lib/prices';
import { addDays, addMonths, monthRange, todayISO } from '../lib/dates';
import type { SyncEngine, SyncState } from '../sync/engine';
import { t } from './config';
import { useDb } from './session';

/** Hooks reactivos sobre IndexedDB: la UI se actualiza sola al cambiar los datos (local o sincronizados). */

/** Categorías de gastos (por defecto) o de ingresos, en su orden. */
export function useCategories(kind: CategoryKind = 'expense'): Category[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () =>
      (await db.categories.orderBy('order').toArray())
        .filter((c) => !c.deleted && (c.kind ?? 'expense') === kind)
        .map((c) => localizedCategory(c)),
    [db, kind],
  );
}

export function useCategoryLookup(): (id: string) => Category {
  const db = useDb();
  const all = useLiveQuery(() => db.categories.toArray(), [db]) ?? [];
  const map = new Map(all.filter((c) => !c.deleted).map((c) => [c.id, localizedCategory(c)]));
  return (id) => map.get(id) ?? { ...UNKNOWN_CATEGORY, id, name: t('common.noCategory') };
}

export function useMonthExpenses(month: MonthKey): Expense[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const { start, end } = monthRange(month);
    return (await db.expenses.where('date').between(start, end, true, true).toArray()).filter(
      (e) => !e.deleted,
    );
  }, [db, month]);
}

/** Gastos de los últimos `months` meses hasta el final de `month` (para la evolución). */
export function useExpensesUntil(month: MonthKey, months: number): Expense[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const start = monthRange(addMonths(month, -(months - 1))).start;
    const { end } = monthRange(month);
    return (await db.expenses.where('date').between(start, end, true, true).toArray()).filter(
      (e) => !e.deleted,
    );
  }, [db, month, months]);
}

/** Todos los gastos (solo se carga mientras hay una búsqueda activa). */
export function useAllExpenses(enabled: boolean): Expense[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => (enabled ? (await db.expenses.toArray()).filter((e) => !e.deleted) : []),
    [db, enabled],
  );
}

/** Todos los ingresos (solo se carga mientras hay una búsqueda activa). */
export function useAllIncomes(enabled: boolean): Income[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => (enabled ? (await db.incomes.toArray()).filter((i) => !i.deleted) : []),
    [db, enabled],
  );
}

/** Ingresos de los últimos `months` meses hasta el final de `month` (para la tasa de ahorro). */
export function useIncomesUntil(month: MonthKey, months: number): Income[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const start = monthRange(addMonths(month, -(months - 1))).start;
    const { end } = monthRange(month);
    return (await db.incomes.where('date').between(start, end, true, true).toArray()).filter(
      (i) => !i.deleted,
    );
  }, [db, month, months]);
}

export function useMonthIncomes(month: MonthKey): Income[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const { start, end } = monthRange(month);
    return (await db.incomes.where('date').between(start, end, true, true).toArray()).filter(
      (i) => !i.deleted,
    );
  }, [db, month]);
}

export function useIncome(id: string | null): Income | null | undefined {
  const db = useDb();
  return useLiveQuery(async () => (id ? ((await db.incomes.get(id)) ?? null) : null), [db, id]);
}

export function useRecentExpenses(days = 90): Expense[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const since = addDays(todayISO(), -days);
    return (await db.expenses.where('date').aboveOrEqual(since).toArray()).filter(
      (e) => !e.deleted,
    );
  }, [db, days]);
}

export function useExpense(id: string | null): Expense | null | undefined {
  const db = useDb();
  return useLiveQuery(async () => (id ? ((await db.expenses.get(id)) ?? null) : null), [db, id]);
}

export function useBudgets(month: MonthKey): Budget[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => (await db.budgets.where('month').equals(month).toArray()).filter((b) => !b.deleted),
    [db, month],
  );
}

export function useRecurring(): Recurring[] | undefined {
  const db = useDb();
  return useLiveQuery(async () => (await db.recurring.toArray()).filter((r) => !r.deleted), [db]);
}

export function useHoldings(): Holding[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => (await db.holdings.orderBy('order').toArray()).filter((h) => !h.deleted),
    [db],
  );
}

export function useInvestmentOps(): InvestmentOp[] | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => (await db.investmentOps.toArray()).filter((o) => !o.deleted),
    [db],
  );
}

export function usePrices(): PricesFile | null | undefined {
  const db = useDb();
  return useLiveQuery(
    async () => ((await db.meta.get(PRICES_META_KEY))?.value as PricesFile | undefined) ?? null,
    [db],
  );
}

/** Posiciones calculadas con las operaciones y los últimos precios. */
export function usePortfolio(): {
  holdings: Holding[] | undefined;
  ops: InvestmentOp[] | undefined;
  prices: PricesFile | null | undefined;
  positions: Position[];
} {
  const holdings = useHoldings();
  const ops = useInvestmentOps();
  const prices = usePrices();
  const positions = useMemo(() => {
    const byHolding = new Map<string, InvestmentOp[]>();
    for (const o of ops ?? [])
      byHolding.set(o.holdingId, [...(byHolding.get(o.holdingId) ?? []), o]);
    return (holdings ?? []).map((h) =>
      position(h, byHolding.get(h.id) ?? [], prices?.quotes[h.isin]),
    );
  }, [holdings, ops, prices]);
  return { holdings, ops, prices, positions };
}

/** Gastos e ingresos desde `from` (incluido), para el saldo de cuentas. Sin fecha, nada. */
export function useMovementsSince(
  from: ISODate | null,
): { expenses: Expense[]; incomes: Income[] } | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    if (!from) return { expenses: [], incomes: [] };
    const [expenses, incomes] = await Promise.all([
      db.expenses.where('date').aboveOrEqual(from).toArray(),
      db.incomes.where('date').aboveOrEqual(from).toArray(),
    ]);
    return {
      expenses: expenses.filter((e) => !e.deleted),
      incomes: incomes.filter((i) => !i.deleted),
    };
  }, [db, from]);
}

/** Valor de un ajuste sincronizado ('' mientras carga o si no existe). */
export function useSetting(key: string): string | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const s = await db.settings.get(key);
    return s && !s.deleted ? s.value : '';
  }, [db, key]);
}

export function useMeta<T>(key: string): T | undefined {
  const db = useDb();
  return useLiveQuery(async () => (await db.meta.get(key))?.value as T | undefined, [db, key]);
}

const IDLE: SyncState = { status: 'idle', pending: 0, lastSyncAt: null, error: null };
const noop = () => () => undefined;

export function useSyncState(engine: SyncEngine | null): SyncState {
  return useSyncExternalStore(engine?.subscribe ?? noop, engine?.getState ?? (() => IDLE));
}
