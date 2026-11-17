import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { portfolioSummary, position } from '../domain/investments';
import { FinanzasDB } from './db';
import { seedDemo } from './demo';

describe('seedDemo', () => {
  it('incluye una cartera de inversiones con más de un año de aportaciones', async () => {
    const db = new FinanzasDB('demo-test', false);
    await seedDemo(db, new Date('2026-11-13T10:00:00'));
    const holdings = await db.holdings.toArray();
    const ops = await db.investmentOps.toArray();
    expect(holdings).toHaveLength(3);
    expect(ops).toHaveLength(54);

    // Sin precios descargados: se valora con el precio de la última compra.
    const positions = holdings.map((h) =>
      position(
        h,
        ops.filter((o) => o.holdingId === h.id),
        undefined,
      ),
    );
    const summary = portfolioSummary(positions, ops, '2026-11-13');
    expect(summary.costBasis).toBe(18 * (30000 + 7500 + 5000));
    expect(summary.gain).toBeGreaterThan(0);
    expect(summary.annualReturn).not.toBeNull();
    db.close();
    await db.delete();
  });
});

describe('seedDemo en inglés', () => {
  it('traduce notas, categorías y recurrentes con los mismos importes', async () => {
    const now = new Date('2026-11-13T10:00:00');
    const esDb = new FinanzasDB('demo-test-es', false);
    const enDb = new FinanzasDB('demo-test-en', false);
    await seedDemo(esDb, now, 'es');
    await seedDemo(enDb, now, 'en');

    const total = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
    expect(total(await enDb.expenses.toArray())).toBe(total(await esDb.expenses.toArray()));
    expect((await enDb.categories.get('supermercado'))?.name).toBe('Groceries');
    expect((await enDb.recurring.get('alquiler'))?.name).toBe('Rent');
    expect((await enDb.incomes.toArray())[0]?.note).toBe('Salary');
    expect((await esDb.incomes.toArray())[0]?.note).toBe('Nómina');
    expect((await esDb.incomes.toArray()).every((i) => i.recurringId === 'nomina')).toBe(true);
    expect((await enDb.recurring.get('nomina'))?.kind).toBe('income');

    for (const db of [esDb, enDb]) {
      db.close();
      await db.delete();
    }
  });
});
