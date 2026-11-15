import type { Cents, Expense, ISODate, Income, InvestmentOp } from './types';

/** Clave del saldo de cuentas en la tabla de ajustes. */
export const CASH_BALANCE_KEY = 'saldoCuentas';

/**
 * Saldo que el usuario dijo tener en sus cuentas en un momento dado. A partir de ahí la app
 * suma ingresos, resta gastos y descuenta lo que se mueve hacia/desde las inversiones.
 */
export interface CashAnchor {
  amount: Cents;
  /** Día en que se fijó el saldo. */
  date: ISODate;
  /** Momento exacto (ISO) en que se fijó: separa los apuntes de ese mismo día. */
  at: string;
}

export function parseCashAnchor(text: string | undefined | null): CashAnchor | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as Partial<CashAnchor>;
    if (
      typeof v.amount === 'number' &&
      Number.isInteger(v.amount) &&
      typeof v.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
      typeof v.at === 'string'
    )
      return { amount: v.amount, date: v.date, at: v.at };
  } catch {
    /* texto no válido: como si no hubiera saldo */
  }
  return null;
}

export function cashAnchorToText(anchor: CashAnchor): string {
  return JSON.stringify(anchor);
}

/**
 * ¿Este apunte ya estaba reflejado en el saldo que se indicó? Lo fechado antes del día del
 * saldo, sí (el banco ya lo tenía). Lo de ese mismo día, solo si se apuntó antes de fijarlo.
 * Lo fechado después, nunca.
 */
function counts(anchor: CashAnchor, m: { date: ISODate; createdAt: string }): boolean {
  if (m.date > anchor.date) return true;
  if (m.date < anchor.date) return false;
  return m.createdAt > anchor.at;
}

/** Dinero en cuentas ahora: el saldo indicado más lo que ha entrado y salido desde entonces. */
export function cashBalance(
  anchor: CashAnchor,
  movements: { expenses: Expense[]; incomes: Income[]; ops: InvestmentOp[] },
): Cents {
  let total = anchor.amount;
  for (const i of movements.incomes) if (!i.deleted && counts(anchor, i)) total += i.amount;
  for (const e of movements.expenses) if (!e.deleted && counts(anchor, e)) total -= e.amount;
  for (const o of movements.ops)
    if (!o.deleted && counts(anchor, o)) total += o.type === 'sell' ? o.amount : -o.amount;
  return total;
}
