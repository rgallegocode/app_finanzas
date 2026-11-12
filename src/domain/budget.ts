import { addMonths } from '../lib/dates';
import type { Budget, MonthKey } from './types';

export const budgetId = (month: MonthKey, categoryId: string) => `${month}|${categoryId}`;

/**
 * Copia los presupuestos del mes anterior a `month`. Devuelve las filas a guardar: las del mes
 * anterior con el nuevo mes y, para las categorías que este mes tenían presupuesto y el anterior
 * no, un borrado (para que el resultado sea exactamente una copia).
 */
export function copyPreviousBudgets(all: Budget[], month: MonthKey, now: string): Budget[] {
  const prev = addMonths(month, -1);
  const previous = all.filter((b) => b.month === prev && !b.deleted);
  const current = all.filter((b) => b.month === month && !b.deleted);
  const copied = previous.map((b) => ({
    id: budgetId(month, b.categoryId),
    month,
    categoryId: b.categoryId,
    amount: b.amount,
    updatedAt: now,
    deleted: false,
  }));
  const kept = new Set(copied.map((b) => b.categoryId));
  const removed = current
    .filter((b) => !kept.has(b.categoryId))
    .map((b) => ({ ...b, deleted: true, updatedAt: now }));
  return [...copied, ...removed];
}
