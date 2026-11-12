import { describe, expect, it } from 'vitest';
import type { Category, Expense } from '../domain/types';
import { expensesToCsv } from './csv';

const labels = {
  date: 'fecha',
  amount: 'importe',
  category: 'categoría',
  note: 'nota',
  recurring: 'recurrente',
  yes: 'sí',
};
const cats: Category[] = [
  {
    id: 'c',
    name: 'Cafés',
    icon: 'coffee',
    color: '#000',
    order: 0,
    updatedAt: '',
    deleted: false,
  },
];
const e = (
  id: string,
  date: string,
  amount: number,
  note = '',
  recurringId = '',
  deleted = false,
): Expense => ({
  id,
  date,
  amount,
  categoryId: 'c',
  note,
  recurringId,
  createdAt: date,
  updatedAt: '',
  deleted,
});

describe('expensesToCsv', () => {
  it('formato español con ; y comillas cuando hace falta', () => {
    const csv = expensesToCsv(
      [
        e('2', '2026-11-12', 1200, 'con "Ana"; y Luis'),
        e('1', '2026-11-01', 250, '', 'r1'),
        e('3', '2026-11-02', 1, '', '', true),
      ],
      cats,
      labels,
      'es-ES',
    );
    expect(csv.split('\r\n')).toEqual([
      'fecha;importe;categoría;nota;recurrente',
      '01/11/2026;2,50;Cafés;;sí',
      '12/11/2026;12,00;Cafés;"con ""Ana""; y Luis";',
    ]);
  });

  it('formato inglés con comas', () => {
    expect(
      expensesToCsv([e('1', '2026-11-01', 123456)], cats, labels, 'en-GB').split('\r\n')[1],
    ).toBe('01/11/2026,1234.56,Cafés,,');
  });
});
