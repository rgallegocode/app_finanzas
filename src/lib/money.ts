import type { Cents } from '../domain/types';

/**
 * Convierte lo que escribe el usuario en céntimos. Devuelve null si no es un importe válido.
 * Acepta "12", "12,5", "12.50", "1.234,56", "1,234.56" y "1.234" (miles, como en español).
 */
export function parseAmount(input: string): Cents | null {
  let s = input.replace(/[\s€]/g, '');
  if (s === '') return null;

  const commas = s.split(',').length - 1;
  const dots = s.split('.').length - 1;

  if (commas > 0 && dots > 0) {
    // El último separador es el decimal; el otro, de miles.
    const decimal = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    const thousands = decimal === ',' ? '.' : ',';
    s = s.split(thousands).join('').replace(decimal, '.');
  } else if (commas > 1 || dots > 1) {
    // "1.234.567": solo vale si los grupos de miles están bien formados.
    if (!/^\d{1,3}([.,]\d{3})+$/.test(s)) return null;
    s = s.replace(/[.,]/g, '');
  } else if (dots === 1 && /^\d{1,3}\.\d{3}$/.test(s)) {
    s = s.replace('.', ''); // "1.234" = mil doscientos treinta y cuatro
  } else {
    s = s.replace(',', '.');
  }

  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [int = '0', dec = ''] = s.split('.');
  return Number(int) * 100 + Number(dec.padEnd(2, '0'));
}

/**
 * Participaciones escritas por el usuario -> millonésimas enteras. Acepta coma o punto decimal y
 * hasta 6 decimales; no acepta separador de miles (sería ambiguo: "1.234" ¿son mil o 1,234?).
 */
export function parseUnits(input: string): number | null {
  const s = input.replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,6})?$/.test(s)) return null;
  const [int = '0', dec = ''] = s.split('.');
  return Number(int) * 1_000_000 + Number(dec.padEnd(6, '0'));
}

/** Millonésimas -> texto editable: 12345600 -> "12,3456". */
export function unitsToInput(micro: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: false }).format(
    micro / 1_000_000,
  );
}

/** Céntimos -> texto editable (sin símbolo): 1250 -> "12,50" en es-ES; 1200 -> "12". */
export function centsToInput(cents: Cents, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(cents / 100);
}
