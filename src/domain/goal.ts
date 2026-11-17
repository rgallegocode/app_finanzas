import { addDays, monthOf, monthRange, parseISODate, daysInMonth } from '../lib/dates';
import { chargesBetween, expenseRecurring, incomeRecurring } from './schedule';
import type { Cents, ISODate, MonthKey, Recurring } from './types';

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

/** Cobros de recurrentes de gasto activos que aún faltan este mes (después de hoy). */
export function pendingRecurring(recurring: Recurring[], today: ISODate): Cents {
  const { end } = monthRange(monthOf(today));
  return chargesBetween(expenseRecurring(recurring), addDays(today, 1), end).reduce(
    (sum, c) => sum + c.recurring.amount,
    0,
  );
}

/** Ingresos de recurrentes (la nómina) que aún faltan por entrar este mes (después de hoy). */
export function pendingRecurringIncome(recurring: Recurring[], today: ISODate): Cents {
  const { end } = monthRange(monthOf(today));
  return chargesBetween(incomeRecurring(recurring), addDays(today, 1), end).reduce(
    (sum, c) => sum + c.recurring.amount,
    0,
  );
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

export interface HomeSummary {
  /** Lo que puedes gastar hasta fin de mes (negativo si te has pasado); null si no hay con qué. */
  available: Cents | null;
  /** De dónde sale `available`: tu objetivo de ahorro o el presupuesto del mes. */
  source: 'goal' | 'budget' | null;
  /**
   * Cupo del día, fijado al empezar el día: (`available` + gasto variable de hoy) repartido entre
   * los días que quedan. null fuera del mes en curso.
   */
  perDay: Cents | null;
  /** Lo que queda del cupo de hoy (negativo si hoy te has pasado); null fuera del mes en curso. */
  leftToday: Cents | null;
  /** Días que quedan del mes contando hoy; null fuera del mes en curso. */
  daysLeft: number | null;
  /**
   * Ritmo: lo que deberías llevar gastado a estas alturas menos lo que llevas (sin contar
   * recurrentes, que caen de golpe). Positivo = vas por debajo de lo previsto. null si no aplica.
   */
  pace: Cents | null;
  /** Dinero del mes: ingresos − gastos; null si no hay ingresos apuntados. */
  balance: Cents | null;
}

/**
 * Las cifras de Inicio. «Puedes gastar» usa el objetivo de ahorro si lo tienes (y hay ingresos)
 * en el mes en curso; si no, lo que te queda del presupuesto. Solo se muestra una de las dos.
 * En el mes en curso ambas descuentan los recurrentes que faltan por cobrar.
 */
export function homeSummary(input: {
  month: MonthKey;
  today: ISODate;
  income: Cents;
  spent: Cents;
  /** Parte de `spent` que son cobros de recurrentes. */
  recurringSpent: Cents;
  budgeted: Cents;
  goal: SavingsGoal | null;
  pendingRecurring: Cents;
  /** Gastos de hoy sin contar cobros de recurrentes (no se comen el cupo del día). */
  todaySpent: Cents;
}): HomeSummary {
  const current = input.month === monthOf(input.today);
  const balance = input.income > 0 ? input.income - input.spent : null;
  const { y, m, d } = parseISODate(input.today);
  const days = daysInMonth(y, m);
  const daysLeft = current ? days - d + 1 : null;

  // Lo que el mes te deja gastar en total, según el objetivo o el presupuesto.
  let source: HomeSummary['source'] = null;
  let allowance = 0;
  if (current && input.goal && input.income > 0) {
    source = 'goal';
    allowance = input.income - goalAmount(input.goal, input.income);
  } else if (input.budgeted > 0) {
    source = 'budget';
    allowance = input.budgeted;
  }
  if (!source)
    return {
      available: null,
      source,
      perDay: null,
      leftToday: null,
      daysLeft,
      pace: null,
      balance,
    };

  // Los recurrentes que faltan por cobrar ya están comprometidos, con objetivo o con presupuesto.
  const available = allowance - input.spent - (current ? input.pendingRecurring : 0);
  const perDay = daysLeft
    ? Math.max(0, Math.floor((available + input.todaySpent) / daysLeft))
    : null;
  const leftToday = perDay === null ? null : perDay - input.todaySpent;

  // Ritmo sobre el gasto variable: el reparto lineal no tiene sentido con el alquiler del día 1.
  let pace: Cents | null = null;
  const variableAllowance = allowance - input.recurringSpent - input.pendingRecurring;
  if (current && variableAllowance > 0) {
    const expected = Math.round((variableAllowance * d) / days);
    pace = expected - (input.spent - input.recurringSpent);
  }
  return { available, source, perDay, leftToday, daysLeft, pace, balance };
}

/** Cierre de un mes ya pasado: lo que gastaste, lo que ahorraste y si cumpliste. */
export interface MonthClose {
  spent: Cents;
  income: Cents;
  /** Ingresos − gastos; null sin ingresos. */
  saved: Cents | null;
  /** Ahorrado / ingresos; null sin ingresos. */
  rate: number | null;
  /** Presupuesto − gastado (negativo si te pasaste); null sin presupuesto. */
  budgetLeft: Cents | null;
  /** Ahorrado − lo que pedía el objetivo (negativo si no llegaste); null sin objetivo o ingresos. */
  goalDiff: Cents | null;
}

/** El objetivo es el actual: la app no guarda qué objetivo tenías cada mes. */
export function monthClose(input: {
  income: Cents;
  spent: Cents;
  budgeted: Cents;
  goal: SavingsGoal | null;
}): MonthClose {
  const { income, spent, budgeted, goal } = input;
  const saved = income > 0 ? income - spent : null;
  return {
    spent,
    income,
    saved,
    rate: saved !== null ? saved / income : null,
    budgetLeft: budgeted > 0 ? budgeted - spent : null,
    goalDiff: goal && saved !== null ? saved - goalAmount(goal, income) : null,
  };
}
