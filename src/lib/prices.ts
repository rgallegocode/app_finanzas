/**
 * Formato de precios.json y lectura de la respuesta de Yahoo Finance.
 *
 * Este archivo lo usan tanto la app como el script del workflow (scripts/update-prices.ts, que
 * se ejecuta con Node sin compilar). Por eso no importa nada en tiempo de ejecución.
 */

/** Último precio conocido de un producto, identificado por su ISIN. */
export interface PriceQuote {
  isin: string;
  name: string;
  /** Símbolo de Yahoo Finance del que sale el precio (p. ej. 0P0001XF40.F). */
  symbol: string;
  currency: string;
  /** Día al que corresponde el precio (aaaa-mm-dd, hora del mercado). */
  date: string;
  /** Valor liquidativo (fondos) o último precio de cotización (ETF/ETP). */
  price: number;
  /** Cierre anterior, para la variación del día. */
  prevPrice: number | null;
  /** Momento exacto del precio según Yahoo (ISO). */
  asOf: string;
}

export interface PricesFile {
  version: 1;
  generatedAt: string;
  quotes: Record<string, PriceQuote>;
}

/** Lo que nos interesa de https://query1.finance.yahoo.com/v8/finance/chart/{símbolo}. */
interface YahooChartResponse {
  chart?: {
    result?: {
      meta?: { currency?: string; gmtoffset?: number; regularMarketTime?: number };
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
  };
}

/** Yahoo devuelve floats de 32 bits (64.361298): los valores liquidativos tienen como mucho 4 decimales. */
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

/** Convierte la respuesta de Yahoo en un PriceQuote (null si no trae ningún precio). */
export function quoteFromYahooChart(
  item: { isin: string; name: string; symbol: string },
  json: unknown,
): PriceQuote | null {
  const result = (json as YahooChartResponse)?.chart?.result?.[0];
  const meta = result?.meta;
  const times = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  if (!meta?.currency) return null;

  const points: { t: number; price: number }[] = [];
  times.forEach((t, i) => {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) points.push({ t, price: c });
  });
  const last = points[points.length - 1];
  if (!last) return null;
  const prev = points[points.length - 2];

  // La fecha del precio en la zona horaria del mercado, no en UTC.
  const offset = meta.gmtoffset ?? 0;
  const date = new Date((last.t + offset) * 1000).toISOString().slice(0, 10);
  const asOfSeconds = Math.max(last.t, meta.regularMarketTime ?? 0);

  return {
    isin: item.isin,
    name: item.name,
    symbol: item.symbol,
    currency: meta.currency,
    date,
    price: round4(last.price),
    prevPrice: prev ? round4(prev.price) : null,
    asOf: new Date(asOfSeconds * 1000).toISOString(),
  };
}

/** Valida el precios.json descargado. Ignora las entradas mal formadas en vez de fallar entero. */
export function parsePricesFile(json: unknown): PricesFile | null {
  if (!json || typeof json !== 'object') return null;
  const raw = json as Partial<PricesFile>;
  if (raw.version !== 1 || !raw.quotes || typeof raw.quotes !== 'object') return null;
  const quotes: Record<string, PriceQuote> = {};
  for (const [isin, q] of Object.entries(raw.quotes)) {
    if (
      q &&
      typeof q.price === 'number' &&
      q.price > 0 &&
      typeof q.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(q.date) &&
      typeof q.name === 'string'
    ) {
      quotes[isin] = {
        isin,
        name: q.name,
        symbol: String(q.symbol ?? ''),
        currency: String(q.currency ?? 'EUR'),
        date: q.date,
        price: q.price,
        prevPrice: typeof q.prevPrice === 'number' && q.prevPrice > 0 ? q.prevPrice : null,
        asOf: String(q.asOf ?? q.date),
      };
    }
  }
  return { version: 1, generatedAt: String(raw.generatedAt ?? ''), quotes };
}
