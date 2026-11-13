import { getMessages, translate, type MessageKey } from '../i18n';
import {
  formatDate,
  formatDayHeading,
  formatMoney,
  formatMonth,
  formatPercent,
  formatPrice,
  formatSignedPercent,
  formatUnits,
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
  price: (price: number) => formatPrice(price, settings),
  units: (micro: number) => formatUnits(micro, settings.locale),
  signedPercent: (ratio: number) => formatSignedPercent(ratio, settings.locale),
  /** Importe con signo: "+12,30 €" / "−4,00 €". */
  signedMoney: (cents: number) =>
    (cents > 0 ? '+' : cents < 0 ? '−' : '') + formatMoney(Math.abs(cents), settings),
  time: (iso: string) =>
    new Intl.DateTimeFormat(settings.locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso)),
};

/** Símbolo de la moneda configurada ("€"). */
export const currencySymbol =
  new Intl.NumberFormat(settings.locale, { style: 'currency', currency: settings.currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value ?? settings.currency;

export const REPO_URL = 'https://github.com/rgallegocode/app_finanzas';
/**
 * precios.json que publica el workflow de precios. En un fork, el workflow de despliegue lo apunta
 * a la rama `precios` de ese fork.
 */
export const PRICES_URL =
  import.meta.env.VITE_PRICES_URL ||
  'https://raw.githubusercontent.com/rgallegocode/app_finanzas/precios/precios.json';
export const APP_VERSION = import.meta.env.PACKAGE_VERSION ?? '1.0.0';
