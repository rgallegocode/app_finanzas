import { daysInMonth, monthOf, parseISODate } from '../lib/dates';
import { budgetStatus } from './stats';
import type { Cents, ISODate } from './types';

export interface BudgetAlert {
  status: 'warning' | 'over';
  ratio: number;
  /** Lo que te has pasado (solo si status = over). */
  overBy: Cents;
  /** Días que faltan para acabar el mes, si el gasto es del mes en curso. */
  daysLeft: number | null;
}

/**
 * Aviso al apuntar un gasto: si con él la categoría llega al 75 % de su presupuesto (ámbar) o lo
 * supera (rojo). Usa la misma regla que las barras de Presupuesto. Sin presupuesto, no avisa.
 */
export function budgetAlert(
  budget: Cents | null,
  spent: Cents,
  expenseDate: ISODate,
  today: ISODate,
): BudgetAlert | null {
  if (budget === null || budget <= 0) return null;
  const status = budgetStatus(spent, budget);
  if (status === 'ok') return null;
  let daysLeft: number | null = null;
  if (monthOf(expenseDate) === monthOf(today)) {
    const { y, m, d } = parseISODate(today);
    daysLeft = daysInMonth(y, m) - d;
  }
  return {
    status,
    ratio: spent / budget,
    overBy: Math.max(0, spent - budget),
    daysLeft,
  };
}
