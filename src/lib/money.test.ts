import { describe, expect, it } from 'vitest';
import { centsToInput, parseAmount } from './money';

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['12.50', 1250],
    ['0,99', 99],
    [' 3,20 € ', 320],
    ['1.234', 123400],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1.234.567', 123456700],
    ['12,', 1200],
  ])('%s -> %i céntimos', (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it.each(['', 'abc', '12,345', '1,2,3.4.5', '-5', '12..5'])('rechaza %j', (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe('centsToInput', () => {
  it('usa el separador decimal del idioma', () => {
    expect(centsToInput(1250, 'es-ES')).toBe('12,50');
    expect(centsToInput(1250, 'en-GB')).toBe('12.50');
    expect(centsToInput(123400, 'es-ES')).toBe('1234');
  });
});
