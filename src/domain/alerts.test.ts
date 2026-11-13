import { describe, expect, it } from 'vitest';
import { budgetAlert } from './alerts';

describe('budgetAlert', () => {
  it('no avisa por debajo del 75 % ni sin presupuesto', () => {
    expect(budgetAlert(10000, 7000, '2026-11-13', '2026-11-13')).toBeNull();
    expect(budgetAlert(null, 99999, '2026-11-13', '2026-11-13')).toBeNull();
  });

  it('avisa en ámbar a partir del 75 % con los días que faltan', () => {
    expect(budgetAlert(10000, 9000, '2026-11-13', '2026-11-18')).toEqual({
      status: 'warning',
      ratio: 0.9,
      overBy: 0,
      daysLeft: 12,
    });
  });

  it('avisa en rojo al pasarse, sin días si el gasto es de otro mes', () => {
    expect(budgetAlert(10000, 11250, '2026-10-30', '2026-11-13')).toEqual({
      status: 'over',
      ratio: 1.125,
      overBy: 1250,
      daysLeft: null,
    });
  });
});
