import type { Cents, ISODate, MonthKey } from '../domain/types';
import { isoToLocalDate } from './dates';

export interface FormatSettings {
  locale: string;
  currency: string;
}

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => T): T {
  let f = cache.get(key) as T | undefined;
  if (!f) {
    f = make();
    cache.set(key, f);
  }
  return f;
}

/**
 * Formatea céntimos como moneda. Usamos useGrouping 'always' porque CLDR no agrupa en español
 * los números de 4 cifras ("1234,56 €") y queremos "1.234,56 €".
 */
export function formatMoney(cents: Cents, { locale, currency }: FormatSettings): string {
  const f = cached(`m|${locale}|${currency}`, () => {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        useGrouping: 'always',
      } as Intl.NumberFormatOptions);
    } catch {
      return new Intl.NumberFormat(locale, { style: 'currency', currency });
    }
  });
  return f.format(cents / 100);
}

/** dd/mm/aaaa en es-ES (o el formato corto equivalente del idioma configurado). */
export function formatDate(date: ISODate, locale: string): string {
  const f = cached(
    `d|${locale}`,
    () => new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }),
  );
  return f.format(isoToLocalDate(date));
}

/** "noviembre 2026" (sin el "de" que añade Intl en español). */
export function formatMonth(month: MonthKey, locale: string): string {
  const f = cached(
    `mo|${locale}`,
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
  );
  const parts = f.formatToParts(isoToLocalDate(`${month}-01`));
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  return `${m} ${y}`;
}

/** "miércoles, 11 nov." para las cabeceras de día. */
export function formatDayHeading(date: ISODate, locale: string): string {
  const f = cached(
    `dh|${locale}`,
    () => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short' }),
  );
  return f.format(isoToLocalDate(date));
}

export function formatPercent(ratio: number, locale: string): string {
  const f = cached(
    `p|${locale}`,
    () => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
  );
  return f.format(ratio);
}

/** Nombre del día de la semana (1 = lunes … 7 = domingo). */
export function weekdayName(day: number, locale: string): string {
  // 2024-01-01 fue lunes.
  const f = cached(`wd|${locale}`, () => new Intl.DateTimeFormat(locale, { weekday: 'long' }));
  return f.format(new Date(2024, 0, day, 12));
}

/** Precio unitario en euros con hasta 4 decimales: "12,561 €". */
export function formatPrice(price: number, { locale, currency }: FormatSettings): string {
  const f = cached(
    `pr|${locale}|${currency}`,
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      }),
  );
  return f.format(price);
}

/** Participaciones (en millonésimas) con hasta 4 decimales: "123,4567". */
export function formatUnits(micro: number, locale: string): string {
  const f = cached(
    `u|${locale}`,
    () =>
      new Intl.NumberFormat(locale, {
        maximumFractionDigits: 4,
        useGrouping: 'always',
      } as Intl.NumberFormatOptions),
  );
  return f.format(micro / 1_000_000);
}

/** Porcentaje con signo y un decimal: "+12,3 %". */
export function formatSignedPercent(ratio: number, locale: string): string {
  const f = cached(
    `sp|${locale}`,
    () =>
      new Intl.NumberFormat(locale, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
        signDisplay: 'exceptZero',
      }),
  );
  return f.format(ratio);
}

/** Separador decimal del idioma ("," en es-ES). */
export function decimalSeparator(locale: string): string {
  return (
    new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
  );
}
