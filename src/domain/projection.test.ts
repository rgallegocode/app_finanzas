import { describe, expect, it } from 'vitest';
import { averageMonthlyContribution, netInvested, projectValue } from './projection';
import type { InvestmentOp } from './types';

let n = 0;
const op = (date: string, type: 'buy' | 'sell', euros: number): InvestmentOp => ({
  id: `o${++n}`,
  holdingId: 'h',
  date,
  type,
  amount: euros * 100,
  units: 1,
  note: '',
  createdAt: `${date}T10:00:00Z`,
  updatedAt: '',
  deleted: false,
});

describe('netInvested', () => {
  it('compras menos ventas del mes', () => {
    expect(
      netInvested(
        [op('2026-11-05', 'buy', 300), op('2026-11-20', 'sell', 50), op('2026-10-05', 'buy', 999)],
        '2026-11',
      ),
    ).toBe(25000);
  });
});

describe('averageMonthlyContribution', () => {
  it('media de los meses completos anteriores', () => {
    const ops = [
      op('2026-08-05', 'buy', 400),
      op('2026-09-05', 'buy', 400),
      op('2026-10-05', 'buy', 400),
    ];
    expect(averageMonthlyContribution(ops, '2026-11-13')).toBe(40000);
  });

  it('sin operaciones es 0', () => {
    expect(averageMonthlyContribution([], '2026-11-13')).toBe(0);
  });
});

describe('projectValue', () => {
  it('400 €/mes al 7 % durante 10 años son unos 69.000 €', () => {
    const v = projectValue(0, 40000, 0.07, 10);
    expect(v / 100).toBeGreaterThan(68000);
    expect(v / 100).toBeLessThan(70000);
  });

  it('sin rentabilidad es la suma de aportaciones', () => {
    expect(projectValue(100000, 10000, 0, 1)).toBe(220000);
  });
});
