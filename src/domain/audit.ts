import { parseISODate } from '../lib/dates';
import { expenseRecurring, hasEnded, intervalOf } from './schedule';
import type { Cents, Frequency, ISODate, Recurring } from './types';

/** Categoría por defecto de las suscripciones (src/data/defaults.ts). */
export const SUBSCRIPTIONS_CATEGORY = 'suscripciones';
/** A partir de cuántos meses activa se pregunta «¿sigues usando esto?». */
export const REVIEW_AFTER_MONTHS = 6;

/** Coste de un año: mensual × 12, semanal × 52, dividido entre el intervalo (cada N periodos). */
export function annualCost(amount: Cents, frequency: Frequency, interval = 1): Cents {
  const step = Math.max(1, interval);
  switch (frequency) {
    case 'monthly':
      return Math.round((amount * 12) / step);
    case 'yearly':
      return Math.round(amount / step);
    case 'weekly':
      return Math.round((amount * 52) / step);
  }
}

/** Meses completos entre dos fechas. */
export function monthsBetween(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  return (b.y - a.y) * 12 + (b.m - a.m) - (b.d < a.d ? 1 : 0);
}

export interface AuditItem {
  recurring: Recurring;
  annual: Cents;
  monthsActive: number;
  /** Suscripción activa desde hace tiempo: merece la pena revisar si se sigue usando. */
  review: boolean;
}

export interface SubscriptionAudit {
  /** Coste anual de todos los recurrentes de gasto activos. */
  annualTotal: Cents;
  /** Coste anual de los de la categoría Suscripciones. */
  subscriptionsAnnual: Cents;
  /** Activos, del más caro al más barato al año. */
  items: AuditItem[];
}

export function subscriptionAudit(recurring: Recurring[], today: ISODate): SubscriptionAudit {
  const items = expenseRecurring(recurring)
    .filter((r) => r.active && !r.deleted && !hasEnded(r, today))
    .map((r) => {
      const monthsActive = Math.max(0, monthsBetween(r.startDate, today));
      return {
        recurring: r,
        annual: annualCost(r.amount, r.frequency, intervalOf(r)),
        monthsActive,
        review: r.categoryId === SUBSCRIPTIONS_CATEGORY && monthsActive >= REVIEW_AFTER_MONTHS,
      };
    })
    .sort((a, b) => b.annual - a.annual);
  return {
    annualTotal: items.reduce((s, i) => s + i.annual, 0),
    subscriptionsAnnual: items
      .filter((i) => i.recurring.categoryId === SUBSCRIPTIONS_CATEGORY)
      .reduce((s, i) => s + i.annual, 0),
    items,
  };
}
