import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatMonth, formatPercent } from './format';

const es = { locale: 'es-ES', currency: 'EUR' };
// Intl usa espacios no separables; los normalizamos para comparar.
const norm = (s: string) => s.replace(/\u00a0|\u202f/g, ' ');

describe('formatMoney', () => {
  it('formatea en español con separador de miles también en 4 cifras', () => {
    expect(norm(formatMoney(123456, es))).toBe('1.234,56 €');
    expect(norm(formatMoney(5, es))).toBe('0,05 €');
    expect(norm(formatMoney(100000000, es))).toBe('1.000.000,00 €');
    expect(norm(formatMoney(-2550, es))).toBe('-25,50 €');
  });

  it('respeta el idioma y la moneda configurados', () => {
    expect(norm(formatMoney(123456, { locale: 'en-GB', currency: 'EUR' }))).toBe('€1,234.56');
  });
});

describe('fechas', () => {
  it('dd/mm/aaaa', () => {
    expect(formatDate('2026-11-05', 'es-ES')).toBe('05/11/2026');
  });
  it('nombre de mes sin "de"', () => {
    expect(formatMonth('2026-11', 'es-ES')).toBe('noviembre 2026');
  });
});

describe('formatPercent', () => {
  it('redondea a entero', () => {
    expect(norm(formatPercent(0.756, 'es-ES'))).toBe('76 %');
  });
});
