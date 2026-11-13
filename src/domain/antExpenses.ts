import { addDays } from '../lib/dates';
import type { Cents, Expense, ISODate } from './types';

/** Un gasto «hormiga» es pequeño (hasta 15 €) y no es un recurrente. */
export const ANT_MAX_AMOUNT = 1500;
/** Solo cuentan los hábitos de al menos 2 veces por semana. */
export const ANT_MIN_PER_WEEK = 2;

export interface AntHabit {
  categoryId: string;
  perWeek: number;
  /** Lo que suma al año a este ritmo. */
  perYear: Cents;
}

/**
 * Gastos pequeños y frecuentes por categoría en los últimos `days` días (cafés, delivery…),
 * proyectados a un año. Uno a uno no se notan; al año, sí.
 */
export function antHabits(expenses: Expense[], today: ISODate, days = 90, limit = 3): AntHabit[] {
  const since = addDays(today, -(days - 1));
  const byCat = new Map<string, { count: number; total: Cents }>();
  for (const e of expenses) {
    if (e.deleted || e.recurringId || e.amount > ANT_MAX_AMOUNT) continue;
    if (e.date < since || e.date > today) continue;
    const c = byCat.get(e.categoryId) ?? { count: 0, total: 0 };
    c.count++;
    c.total += e.amount;
    byCat.set(e.categoryId, c);
  }
  return [...byCat.entries()]
    .map(([categoryId, { count, total }]) => ({
      categoryId,
      perWeek: (count / days) * 7,
      perYear: Math.round((total / days) * 365),
    }))
    .filter((h) => h.perWeek >= ANT_MIN_PER_WEEK)
    .sort((a, b) => b.perYear - a.perYear)
    .slice(0, limit);
}
