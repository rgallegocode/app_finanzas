import { describe, expect, it } from 'vitest';
import type { PriceQuote } from '../lib/prices';
import {
  isStale,
  portfolioSummary,
  position,
  positionTotals,
  UNIT_SCALE,
  valueOf,
  xirr,
} from './investments';
import type { Holding, InvestmentOp } from './types';

const holding: Holding = {
  id: 'h1',
  isin: 'IE000ZYRH0Q7',
  name: 'iShares Developed World',
  color: '#2563eb',
  order: 0,
  updatedAt: '',
  deleted: false,
};

let n = 0;
const op = (
  date: string,
  type: 'buy' | 'sell',
  euros: number,
  units: number,
  holdingId = 'h1',
): InvestmentOp => ({
  id: `op${++n}`,
  holdingId,
  date,
  type,
  amount: Math.round(euros * 100),
  units: Math.round(units * UNIT_SCALE),
  note: '',
  createdAt: `${date}T10:00:00.000Z`,
  updatedAt: '',
  deleted: false,
});

const quote = (
  price: number,
  date = '2026-11-11',
  prevPrice: number | null = null,
): PriceQuote => ({
  isin: holding.isin,
  name: holding.name,
  symbol: '0P0001XF40.F',
  currency: 'EUR',
  date,
  price,
  prevPrice,
  asOf: `${date}T21:00:00.000Z`,
});

describe('positionTotals', () => {
  it('suma compras', () => {
    const t = positionTotals([op('2026-01-05', 'buy', 100, 10), op('2026-02-05', 'buy', 100, 8)]);
    expect(t).toEqual({ units: 18 * UNIT_SCALE, costBasis: 20000, realized: 0 });
  });

  it('una venta parcial saca el coste medio proporcional y apunta la ganancia realizada', () => {
    const t = positionTotals([
      op('2026-01-05', 'buy', 100, 10), // 10 €/part.
      op('2026-02-05', 'buy', 200, 10), // 20 €/part. -> coste medio 15 €
      op('2026-03-05', 'sell', 125, 5), // vende 5 part. a 25 € (coste 75 €)
    ]);
    expect(t.units).toBe(15 * UNIT_SCALE);
    expect(t.costBasis).toBe(22500);
    expect(t.realized).toBe(5000);
  });

  it('ordena por fecha aunque las operaciones lleguen desordenadas', () => {
    const t = positionTotals([op('2026-03-05', 'sell', 50, 5), op('2026-01-05', 'buy', 100, 10)]);
    expect(t).toEqual({ units: 5 * UNIT_SCALE, costBasis: 5000, realized: 0 });
  });

  it('vender todo deja la posición a cero', () => {
    const t = positionTotals([op('2026-01-05', 'buy', 100, 10), op('2026-02-05', 'sell', 90, 10)]);
    expect(t).toEqual({ units: 0, costBasis: 0, realized: -1000 });
  });
});

describe('position', () => {
  it('valora con el precio de mercado y calcula ganancia y variación del día', () => {
    const p = position(holding, [op('2026-10-01', 'buy', 1000, 80)], quote(13.5, '2026-11-11', 13));
    expect(p.priceSource).toBe('market');
    expect(p.value).toBe(108000);
    expect(p.gain).toBe(8000);
    expect(p.gainRatio).toBeCloseTo(0.08);
    expect(p.dayChange).toBe(4000);
  });

  it('sin precio de mercado usa el de la última operación', () => {
    const p = position(holding, [op('2026-10-01', 'buy', 1000, 80)], undefined);
    expect(p.priceSource).toBe('lastOperation');
    expect(p.price).toBe(12.5);
    expect(p.value).toBe(100000);
    expect(p.gain).toBe(0);
  });

  it('si la última operación es más reciente que el precio publicado, manda la operación', () => {
    const p = position(holding, [op('2026-11-12', 'buy', 1000, 80)], quote(13, '2026-11-11'));
    expect(p.priceSource).toBe('lastOperation');
  });
});

describe('valueOf', () => {
  it('redondea a céntimos', () => {
    expect(valueOf(Math.round(12.345678 * UNIT_SCALE), 12.561)).toBe(15507);
  });
});

describe('xirr', () => {
  it('una sola aportación que crece un 10 % en un año da un 10 %', () => {
    expect(
      xirr([
        { date: '2025-01-01', amount: -1000 },
        { date: '2026-01-01', amount: 1100 },
      ]),
    ).toBeCloseTo(0.1, 4);
  });

  it('devuelve null si no hay cambio de signo', () => {
    expect(
      xirr([
        { date: '2025-01-01', amount: -1000 },
        { date: '2026-01-01', amount: -5 },
      ]),
    ).toBeNull();
  });
});

describe('portfolioSummary', () => {
  it('no anualiza con menos de un año de historia', () => {
    const ops = [op('2026-06-01', 'buy', 1000, 100)];
    const s = portfolioSummary([position(holding, ops, quote(11))], ops, '2026-11-13');
    expect(s.value).toBe(110000);
    expect(s.gain).toBe(10000);
    expect(s.annualReturn).toBeNull();
  });

  it('con más de un año calcula la TIR', () => {
    const ops = [op('2025-11-13', 'buy', 1000, 100)];
    const s = portfolioSummary(
      [position(holding, ops, quote(11, '2026-11-13'))],
      ops,
      '2026-11-13',
    );
    expect(s.annualReturn).toBeCloseTo(0.1, 3);
  });
});

describe('isStale', () => {
  it('tolera fines de semana pero avisa a partir de 5 días', () => {
    expect(isStale('2026-11-06', '2026-11-09')).toBe(false);
    expect(isStale('2026-11-06', '2026-11-11')).toBe(true);
  });
});
