import { describe, expect, it } from 'vitest';
import {
  chargesBetween,
  monthlyEquivalent,
  nextCharge,
  nextCharges,
  nextOccurrence,
  remainingInstallments,
  totalMonthlyCommitted,
  totalMonthlyIncome,
} from './schedule';
import type { Recurring } from './types';

const base: Recurring = {
  kind: 'expense',
  id: 'alquiler',
  name: 'Alquiler',
  amount: 75000,
  categoryId: 'vivienda',
  frequency: 'monthly',
  chargeDay: 1,
  interval: 1,
  endDate: '',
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

describe('cada N periodos', () => {
  it('mensual cada 3: cuenta desde el primer cobro tras el inicio', () => {
    const r: Recurring = { ...base, interval: 3, chargeDay: 1, startDate: '2026-03-15' };
    expect(nextOccurrence(r, '2026-03-15').date).toBe('2026-04-01');
    expect(nextOccurrence(r, '2026-04-02').date).toBe('2026-07-01');
    expect(nextOccurrence(r, '2026-11-12').date).toBe('2027-01-01');
  });

  it('semanal cada 2', () => {
    // Lunes 2026-11-02 es el primer cobro; luego 16, 30…
    const r: Recurring = {
      ...base,
      frequency: 'weekly',
      chargeDay: 1,
      interval: 2,
      startDate: '2026-11-01',
    };
    expect(nextOccurrence(r, '2026-11-03').date).toBe('2026-11-16');
    expect(nextOccurrence(r, '2026-11-16').date).toBe('2026-11-16');
    expect(nextOccurrence(r, '2026-11-17').date).toBe('2026-11-30');
  });

  it('anual cada 2', () => {
    const r: Recurring = {
      ...base,
      frequency: 'yearly',
      chargeDay: 10,
      interval: 2,
      startDate: '2025-03-10',
    };
    expect(nextOccurrence(r, '2025-03-11').date).toBe('2027-03-10');
  });

  it('prorratea con el intervalo', () => {
    expect(monthlyEquivalent(30000, 'monthly', 3)).toBe(10000);
  });
});

describe('fecha de fin (pagos a plazos)', () => {
  const iphone: Recurring = {
    ...base,
    id: 'iphone',
    amount: 5000,
    chargeDay: 20,
    startDate: '2026-01-01',
    endDate: '2026-12-20',
  };

  it('no hay cobros después de la fecha de fin', () => {
    expect(nextCharge(iphone, '2026-12-01')?.date).toBe('2026-12-20');
    expect(nextCharge(iphone, '2026-12-21')).toBeNull();
  });

  it('cuenta las cuotas que quedan', () => {
    expect(remainingInstallments(iphone, '2026-11-16')).toBe(2);
    expect(remainingInstallments(iphone, '2026-12-20')).toBe(0);
    expect(remainingInstallments(base, '2026-11-16')).toBeNull();
  });

  it('un plazo terminado no cuenta en el compromiso mensual', () => {
    expect(totalMonthlyCommitted([iphone], '2027-01-05')).toBe(0);
    expect(totalMonthlyCommitted([iphone], '2026-11-16')).toBe(5000);
  });
});

describe('próximos cobros', () => {
  const a: Recurring = { ...base, id: 'a', name: 'Yqs', amount: 20000, chargeDay: 20 };
  const b: Recurring = { ...base, id: 'b', name: 'Gym', amount: 3000, chargeDay: 25 };
  const c: Recurring = { ...base, id: 'c', name: 'Luz', amount: 6000, chargeDay: 20 };

  it('los cobros entre dos fechas, ordenados', () => {
    expect(
      chargesBetween([b, a, { ...c, active: false }], '2026-11-17', '2026-11-30').map((x) => [
        x.recurring.id,
        x.date,
      ]),
    ).toEqual([
      ['a', '2026-11-20'],
      ['b', '2026-11-25'],
    ]);
  });

  it('el próximo cobro después de hoy (todos los de ese día)', () => {
    expect(nextCharges([b, a, c], '2026-11-16').map((x) => x.recurring.id)).toEqual(['a', 'c']);
    // El cobro de hoy ya está apuntado: el próximo es el siguiente.
    expect(nextCharges([b], '2026-11-25').map((x) => x.date)).toEqual(['2026-12-25']);
    expect(nextCharges([], '2026-11-16')).toEqual([]);
  });
});

describe('recurrentes de ingreso', () => {
  const nomina: Recurring = { ...base, kind: 'income', id: 'nomina', amount: 215000 };

  it('no cuentan como comprometido; se suman aparte como ingreso al mes', () => {
    expect(totalMonthlyCommitted([base, nomina], '2026-11-12')).toBe(75000);
    expect(totalMonthlyIncome([base, nomina], '2026-11-12')).toBe(215000);
    expect(totalMonthlyIncome([{ ...nomina, active: false }], '2026-11-12')).toBe(0);
  });
});
