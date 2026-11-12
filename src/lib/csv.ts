import type { Category, Expense } from '../domain/types';
import { decimalSeparator, formatDate } from './format';

export interface CsvLabels {
  date: string;
  amount: string;
  category: string;
  note: string;
  recurring: string;
  yes: string;
}

function escape(value: string, sep: string): string {
  return /["\n\r]/.test(value) || value.includes(sep) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * CSV de gastos listo para abrir en Excel/LibreOffice con la configuración regional del usuario:
 * si el decimal es "," (español) se separa con ";" y las fechas van en dd/mm/aaaa.
 */
export function expensesToCsv(
  expenses: Expense[],
  categories: Category[],
  labels: CsvLabels,
  locale: string,
): string {
  const sep = decimalSeparator(locale) === ',' ? ';' : ',';
  const amountFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  });
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const rows = [...expenses]
    .filter((e) => !e.deleted)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((e) => [
      formatDate(e.date, locale),
      amountFormat.format(e.amount / 100),
      names.get(e.categoryId) ?? '',
      e.note,
      e.recurringId ? labels.yes : '',
    ]);
  const header = [labels.date, labels.amount, labels.category, labels.note, labels.recurring];
  return [header, ...rows].map((r) => r.map((v) => escape(v, sep)).join(sep)).join('\r\n');
}
