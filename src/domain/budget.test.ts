import { describe, expect, it } from 'vitest';
import { budgetId, copyPreviousBudgets } from './budget';
import type { Budget } from './types';

const b = (month: string, categoryId: string, amount: number, deleted = false): Budget => ({
  id: budgetId(month, categoryId),
  month,
  categoryId,
  amount,
  updatedAt: '2026-10-01T00:00:00.000Z',
  deleted,
});
const NOW = '2026-11-12T10:00:00.000Z';

describe('copyPreviousBudgets', () => {
  it('copia el mes anterior (también de diciembre a enero)', () => {
    const out = copyPreviousBudgets(
      [b('2026-12', 'super', 30000), b('2026-12', 'ocio', 10000)],
      '2027-01',
      NOW,
    );
    expect(out).toEqual([
      {
        id: '2027-01|super',
        month: '2027-01',
        categoryId: 'super',
        amount: 30000,
        updatedAt: NOW,
        deleted: false,
      },
      {
        id: '2027-01|ocio',
        month: '2027-01',
        categoryId: 'ocio',
        amount: 10000,
        updatedAt: NOW,
        deleted: false,
      },
    ]);
  });

  it('sustituye lo que hubiera este mes y borra categorías que el mes anterior no tenía', () => {
    const out = copyPreviousBudgets(
      [b('2026-10', 'super', 30000), b('2026-11', 'super', 1), b('2026-11', 'cafes', 5000)],
      '2026-11',
      NOW,
    );
    expect(out.find((x) => x.categoryId === 'super')?.amount).toBe(30000);
    expect(out.find((x) => x.categoryId === 'cafes')?.deleted).toBe(true);
  });

  it('ignora presupuestos borrados del mes anterior', () => {
    expect(copyPreviousBudgets([b('2026-10', 'super', 30000, true)], '2026-11', NOW)).toEqual([]);
  });
});
