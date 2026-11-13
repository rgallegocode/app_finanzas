import { describe, expect, it } from 'vitest';
import { monthlyTotals, paceVsPreviousMonth, risingCategories } from './trends';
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
