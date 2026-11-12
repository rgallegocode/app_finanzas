import type { ISODate, MonthKey } from '../domain/types';

/**
 * Utilidades de fechas sin zona horaria. Trabajamos con cadenas aaaa-mm-dd y,
 * cuando hace falta aritmética, con Date en UTC para que el horario de verano no mueva días.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

export function parseISODate(s: ISODate): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y: y!, m: m!, d: d! };
}

export function makeISODate(y: number, m: number, d: number): ISODate {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function monthOf(date: ISODate): MonthKey {
  return date.slice(0, 7);
}

export function currentMonth(now: Date = new Date()): MonthKey {
  return monthOf(todayISO(now));
}

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const [y, m] = month.split('-').map(Number);
  const idx = y! * 12 + (m! - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthRange(month: MonthKey): { start: ISODate; end: ISODate } {
  const [y, m] = month.split('-').map(Number);
  return { start: `${month}-01`, end: makeISODate(y!, m!, daysInMonth(y!, m!)) };
}

function toUTC(date: ISODate): Date {
  const { y, m, d } = parseISODate(date);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(d: Date): ISODate {
  return makeISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTC(d);
}

/** 1 = lunes … 7 = domingo. */
export function isoWeekday(date: ISODate): number {
  const wd = toUTC(date).getUTCDay();
  return wd === 0 ? 7 : wd;
}

/** Semana ISO 8601 (empieza en lunes): p. ej. 2026-W46. */
export function isoWeekKey(date: ISODate): string {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + 4 - isoWeekday(date));
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${pad(week)}`;
}

/** Convierte un ISODate en Date local a mediodía (seguro para Intl.DateTimeFormat). */
export function isoToLocalDate(date: ISODate): Date {
  const { y, m, d } = parseISODate(date);
  return new Date(y, m - 1, d, 12);
}
