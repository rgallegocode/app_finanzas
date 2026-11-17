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

/** Cada cuántos periodos se cobra (los datos antiguos no lo tienen: 1). */
export function intervalOf(r: Pick<Recurring, 'interval'>): number {
  return Math.max(1, Math.round(r.interval) || 1);
}

/** Primer cobro en `from` o después, como si se cobrara todos los periodos. */
function everyPeriod(r: Recurring, from: ISODate): Occurrence {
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

const monthIndex = (date: ISODate) => {
  const { y, m } = parseISODate(date);
  return y * 12 + (m - 1);
};
const dayNumber = (date: ISODate) => Date.UTC(...ymd(date)) / 86_400_000;
function ymd(date: ISODate): [number, number, number] {
  const { y, m, d } = parseISODate(date);
  return [y, m - 1, d];
}

/**
 * Primer cobro en `from` o después (y nunca antes de startDate). Con `interval` > 1 se cuenta
 * desde el primer cobro: mensual cada 3 con inicio el 15 de marzo y día 1 → 1 abr, 1 jul…
 * No tiene en cuenta la fecha de fin (ver nextCharge).
 */
export function nextOccurrence(r: Recurring, from: ISODate): Occurrence {
  const step = intervalOf(r);
  const candidate = everyPeriod(r, from);
  if (step === 1) return candidate;
  const first = everyPeriod(r, r.startDate);
  switch (r.frequency) {
    case 'monthly': {
      const k = monthIndex(candidate.date) - monthIndex(first.date);
      const target = monthIndex(first.date) + Math.ceil(k / step) * step;
      const date = dayInMonth(Math.floor(target / 12), (target % 12) + 1, r.chargeDay);
      return { date, period: date.slice(0, 7) };
    }
    case 'yearly': {
      const k = Number(candidate.date.slice(0, 4)) - Number(first.date.slice(0, 4));
      const year = Number(first.date.slice(0, 4)) + Math.ceil(k / step) * step;
      const date = dayInMonth(year, parseISODate(r.startDate).m, r.chargeDay);
      return { date, period: date.slice(0, 4) };
    }
    case 'weekly': {
      const k = Math.round((dayNumber(candidate.date) - dayNumber(first.date)) / 7);
      const date = addDays(candidate.date, (Math.ceil(k / step) * step - k) * 7);
      return { date, period: isoWeekKey(date) };
    }
  }
}

/** ¿Ya no habrá más cobros a partir de `date`? (pagos a plazos terminados). */
export function hasEnded(r: Recurring, date: ISODate): boolean {
  return !!r.endDate && r.endDate < date;
}

/** ¿Genera ingresos (la nómina) en vez de gastos? Los recurrentes de siempre son de gasto. */
export const isIncomeRecurring = (r: Pick<Recurring, 'kind'>): boolean => r.kind === 'income';

/** Solo los recurrentes de gasto: lo comprometido, lo que queda por cobrar, la auditoría… */
export const expenseRecurring = <T extends Pick<Recurring, 'kind'>>(list: T[]): T[] =>
  list.filter((r) => !isIncomeRecurring(r));

/** Solo los recurrentes de ingreso (nómina, alquiler que cobras…). */
export const incomeRecurring = <T extends Pick<Recurring, 'kind'>>(list: T[]): T[] =>
  list.filter(isIncomeRecurring);

/** Próximo cobro en `from` o después, o null si el recurrente termina antes. */
export function nextCharge(r: Recurring, from: ISODate): Occurrence | null {
  const occ = nextOccurrence(r, from);
  return r.endDate && occ.date > r.endDate ? null : occ;
}

/** Un cobro previsto de un recurrente. */
export interface UpcomingCharge {
  recurring: Recurring;
  date: ISODate;
}

/** Cobros previstos de los recurrentes activos entre `from` y `to` (incluidos), por fecha. */
export function chargesBetween(
  recurring: Recurring[],
  from: ISODate,
  to: ISODate,
): UpcomingCharge[] {
  const out: UpcomingCharge[] = [];
  for (const r of recurring) {
    if (!r.active || r.deleted) continue;
    let cursor = from;
    // Límite de seguridad: nunca más de ~10 años de cobros semanales.
    for (let guard = 0; guard < 600 && cursor <= to; guard++) {
      const occ = nextCharge(r, cursor);
      if (!occ || occ.date > to) break;
      out.push({ recurring: r, date: occ.date });
      cursor = addDays(occ.date, 1);
    }
  }
  return out.sort(
    (a, b) => a.date.localeCompare(b.date) || b.recurring.amount - a.recurring.amount,
  );
}

/**
 * Los próximos cobros después de hoy: todos los del primer día en que hay alguno (pueden caer
 * varios el mismo día). Vacío si no queda ninguno en el próximo año y pico.
 */
export function nextCharges(recurring: Recurring[], today: ISODate): UpcomingCharge[] {
  const upcoming = chargesBetween(recurring, addDays(today, 1), addDays(today, 400));
  const first = upcoming[0]?.date;
  return upcoming.filter((c) => c.date === first);
}

/** Cuotas que quedan después de hoy de un recurrente con fecha de fin (null si no termina). */
export function remainingInstallments(r: Recurring, today: ISODate): number | null {
  if (!r.endDate) return null;
  return chargesBetween([{ ...r, active: true }], addDays(today, 1), r.endDate).length;
}

/** Coste mensual equivalente: anual / 12, semanal × 52 / 12, y dividido entre el intervalo. */
export function monthlyEquivalent(amount: Cents, frequency: Frequency, interval = 1): Cents {
  const step = Math.max(1, interval);
  switch (frequency) {
    case 'monthly':
      return Math.round(amount / step);
    case 'yearly':
      return Math.round(amount / 12 / step);
    case 'weekly':
      return Math.round((amount * 52) / 12 / step);
  }
}

/** Suma mensual equivalente de los recurrentes activos (sin los plazos ya terminados). */
function monthlyTotal(recurring: Recurring[], today?: ISODate): Cents {
  return recurring
    .filter((r) => r.active && !(today && hasEnded(r, today)))
    .reduce((sum, r) => sum + monthlyEquivalent(r.amount, r.frequency, intervalOf(r)), 0);
}

/** Compromiso mensual de los recurrentes de gasto activos. */
export function totalMonthlyCommitted(recurring: Recurring[], today?: ISODate): Cents {
  return monthlyTotal(expenseRecurring(recurring), today);
}

/** Lo que entra al mes por recurrentes de ingreso activos (la nómina). */
export function totalMonthlyIncome(recurring: Recurring[], today?: ISODate): Cents {
  return monthlyTotal(incomeRecurring(recurring), today);
}
