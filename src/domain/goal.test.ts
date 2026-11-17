import { describe, expect, it } from 'vitest';
import {
  goalToText,
  homeSummary,
  monthClose,
  parseGoal,
  pendingRecurring,
  pendingRecurringIncome,
  spendingAllowance,
} from './goal';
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
  kind: 'expense',
  id: 'r',
  name: 'r',
  amount: 1000,
  categoryId: 'x',
  frequency: 'monthly',
  chargeDay: 20,
  interval: 1,
  endDate: '',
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

describe('homeSummary', () => {
  // 13 de noviembre: 30 días, quedan 18 contando hoy.
  const base = {
    month: '2026-11',
    today: '2026-11-13',
    income: 200000,
    spent: 50000,
    recurringSpent: 0,
    budgeted: 100000,
    goal: null,
    pendingRecurring: 0,
    todaySpent: 0,
  };

  it('con objetivo e ingresos usa el objetivo y descuenta los recurrentes por cobrar', () => {
    const s = homeSummary({
      ...base,
      goal: { kind: 'percent', value: 0.2 },
      pendingRecurring: 9000,
    });
    expect(s.source).toBe('goal');
    expect(s.available).toBe(200000 - 40000 - 50000 - 9000);
    expect(s.perDay).toBe(Math.floor(101000 / 18));
    expect(s.daysLeft).toBe(18);
    expect(s.balance).toBe(150000);
  });

  it('sin objetivo usa el presupuesto', () => {
    const s = homeSummary(base);
    expect(s).toMatchObject({ source: 'budget', available: 50000, perDay: Math.floor(50000 / 18) });
  });

  it('ritmo: lo previsto a estas alturas menos lo gastado, sin contar recurrentes', () => {
    // Presupuesto 1.000 €, alquiler 300 € ya cobrado → 700 € variables; a día 13: 303,33 €.
    const s = homeSummary({ ...base, budgeted: 100000, spent: 50000, recurringSpent: 30000 });
    expect(s.pace).toBe(Math.round((70000 * 13) / 30) - 20000);
    const over = homeSummary({ ...base, spent: 90000 });
    expect(over.pace).toBeLessThan(0);
  });

  it('en un mes pasado no hay cifra al día, ni ritmo, ni objetivo', () => {
    const s = homeSummary({ ...base, month: '2026-10', goal: { kind: 'percent', value: 0.2 } });
    expect(s).toMatchObject({ source: 'budget', perDay: null, pace: null, daysLeft: null });
  });

  it('el cupo de hoy se fija al empezar el día y baja euro a euro', () => {
    // Presupuesto 1.000 €, gastado 500 € (20 € hoy), 18 días.
    const s = homeSummary({ ...base, todaySpent: 2000 });
    expect(s.perDay).toBe(Math.floor((50000 + 2000) / 18));
    expect(s.leftToday).toBe(Math.floor(52000 / 18) - 2000);
  });

  it('si hoy te pasas del cupo, leftToday es negativo', () => {
    const s = homeSummary({ ...base, todaySpent: 5000 });
    expect(s.leftToday).toBe(Math.floor(55000 / 18) - 5000);
    expect(s.leftToday).toBeLessThan(0);
  });

  it('ya pasado del mes antes de hoy: cupo 0 y todo lo de hoy es exceso', () => {
    const s = homeSummary({ ...base, spent: 110000, todaySpent: 1500 });
    expect(s.perDay).toBe(0);
    expect(s.leftToday).toBe(-1500);
  });

  it('último día: el cupo es todo lo que queda', () => {
    const s = homeSummary({ ...base, today: '2026-11-30', todaySpent: 1000 });
    expect(s.daysLeft).toBe(1);
    expect(s.perDay).toBe(50000 + 1000);
    expect(s.leftToday).toBe(50000);
  });

  it('con presupuesto también descuenta los recurrentes por cobrar', () => {
    const s = homeSummary({ ...base, pendingRecurring: 9000 });
    expect(s).toMatchObject({ source: 'budget', available: 50000 - 9000 });
  });

  it('en un mes pasado no se descuentan recurrentes pendientes ni hay cupo', () => {
    const s = homeSummary({ ...base, month: '2026-10', pendingRecurring: 9000, todaySpent: 2000 });
    expect(s).toMatchObject({ available: 50000, perDay: null, leftToday: null });
  });

  it('sin objetivo ni presupuesto no hay disponible', () => {
    const s = homeSummary({ ...base, budgeted: 0, income: 0 });
    expect(s).toMatchObject({ available: null, source: null, balance: null, pace: null });
  });
});

describe('monthClose', () => {
  it('ahorro, presupuesto y objetivo', () => {
    expect(
      monthClose({
        income: 200000,
        spent: 150000,
        budgeted: 140000,
        goal: { kind: 'percent', value: 0.2 },
      }),
    ).toEqual({
      spent: 150000,
      income: 200000,
      saved: 50000,
      rate: 0.25,
      budgetLeft: -10000,
      goalDiff: 10000,
    });
  });

  it('sin ingresos ni presupuesto solo hay gastado', () => {
    expect(
      monthClose({ income: 0, spent: 30000, budgeted: 0, goal: { kind: 'amount', value: 50000 } }),
    ).toEqual({
      spent: 30000,
      income: 0,
      saved: null,
      rate: null,
      budgetLeft: null,
      goalDiff: null,
    });
  });
});

describe('recurrentes de ingreso en lo pendiente del mes', () => {
  it('la nómina no se resta de lo que puedes gastar; se suma aparte', () => {
    const today = '2026-11-13';
    const list = [
      rec({ id: 'a', chargeDay: 20, amount: 1000 }),
      rec({ id: 'n', kind: 'income', chargeDay: 28, amount: 215000 }),
      rec({ id: 'm', kind: 'income', chargeDay: 5, amount: 9999 }), // ya entró
    ];
    expect(pendingRecurring(list, today)).toBe(1000);
    expect(pendingRecurringIncome(list, today)).toBe(215000);
  });
});
