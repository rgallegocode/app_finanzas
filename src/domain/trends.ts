import { addMonths, daysInMonth, makeISODate, monthOf, parseISODate } from '../lib/dates';
import type { Cents, Expense, ISODate, MonthKey } from './types';

/** Total gastado en cada uno de los últimos `count` meses hasta `month` (incluido), del más antiguo al más reciente. */
export function monthlyTotals(
  expenses: Expense[],
  month: MonthKey,
  count = 6,
): { month: MonthKey; total: Cents }[] {
  const months = Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1));
  const totals = new Map(months.map((m) => [m, 0]));
  for (const e of expenses) {
    const m = monthOf(e.date);
    if (totals.has(m)) totals.set(m, totals.get(m)! + e.amount);
  }
  return months.map((m) => ({ month: m, total: totals.get(m)! }));
}

/** El mismo día del mes en otro mes (el 31 de marzo en febrero es el 28/29). */
function sameDayIn(month: MonthKey, day: number): ISODate {
  const { y, m } = parseISODate(`${month}-01`);
  return makeISODate(y, m, Math.min(day, daysInMonth(y, m)));
}

/** Gastos de `month` hasta el día `day` incluido. */
function upToDay(expenses: Expense[], month: MonthKey, day: number): Expense[] {
  const start = `${month}-01`;
  const end = sameDayIn(month, day);
  return expenses.filter((e) => e.date >= start && e.date <= end);
}

const sum = (xs: Expense[]) => xs.reduce((s, e) => s + e.amount, 0);

export interface PaceComparison {
  /** Gastado este mes hasta hoy. */
  current: Cents;
  /** Gastado el mes anterior hasta el mismo día. */
  previous: Cents;
  /** (actual − anterior) / anterior; null si el mes anterior no tenía gastos hasta ese día. */
  change: number | null;
}

/**
 * Compara el mes en curso con el anterior *a estas alturas*: comparar con el mes anterior completo
 * engaña (a día 10 siempre parecería que gastas menos).
 */
export function paceVsPreviousMonth(expenses: Expense[], today: ISODate): PaceComparison {
  const month = monthOf(today);
  const day = parseISODate(today).d;
  const current = sum(upToDay(expenses, month, day));
  const previous = sum(upToDay(expenses, addMonths(month, -1), day));
  return { current, previous, change: previous > 0 ? (current - previous) / previous : null };
}

export interface CategoryRise {
  categoryId: string;
  current: Cents;
  average: Cents;
  /** (actual − media) / media. */
  change: number;
}

/**
 * Categorías que más han subido este mes frente a la media de los 3 meses anteriores, siempre
 * comparando hasta el mismo día del mes. Solo cuenta subidas de al menos un 20 % y 10 €.
 */
export function risingCategories(expenses: Expense[], today: ISODate, limit = 3): CategoryRise[] {
  const month = monthOf(today);
  const day = parseISODate(today).d;
  const byCat = (xs: Expense[]) => {
    const map = new Map<string, Cents>();
    for (const e of xs) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amount);
    return map;
  };
  const current = byCat(upToDay(expenses, month, day));
  const past = [1, 2, 3].map((i) => byCat(upToDay(expenses, addMonths(month, -i), day)));

  const rises: CategoryRise[] = [];
  for (const [categoryId, amount] of current) {
    const average = Math.round(past.reduce((s, m) => s + (m.get(categoryId) ?? 0), 0) / 3);
    if (average <= 0) continue;
    const change = (amount - average) / average;
    if (change >= 0.2 && amount - average >= 1000)
      rises.push({ categoryId, current: amount, average, change });
  }
  return rises.sort((a, b) => b.current - b.average - (a.current - a.average)).slice(0, limit);
}
