import { describe, expect, it } from 'vitest';
import {
  averageSavingsRate,
  monthlySavings,
  monthlyTotals,
  paceVsPreviousMonth,
  risingCategories,
} from './trends';
import type { Expense } from './types';

let n = 0;
const exp = (date: string, euros: number, categoryId = 'cafes'): Expense => ({
  id: `e${++n}`,
  date,
  amount: euros * 100,
  categoryId,
  note: '',
  recurringId: '',
  createdAt: `${date}T10:00:00.000Z`,
  updatedAt: '',
  deleted: false,
});

describe('monthlyTotals', () => {
  it('devuelve los últimos meses en orden, con ceros donde no hay gastos', () => {
    const totals = monthlyTotals(
      [exp('2026-11-02', 10), exp('2026-11-20', 5), exp('2026-09-01', 7), exp('2026-01-01', 99)],
      '2026-11',
      3,
    );
    expect(totals).toEqual([
      { month: '2026-09', total: 700 },
      { month: '2026-10', total: 0 },
      { month: '2026-11', total: 1500 },
    ]);
  });
});

describe('paceVsPreviousMonth', () => {
  it('compara hasta el mismo día del mes, no con el mes completo', () => {
    const r = paceVsPreviousMonth(
      [
        exp('2026-11-05', 120),
        exp('2026-10-04', 100),
        exp('2026-10-25', 900), // después del día 10: no cuenta
      ],
      '2026-11-10',
    );
    expect(r).toEqual({ current: 12000, previous: 10000, change: 0.2 });
  });

  it('el día 31 se compara con el último día de un mes más corto', () => {
    const r = paceVsPreviousMonth([exp('2026-02-28', 50), exp('2026-03-31', 50)], '2026-03-31');
    expect(r.previous).toBe(5000);
  });
});

describe('risingCategories', () => {
  it('detecta categorías por encima de su media de 3 meses a estas alturas', () => {
    const xs = [
      exp('2026-08-05', 40, 'restaurantes'),
      exp('2026-09-05', 40, 'restaurantes'),
      exp('2026-10-05', 40, 'restaurantes'),
      exp('2026-11-05', 90, 'restaurantes'),
      exp('2026-11-05', 41, 'cafes'),
      exp('2026-08-05', 40, 'cafes'),
      exp('2026-09-05', 40, 'cafes'),
      exp('2026-10-05', 40, 'cafes'),
    ];
    const rises = risingCategories(xs, '2026-11-10');
    expect(rises.map((r) => r.categoryId)).toEqual(['restaurantes']);
    expect(rises[0]).toMatchObject({ current: 9000, average: 4000, change: 1.25 });
  });
});

describe('monthlySavings', () => {
  const inc = (date: string, euros: number) => ({ date, amount: euros * 100 });

  it('tasa de ahorro de cada mes; null si no hubo ingresos', () => {
    const months = monthlySavings(
      [exp('2026-09-10', 800), exp('2026-11-03', 1200), exp('2026-10-01', 50)],
      [inc('2026-09-01', 1000), inc('2026-11-01', 1000), inc('2025-01-01', 9999)],
      '2026-11',
      3,
    );
    expect(months.map((m) => m.rate)).toEqual([0.2, null, -0.2]);
    expect(months[1]).toEqual({
      month: '2026-10',
      income: 0,
      spent: 5000,
      saved: -5000,
      rate: null,
    });
  });

  it('la media pondera por ingresos y puede dejar fuera el mes en curso', () => {
    const months = monthlySavings(
      [exp('2026-09-10', 500), exp('2026-10-10', 2700), exp('2026-11-10', 100)],
      [inc('2026-09-01', 1000), inc('2026-10-01', 3000), inc('2026-11-01', 1000)],
      '2026-11',
      3,
    );
    expect(averageSavingsRate(months, '2026-11')).toBeCloseTo(800 / 4000);
    expect(averageSavingsRate(months)).toBeCloseTo(1700 / 5000);
    expect(averageSavingsRate(months.slice(0, 0))).toBeNull();
  });
});
