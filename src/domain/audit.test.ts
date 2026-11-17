import { describe, expect, it } from 'vitest';
import { annualCost, monthsBetween, subscriptionAudit } from './audit';
import type { Recurring } from './types';

const rec = (over: Partial<Recurring>): Recurring => ({
  kind: 'expense',
  id: 'r',
  name: 'r',
  amount: 1000,
  categoryId: 'suscripciones',
  frequency: 'monthly',
  chargeDay: 1,
  interval: 1,
  endDate: '',
  startDate: '2026-01-01',
  active: true,
  generateFrom: '2026-01-01',
  updatedAt: '',
  deleted: false,
  ...over,
});

describe('annualCost', () => {
  it('mensual × 12, semanal × 52, anual tal cual', () => {
    expect(annualCost(1199, 'monthly')).toBe(14388);
    expect(annualCost(500, 'weekly')).toBe(26000);
    expect(annualCost(1500, 'yearly')).toBe(1500);
  });
});

describe('monthsBetween', () => {
  it('cuenta meses completos', () => {
    expect(monthsBetween('2026-05-14', '2026-11-13')).toBe(5);
    expect(monthsBetween('2026-05-13', '2026-11-13')).toBe(6);
  });
});

describe('subscriptionAudit', () => {
  it('ordena por coste anual, suma suscripciones y marca las antiguas para revisar', () => {
    const audit = subscriptionAudit(
      [
        rec({ id: 'spotify', amount: 1199, startDate: '2024-02-05' }),
        rec({ id: 'alquiler', amount: 75000, categoryId: 'vivienda', startDate: '2020-01-01' }),
        rec({ id: 'nueva', amount: 2200, startDate: '2026-10-01' }),
        rec({ id: 'pausada', amount: 9999, active: false }),
      ],
      '2026-11-13',
    );
    expect(audit.items.map((i) => i.recurring.id)).toEqual(['alquiler', 'nueva', 'spotify']);
    expect(audit.annualTotal).toBe(900000 + 26400 + 14388);
    expect(audit.subscriptionsAnnual).toBe(26400 + 14388);
    expect(audit.items.filter((i) => i.review).map((i) => i.recurring.id)).toEqual(['spotify']);
  });
});
