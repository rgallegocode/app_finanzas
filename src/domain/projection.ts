import { addMonths, monthOf } from '../lib/dates';
import { daysBetween } from './investments';
import type { Cents, ISODate, InvestmentOp, MonthKey } from './types';

/** Aportaciones netas (compras − ventas) de un mes. Lo invertido cuenta como ahorro, no como gasto. */
export function netInvested(ops: InvestmentOp[], month: MonthKey): Cents {
  return ops
    .filter((o) => !o.deleted && monthOf(o.date) === month)
    .reduce((s, o) => s + (o.type === 'buy' ? o.amount : -o.amount), 0);
}

/**
 * Aportación mensual media de los últimos 12 meses completos (o desde la primera operación si
 * hace menos). Es la base de la proyección: lo que vienes invirtiendo de verdad.
 */
export function averageMonthlyContribution(ops: InvestmentOp[], today: ISODate): Cents {
  const live = ops.filter((o) => !o.deleted);
  if (live.length === 0) return 0;
  const first = live.reduce((m, o) => (o.date < m ? o.date : m), live[0]!.date);
  const thisMonth = monthOf(today);
  const months = Math.min(12, Math.max(1, Math.round(daysBetween(first, today) / 30.44)));
  let total = 0;
  for (let i = 1; i <= months; i++) total += netInvested(live, addMonths(thisMonth, -i));
  // Si todo es de este mes (cartera recién creada), se usa lo de este mes.
  if (total === 0) total = netInvested(live, thisMonth) * months;
  return Math.max(0, Math.round(total / months));
}

/**
 * Valor futuro con interés compuesto mensual: lo que ya tienes más una aportación fija cada mes.
 * FV = PV·(1+i)^n + PMT·((1+i)^n − 1)/i, con i el tipo mensual equivalente al anual.
 */
export function projectValue(
  present: Cents,
  monthly: Cents,
  annualRate: number,
  years: number,
): Cents {
  const n = years * 12;
  const i = Math.pow(1 + annualRate, 1 / 12) - 1;
  if (i === 0) return present + monthly * n;
  const growth = Math.pow(1 + i, n);
  return Math.round(present * growth + (monthly * (growth - 1)) / i);
}

export interface ProjectionPoint {
  year: number;
  /** Lo que habrás puesto tú: lo que ya tienes más las aportaciones. */
  contributed: Cents;
  /** Valor estimado con el interés compuesto. */
  value: Cents;
  /** Rentabilidad generada solo durante ese año (0 en el año 0). */
  yearGain: Cents;
}

/** Un punto por año, del 0 (hoy) al `years`, para dibujar la gráfica de la proyección. */
export function projectionSeries(
  present: Cents,
  monthly: Cents,
  annualRate: number,
  years: number,
): ProjectionPoint[] {
  const points: ProjectionPoint[] = [];
  for (let year = 0; year <= years; year++) {
    const value = projectValue(present, monthly, annualRate, year);
    const prev = points[year - 1];
    points.push({
      year,
      contributed: present + monthly * 12 * year,
      value,
      yearGain: prev ? value - prev.value - monthly * 12 : 0,
    });
  }
  return points;
}
