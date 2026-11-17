import { intervalOf, type UpcomingCharge } from '../domain/schedule';
import type { Recurring } from '../domain/types';
import { fmt, t } from './config';

/** Textos de los recurrentes que se usan en varias pantallas. */

/** «Mensual» o, si no se cobra todos los periodos, «Cada 3 meses». */
export function frequencyLabel(r: Pick<Recurring, 'frequency' | 'interval'>): string {
  const n = intervalOf(r);
  return n > 1 ? t(`recurring.every.${r.frequency}`, { n }) : t(`recurring.freq.${r.frequency}`);
}

/**
 * «Próximo cobro: 200 € de Yqs, el 20 nov» (o la suma y los nombres si caen varios ese día).
 * Con `income`, «Próximo ingreso: …» (para la nómina).
 */
export function nextChargeText(charges: UpcomingCharge[], income = false): string | null {
  const first = charges[0];
  if (!first) return null;
  const date = fmt.date(first.date);
  if (charges.length === 1)
    return t(income ? 'recurring.nextIncome' : 'recurring.nextCharge', {
      amount: fmt.money(first.recurring.amount),
      name: first.recurring.name,
      date,
    });
  return t(income ? 'recurring.nextIncomeMany' : 'recurring.nextChargeMany', {
    amount: fmt.money(charges.reduce((sum, c) => sum + c.recurring.amount, 0)),
    names: charges.map((c) => c.recurring.name).join(', '),
    date,
  });
}
