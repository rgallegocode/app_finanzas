import { describe, expect, it } from 'vitest';
import { addDays } from '../lib/dates';
import { antHabits } from './antExpenses';
import type { Expense } from './types';

let n = 0;
const exp = (date: string, cents: number, categoryId: string, recurringId = ''): Expense => ({
  id: `e${++n}`,
  date,
  amount: cents,
  categoryId,
  note: '',
  recurringId,
  createdAt: `${date}T10:00:00Z`,
  updatedAt: '',
  deleted: false,
});

const today = '2026-11-13';
/** Un gasto cada `every` días durante los últimos 70 días. */
const series = (cents: number, categoryId: string, every: number) =>
  Array.from({ length: Math.floor(70 / every) }, (_, i) =>
    exp(addDays(today, -i * every), cents, categoryId),
  );

describe('antHabits', () => {
  it('detecta gastos pequeños y frecuentes y los proyecta a un año', () => {
    const habits = antHabits(
      [
        ...series(250, 'cafes', 2), // 35 cafés en 70 días
        ...series(4000, 'super', 2), // frecuentes pero grandes: no son hormiga
        ...series(500, 'ocio', 7), // pequeños pero 1 vez por semana: no cuentan
        exp(today, 1000, 'cafes', 'suscripcion'), // recurrente: no cuenta
      ],
      today,
      70,
    );
    expect(habits.map((h) => h.categoryId)).toEqual(['cafes']);
    expect(habits[0]!.perWeek).toBeCloseTo(3.5);
    expect(habits[0]!.perYear).toBe(Math.round(((35 * 250) / 70) * 365));
  });
});
