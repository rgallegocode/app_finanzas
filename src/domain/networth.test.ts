import { describe, expect, it } from 'vitest';
import { cashAnchorToText, cashBalance, parseCashAnchor, type CashAnchor } from './networth';
import type { Expense, Income, InvestmentOp } from './types';

const anchor: CashAnchor = { amount: 100000, date: '2026-11-10', at: '2026-11-10T12:00:00.000Z' };

const base = { updatedAt: '', deleted: false, note: '' };
const exp = (date: string, amount: number, createdAt = `${date}T09:00:00.000Z`): Expense => ({
  ...base,
  id: `e${date}${amount}`,
  date,
  amount,
  categoryId: 'x',
  recurringId: '',
  createdAt,
});
const inc = (date: string, amount: number, createdAt = `${date}T09:00:00.000Z`): Income => ({
  ...base,
  id: `i${date}${amount}`,
  date,
  amount,
  categoryId: '',
  recurringId: '',
  createdAt,
});
const op = (date: string, type: 'buy' | 'sell', amount: number): InvestmentOp => ({
  ...base,
  id: `o${date}${type}`,
  holdingId: 'h',
  date,
  type,
  amount,
  units: 1,
  createdAt: `${date}T09:00:00.000Z`,
});

describe('parseCashAnchor', () => {
  it('ida y vuelta', () => expect(parseCashAnchor(cashAnchorToText(anchor))).toEqual(anchor));
  it.each(['', 'abc', '{}', '{"amount":1.5,"date":"2026-11-10","at":"x"}'])('rechaza %s', (text) =>
    expect(parseCashAnchor(text)).toBeNull(),
  );
});

describe('cashBalance', () => {
  it('sin movimientos es el saldo indicado', () =>
    expect(cashBalance(anchor, { expenses: [], incomes: [], ops: [] })).toBe(100000));

  it('suma ingresos y resta gastos posteriores; lo anterior ya estaba en el saldo', () => {
    expect(
      cashBalance(anchor, {
        expenses: [exp('2026-11-11', 2000), exp('2026-11-01', 9999)],
        incomes: [inc('2026-11-12', 50000), inc('2026-11-01', 9999)],
        ops: [],
      }),
    ).toBe(148000);
  });

  it('el mismo día cuenta solo lo apuntado después de fijar el saldo', () => {
    expect(
      cashBalance(anchor, {
        expenses: [
          exp('2026-11-10', 1000, '2026-11-10T08:00:00.000Z'),
          exp('2026-11-10', 300, '2026-11-10T18:00:00.000Z'),
        ],
        incomes: [],
        ops: [],
      }),
    ).toBe(99700);
  });

  it('comprar inversión saca dinero de las cuentas y vender lo devuelve', () => {
    expect(
      cashBalance(anchor, {
        expenses: [],
        incomes: [],
        ops: [op('2026-11-11', 'buy', 30000), op('2026-11-12', 'sell', 5000)],
      }),
    ).toBe(75000);
  });

  it('ignora los borrados', () => {
    expect(
      cashBalance(anchor, {
        expenses: [{ ...exp('2026-11-11', 2000), deleted: true }],
        incomes: [],
        ops: [],
      }),
    ).toBe(100000);
  });
});
