import { describe, expect, it } from 'vitest';
import { normalize, searchExpenses, searchIncomes } from './search';
import type { Category, Expense, Income } from './types';

const cats: Record<string, string> = { cafes: 'Cafés', super: 'Supermercado' };
const lookup = (id: string) => ({ id, name: cats[id] ?? id }) as Category;

let n = 0;
const exp = (date: string, cents: number, categoryId: string, note = ''): Expense => ({
  id: `e${++n}`,
  date,
  amount: cents,
  categoryId,
  note,
  recurringId: '',
  createdAt: `${date}T10:00:00.000Z`,
  updatedAt: '',
  deleted: false,
});

const xs = [
  exp('2026-10-01', 320, 'cafes', 'Cortado'),
  exp('2026-11-02', 4550, 'super', 'Mercadona compra grande'),
  exp('2026-11-05', 1250, 'super', 'Frutería'),
];

describe('searchExpenses', () => {
  it('ignora tildes y mayúsculas y busca en nota y categoría', () => {
    expect(searchExpenses(xs, 'CAFES', lookup).map((e) => e.note)).toEqual(['Cortado']);
    expect(searchExpenses(xs, 'fruteria', lookup).map((e) => e.note)).toEqual(['Frutería']);
  });

  it('exige todas las palabras y ordena del más reciente al más antiguo', () => {
    expect(searchExpenses(xs, 'super', lookup).map((e) => e.date)).toEqual([
      '2026-11-05',
      '2026-11-02',
    ]);
    expect(searchExpenses(xs, 'mercadona grande', lookup)).toHaveLength(1);
    expect(searchExpenses(xs, 'mercadona lidl', lookup)).toHaveLength(0);
  });

  it('encuentra por importe exacto', () => {
    expect(searchExpenses(xs, '12,5', lookup).map((e) => e.note)).toEqual(['Frutería']);
    expect(searchExpenses(xs, '45.50', lookup)).toHaveLength(1);
  });

  it('una búsqueda vacía no devuelve nada', () => {
    expect(searchExpenses(xs, '  ', lookup)).toEqual([]);
  });
});

describe('normalize', () => {
  it('quita tildes', () => expect(normalize(' Ñandú Café ')).toBe('nandu cafe'));
});

describe('searchIncomes', () => {
  const inc = (date: string, cents: number, note: string): Income => ({
    id: note,
    date,
    amount: cents,
    categoryId: '',
    recurringId: '',
    note,
    createdAt: `${date}T10:00:00.000Z`,
    updatedAt: '',
    deleted: false,
  });
  const incomes = [
    inc('2026-10-28', 215000, 'Nómina octubre'),
    inc('2026-11-03', 4500, 'Bizum cena'),
  ];

  it('busca en la nota sin tildes', () =>
    expect(searchIncomes(incomes, 'nomina').map((i) => i.note)).toEqual(['Nómina octubre']));

  it('busca por importe exacto', () =>
    expect(searchIncomes(incomes, '45').map((i) => i.note)).toEqual(['Bizum cena']));
});
