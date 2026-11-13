import { describe, expect, it } from 'vitest';
import { parsePricesFile, quoteFromYahooChart } from './prices';

const item = { isin: 'IE000ZYRH0Q7', name: 'iShares Dev World', symbol: '0P0001XF40.F' };

/** Respuesta real (recortada) de Yahoo para un fondo: el último día aún no tiene valor. */
const fundChart = {
  chart: {
    result: [
      {
        meta: { currency: 'EUR', gmtoffset: 3600, regularMarketTime: 1762894800 },
        timestamp: [1762729200, 1762815600, 1762894800, 1762981200],
        indicators: { quote: [{ close: [12.35, 12.362, 12.56100082397461, null] }] },
      },
    ],
  },
};

describe('quoteFromYahooChart', () => {
  it('toma el último cierre con valor, el anterior y la fecha en hora del mercado', () => {
    expect(quoteFromYahooChart(item, fundChart)).toEqual({
      ...item,
      currency: 'EUR',
      date: '2025-11-11',
      price: 12.561,
      prevPrice: 12.362,
      asOf: '2025-11-11T21:00:00.000Z',
    });
  });

  it('devuelve null si no hay precios', () => {
    expect(quoteFromYahooChart(item, { chart: { result: [] } })).toBeNull();
    expect(quoteFromYahooChart(item, null)).toBeNull();
  });
});

describe('parsePricesFile', () => {
  it('descarta entradas mal formadas', () => {
    const file = parsePricesFile({
      version: 1,
      generatedAt: '2026-11-13T09:00:00Z',
      quotes: {
        OK: { name: 'Bien', date: '2026-11-11', price: 10, prevPrice: 9 },
        MAL: { name: 'Sin precio', date: '2026-11-11' },
      },
    });
    expect(Object.keys(file!.quotes)).toEqual(['OK']);
    expect(file!.quotes.OK!.prevPrice).toBe(9);
  });

  it('rechaza versiones desconocidas', () => {
    expect(parsePricesFile({ version: 2, quotes: {} })).toBeNull();
  });
});
