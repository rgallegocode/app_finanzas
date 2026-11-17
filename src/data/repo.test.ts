import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { monthOf, todayISO } from '../lib/dates';
import { FinanzasDB } from './db';
import { generateRecurringExpenses, saveIncome, saveRecurring } from './repo';

let db: FinanzasDB | null = null;
afterEach(async () => {
  db?.close();
  await db?.delete();
  db = null;
});

describe('recurrentes de ingreso', () => {
  it('al guardar la nómina se apunta el ingreso del mes y editarlo no lo desvincula', async () => {
    db = new FinanzasDB('repo-test-income', true);
    const nomina = await saveRecurring(db, {
      kind: 'income',
      name: 'Nómina',
      amount: 215000,
      categoryId: 'ingreso-nomina',
      frequency: 'monthly',
      chargeDay: 1,
      interval: 1,
      startDate: '2020-01-01',
      endDate: '',
      active: true,
    });
    const month = monthOf(todayISO());
    const incomes = await db.incomes.toArray();
    expect(incomes).toHaveLength(1);
    expect(incomes[0]).toMatchObject({
      id: `${nomina.id}-${month}`,
      date: `${month}-01`,
      amount: 215000,
      recurringId: nomina.id,
    });
    expect(await db.expenses.count()).toBe(0);
    expect(await db.outbox.get(`incomes|${nomina.id}-${month}`)).toBeDefined();

    // Cambiar el importe de este mes (la nómina trajo extra) mantiene el vínculo y no se duplica.
    const income = incomes[0]!;
    await saveIncome(db, { ...income, amount: 230000 });
    expect(await generateRecurringExpenses(db)).toBe(0);
    expect(await db.incomes.get(income.id)).toMatchObject({
      amount: 230000,
      recurringId: nomina.id,
    });
  });
});
