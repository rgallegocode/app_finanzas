import { describe, expect, it } from 'vitest';
import { goalToText, parseGoal, pendingRecurring, spendingAllowance } from './goal';
import type { Recurring } from './types';

describe('parseGoal', () => {
  it.each([
    ['30%', { kind: 'percent', value: 0.3 }],
    [' 12,5 % ', { kind: 'percent', value: 0.125 }],
    ['500', { kind: 'amount', value: 50000 }],
    ['250,50', { kind: 'amount', value: 25050 }],
  ])('%s', (text, goal) => expect(parseGoal(text)).toEqual(goal));

  it.each(['', '0', '0%', '100%', 'abc', '-5'])('rechaza %s', (text) =>
    expect(parseGoal(text)).toBeNull(),
  );

  it('ida y vuelta', () => {
    expect(goalToText(parseGoal('12,5%')!)).toBe('12.5%');
    expect(goalToText(parseGoal('500')!)).toBe('500');
  });
});

const rec = (over: Partial<Recurring>): Recurring => ({
  id: 'r',
  name: 'r',
  amount: 1000,
  categoryId: 'x',
  frequency: 'monthly',
  chargeDay: 20,
  startDate: '2026-01-01',
  active: true,
  generateFrom: '2026-01-01',
  updatedAt: '',
  deleted: false,
  ...over,
});

describe('pendingRecurring', () => {
  it('suma solo los cobros que faltan este mes', () => {
    const today = '2026-11-13';
    expect(
      pendingRecurring(
        [
          rec({ id: 'a', chargeDay: 20, amount: 1000 }), // falta: día 20
          rec({ id: 'b', chargeDay: 5, amount: 9999 }), // ya cobrado
          rec({ id: 'c', chargeDay: 25, amount: 500, active: false }), // en pausa
          rec({ id: 'd', frequency: 'weekly', chargeDay: 1, amount: 100 }), // lunes 16, 23 y 30
        ],
        today,
      ),
    ).toBe(1000 + 300);
  });
});

describe('spendingAllowance', () => {
  it('ingresos − ahorro − gastado − recurrentes pendientes, repartido entre los días que quedan', () => {
    const a = spendingAllowance({
      income: 200000,
      spent: 80000,
      goal: { kind: 'percent', value: 0.3 },
      pendingRecurring: 10000,
      today: '2026-11-13',
    });
    expect(a.saveTarget).toBe(60000);
    expect(a.available).toBe(50000);
    expect(a.daysLeft).toBe(18);
    expect(a.perDay).toBe(2777);
  });

  it('si ya te has pasado, el disponible es negativo y el diario 0', () => {
    const a = spendingAllowance({
      income: 100000,
      spent: 90000,
      goal: { kind: 'amount', value: 20000 },
      pendingRecurring: 0,
      today: '2026-11-30',
    });
    expect(a.available).toBe(-10000);
    expect(a.perDay).toBe(0);
    expect(a.daysLeft).toBe(1);
  });
});
