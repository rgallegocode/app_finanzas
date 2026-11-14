import { describe, expect, it } from 'vitest';
import {
  averageMonthlyContribution,
  netInvested,
  projectionSeries,
  projectValue,
} from './projection';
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

describe('projectionSeries', () => {
  it('un punto por año, empezando por lo que ya tienes', () => {
    const s = projectionSeries(100000, 10000, 0.08, 20);
    expect(s).toHaveLength(21);
    expect(s[0]).toEqual({ year: 0, contributed: 100000, value: 100000, yearGain: 0 });
    expect(s[20]!.contributed).toBe(100000 + 10000 * 240);
    expect(s[20]!.value).toBe(projectValue(100000, 10000, 0.08, 20));
    expect(s[20]!.value).toBeGreaterThan(s[20]!.contributed);
  });

  it('lo ganado cada año suma la rentabilidad total', () => {
    const s = projectionSeries(100000, 10000, 0.08, 10);
    const total = s.reduce((sum, p) => sum + p.yearGain, 0);
    expect(total).toBe(s[10]!.value - s[10]!.contributed);
    expect(s[10]!.yearGain).toBeGreaterThan(s[1]!.yearGain);
  });
});
