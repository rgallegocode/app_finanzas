import {
  addDays,
  daysInMonth,
  isoWeekKey,
  isoWeekday,
  makeISODate,
  parseISODate,
} from '../lib/dates';
import type { Cents, Frequency, ISODate, Recurring } from './types';

/** Una fecha de cobro concreta de un recurrente y la clave de su periodo. */
export interface Occurrence {
  date: ISODate;
  /** 2026-11 (mensual), 2026 (anual) o 2026-W46 (semanal). */
  period: string;
}

/** Cobro de un mes concreto: si el día no existe (31 en abril) se usa el último del mes. */
function dayInMonth(y: number, m: number, day: number): ISODate {
  return makeISODate(y, m, Math.min(day, daysInMonth(y, m)));
}

/** Primer cobro en `from` o después (y nunca antes de startDate). */
export function nextOccurrence(r: Recurring, from: ISODate): Occurrence {
  const start = from > r.startDate ? from : r.startDate;
  const { y, m } = parseISODate(start);

  switch (r.frequency) {
    case 'monthly': {
      let date = dayInMonth(y, m, r.chargeDay);
      if (date < start)
        date = m === 12 ? dayInMonth(y + 1, 1, r.chargeDay) : dayInMonth(y, m + 1, r.chargeDay);
      return { date, period: date.slice(0, 7) };
    }
    case 'yearly': {
      const month = parseISODate(r.startDate).m;
      let date = dayInMonth(y, month, r.chargeDay);
      if (date < start) date = dayInMonth(y + 1, month, r.chargeDay);
      return { date, period: date.slice(0, 4) };
    }
    case 'weekly': {
      const diff = (r.chargeDay - isoWeekday(start) + 7) % 7;
      const date = addDays(start, diff);
      return { date, period: isoWeekKey(date) };
    }
  }
}

/** Coste mensual equivalente: anual / 12, semanal × 52 / 12. */
export function monthlyEquivalent(amount: Cents, frequency: Frequency): Cents {
  switch (frequency) {
    case 'monthly':
      return amount;
    case 'yearly':
      return Math.round(amount / 12);
    case 'weekly':
      return Math.round((amount * 52) / 12);
  }
}

export function totalMonthlyCommitted(recurring: Recurring[]): Cents {
  return recurring
    .filter((r) => r.active)
    .reduce((sum, r) => sum + monthlyEquivalent(r.amount, r.frequency), 0);
}
