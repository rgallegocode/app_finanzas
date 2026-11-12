import { describe, expect, it } from 'vitest';
import { addDays, addMonths, isoWeekKey, isoWeekday, monthRange } from './dates';

describe('dates', () => {
  it('suma meses cruzando años', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
  it('rango de mes con bisiestos', () => {
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });
  it('suma días sin verse afectado por el cambio de hora', () => {
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('semana empieza en lunes', () => {
    expect(isoWeekday('2026-11-09')).toBe(1); // lunes
    expect(isoWeekday('2026-11-15')).toBe(7); // domingo
    expect(isoWeekKey('2026-11-15')).toBe('2026-W46');
    expect(isoWeekKey('2027-01-01')).toBe('2026-W53');
  });
});
