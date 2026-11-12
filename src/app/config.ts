import { getMessages, translate, type MessageKey } from '../i18n';
import {
  formatDate,
  formatDayHeading,
  formatMoney,
  formatMonth,
  formatPercent,
  weekdayName,
} from '../lib/format';
import type { Cents, ISODate, MonthKey } from '../domain/types';

/**
 * Configuración regional del usuario. Hoy es fija (es-ES / EUR), pero todo el formateo pasa por
 * aquí: añadir un selector de idioma solo requiere cambiar este objeto.
 */
export const settings = { locale: 'es-ES', currency: 'EUR' } as const;

const messages = getMessages(settings.locale);

export const t = (key: MessageKey, vars?: Record<string, string | number>) =>
  translate(messages, key, vars);

export const fmt = {
  money: (cents: Cents) => formatMoney(cents, settings),
  date: (date: ISODate) => formatDate(date, settings.locale),
  month: (month: MonthKey) => formatMonth(month, settings.locale),
  dayHeading: (date: ISODate) => formatDayHeading(date, settings.locale),
  percent: (ratio: number) => formatPercent(ratio, settings.locale),
  weekday: (day: number) => weekdayName(day, settings.locale),
};

/** Símbolo de la moneda configurada ("€"). */
export const currencySymbol =
  new Intl.NumberFormat(settings.locale, { style: 'currency', currency: settings.currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value ?? settings.currency;

export const REPO_URL = 'https://github.com/rgallegocode/app_finanzas';
export const APP_VERSION = import.meta.env.PACKAGE_VERSION ?? '1.0.0';
