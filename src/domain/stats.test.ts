import { describe, expect, it } from 'vitest';
import {
  budgetLines,
  budgetStatus,
  budgetSummary,
  categoriesByUsage,
  groupByDay,
  savings,
} from './stats';
import type { Category, Expense } from './types';

const cat = (id: string, order: number): Category => ({
  id,
  name: id,
  icon: 'help',
  color: '#000',
  order,
  updatedAt: '',
  deleted: false,
});
const exp = (
  id: string,
  date: string,
  amount: number,
  categoryId: string,
  recurringId = '',
): Expense => ({
  id,
  date,
  amount,
  categoryId,
  note: '',
  recurringId,
  createdAt: `${date}T10:00:00Z`,
  updatedAt: '',
  deleted: false,
});

describe('budgetStatus', () => {
  it('umbrales 75 % y 100 %', () => {
    expect(budgetStatus(7499, 10000)).toBe('ok');
    expect(budgetStatus(7500, 10000)).toBe('warning');
    expect(budgetStatus(10000, 10000)).toBe('warning');
    expect(budgetStatus(10001, 10000)).toBe('over');
    expect(budgetStatus(1, 0)).toBe('over');
    expect(budgetStatus(0, 0)).toBe('ok');
  });
});

describe('budgetLines', () => {
  it('cruza presupuestos y gastos por categoría', () => {
    const lines = budgetLines(
      [cat('b', 2), cat('a', 1)],
      [
        {
          id: 'x',
          updatedAt: '',
          deleted: false,
          month: '2026-11',
          categoryId: 'a',
          amount: 10000,
        },
      ],
      [
        exp('1', '2026-11-01', 3000, 'a'),
        exp('2', '2026-11-02', 5000, 'a'),
        exp('3', '2026-11-02', 700, 'b'),
      ],
    );
    expect(lines.map((l) => l.category.id)).toEqual(['a', 'b']);
    expect(lines[0]).toMatchObject({
      spent: 8000,
      budget: 10000,
      remaining: 2000,
      ratio: 0.8,
      status: 'warning',
    });
    expect(lines[1]).toMatchObject({
      spent: 700,
      budget: null,
      remaining: null,
      ratio: null,
      status: 'ok',
    });
  });

  it('resumen total', () => {
    expect(
      budgetSummary(
        [
          {
            id: 'x',
            updatedAt: '',
            deleted: false,
            month: '2026-11',
            categoryId: 'a',
            amount: 10000,
          },
          {
            id: 'x',
            updatedAt: '',
            deleted: false,
            month: '2026-11',
            categoryId: 'b',
            amount: 5000,
          },
        ],
        [exp('1', '2026-11-01', 16000, 'a')],
      ),
    ).toMatchObject({ budgeted: 15000, spent: 16000, remaining: -1000, status: 'over' });
  });
});

describe('categoriesByUsage', () => {
  it('ordena por uso reciente e ignora los gastos generados por recurrentes', () => {
    const cats = [cat('a', 1), cat('b', 2), cat('c', 3)];
    const sorted = categoriesByUsage(
      cats,
      [
        exp('1', '2026-11-10', 1, 'c'),
        exp('2', '2026-11-11', 1, 'c'),
        exp('3', '2026-11-11', 1, 'b'),
        exp('4', '2026-11-01', 1, 'a', 'alquiler'),
        exp('5', '2026-11-01', 1, 'a', 'alquiler'),
        exp('6', '2026-11-01', 1, 'a', 'alquiler'),
        exp('7', '2025-01-01', 1, 'b'), // demasiado antiguo
        exp('8', '2025-01-01', 1, 'b'),
      ],
      '2026-11-12',
    );
    expect(sorted.map((c) => c.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('groupByDay', () => {
  it('agrupa por fecha descendente con totales', () => {
    const groups = groupByDay([
      exp('1', '2026-11-10', 100, 'a'),
      exp('2', '2026-11-11', 200, 'a'),
      exp('3', '2026-11-10', 300, 'a'),
    ]);
    expect(groups.map((g) => [g.date, g.total])).toEqual([
      ['2026-11-11', 200],
      ['2026-11-10', 400],
    ]);
  });
});

describe('savings', () => {
  it('calcula el ahorro y la tasa sobre los ingresos', () => {
    expect(savings([{ amount: 200000 }], [{ amount: 150000 }])).toEqual({
      income: 200000,
      spent: 150000,
      saved: 50000,
      rate: 0.25,
    });
  });

  it('sin ingresos no hay tasa', () => {
    expect(savings([], [{ amount: 100 }]).rate).toBeNull();
  });
});
