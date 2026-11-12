import { describe, expect, it } from 'vitest';
import { monthlyEquivalent, nextOccurrence, totalMonthlyCommitted } from './schedule';
import type { Recurring } from './types';

const base: Recurring = {
  id: 'alquiler',
  name: 'Alquiler',
  amount: 75000,
  categoryId: 'vivienda',
  frequency: 'monthly',
  chargeDay: 1,
  startDate: '2026-01-01',
  active: true,
  generateFrom: '2026-01-01',
  updatedAt: '',
  deleted: false,
};

describe('nextOccurrence', () => {
  it('mensual: este mes si aún no ha pasado, si no el siguiente', () => {
    expect(nextOccurrence({ ...base, chargeDay: 20 }, '2026-11-12')).toEqual({
      date: '2026-11-20',
      period: '2026-11',
    });
    expect(nextOccurrence(base, '2026-11-12')).toEqual({ date: '2026-12-01', period: '2026-12' });
    expect(nextOccurrence({ ...base, chargeDay: 1 }, '2026-12-02').date).toBe('2027-01-01');
  });

  it('mensual: día 31 en meses cortos cae en el último día', () => {
    expect(nextOccurrence({ ...base, chargeDay: 31 }, '2027-02-01').date).toBe('2027-02-28');
  });

  it('no cobra antes de la fecha de inicio', () => {
    expect(nextOccurrence({ ...base, startDate: '2027-03-15' }, '2026-11-12').date).toBe(
      '2027-04-01',
    );
  });

  it('anual: usa el mes de la fecha de inicio', () => {
    const r: Recurring = { ...base, frequency: 'yearly', chargeDay: 10, startDate: '2025-03-10' };
    expect(nextOccurrence(r, '2026-11-12')).toEqual({ date: '2027-03-10', period: '2027' });
  });

  it('semanal: próximo día de la semana (lunes = 1)', () => {
    const r: Recurring = { ...base, frequency: 'weekly', chargeDay: 1 };
    // 2026-11-12 es jueves -> lunes 16
    expect(nextOccurrence(r, '2026-11-12')).toEqual({ date: '2026-11-16', period: '2026-W47' });
    expect(nextOccurrence(r, '2026-11-16').date).toBe('2026-11-16');
  });
});

describe('compromiso mensual', () => {
  it('prorratea anuales y semanales', () => {
    expect(monthlyEquivalent(12000, 'yearly')).toBe(1000);
    expect(monthlyEquivalent(1000, 'weekly')).toBe(4333);
  });
  it('ignora los recurrentes pausados', () => {
    expect(
      totalMonthlyCommitted([
        base,
        { ...base, id: 'b', amount: 1099 },
        { ...base, id: 'c', amount: 99999, active: false },
        { ...base, id: 'd', amount: 4990, frequency: 'yearly' },
      ]),
    ).toBe(75000 + 1099 + 416);
  });
});
