import { addDays, monthOf, monthRange, parseISODate, daysInMonth } from '../lib/dates';
import { nextOccurrence } from './schedule';
import type { Cents, ISODate, Recurring } from './types';

/** Objetivo de ahorro mensual: un porcentaje de los ingresos o una cantidad fija. */
export type SavingsGoal = { kind: 'percent'; value: number } | { kind: 'amount'; value: Cents };

/** Clave del objetivo en la tabla de ajustes. */
export const SAVINGS_GOAL_KEY = 'objetivoAhorro';

/** Texto guardado en la hoja <-> objetivo: "30%" o "500" (euros). */
export function parseGoal(text: string | undefined | null): SavingsGoal | null {
  const s = (text ?? '').trim().replace(',', '.');
  const pct = /^(\d+(?:\.\d+)?)\s*%$/.exec(s);
  if (pct) {
    const value = Number(pct[1]) / 100;
    return value > 0 && value < 1 ? { kind: 'percent', value } : null;
  }
  if (/^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0)
    return { kind: 'amount', value: Math.round(Number(s) * 100) };
  return null;
}

export function goalToText(goal: SavingsGoal): string {
  return goal.kind === 'percent'
    ? `${Math.round(goal.value * 1000) / 10}%`
    : String(goal.value / 100);
}

/** Céntimos que hay que reservar este mes según el objetivo. */
export function goalAmount(goal: SavingsGoal, income: Cents): Cents {
  return goal.kind === 'percent' ? Math.round(income * goal.value) : goal.value;
}

/** Cobros de recurrentes activos que aún faltan este mes (después de hoy). */
export function pendingRecurring(recurring: Recurring[], today: ISODate): Cents {
  const { end } = monthRange(monthOf(today));
  let total = 0;
  for (const r of recurring) {
    if (!r.active || r.deleted) continue;
    let from = addDays(today, 1);
    for (let i = 0; i < 6 && from <= end; i++) {
      const occ = nextOccurrence(r, from);
      if (occ.date > end) break;
      total += r.amount;
      from = addDays(occ.date, 1);
    }
  }
  return total;
}

export interface Allowance {
  /** Lo que el objetivo te pide guardar este mes. */
  saveTarget: Cents;
  /** Lo que aún puedes gastar sin romper el objetivo (negativo si ya lo has superado). */
  available: Cents;
  /** Días que quedan del mes, contando hoy. */
  daysLeft: number;
  /** Disponible por día hasta fin de mes (0 si ya no queda). */
  perDay: Cents;
}

/**
 * «Págate primero»: de lo que entra este mes, aparta el ahorro y lo ya comprometido en
 * recurrentes que faltan por cobrar; lo que queda es lo que puedes gastar.
 */
export function spendingAllowance(input: {
  income: Cents;
  spent: Cents;
  goal: SavingsGoal;
  pendingRecurring: Cents;
  today: ISODate;
}): Allowance {
  const saveTarget = goalAmount(input.goal, input.income);
  const available = input.income - saveTarget - input.spent - input.pendingRecurring;
  const { y, m, d } = parseISODate(input.today);
  const daysLeft = daysInMonth(y, m) - d + 1;
  return {
    saveTarget,
    available,
    daysLeft,
    perDay: available > 0 ? Math.floor(available / daysLeft) : 0,
  };
}
