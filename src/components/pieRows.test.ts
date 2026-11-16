import { describe, expect, it } from 'vitest';
import { CATEGORY_COLORS } from '../data/defaults';
import type { Category } from '../domain/types';
import { OTHER_COLOR, pieRows } from './pieRows';

const cat = (id: string, name: string, color: string): Category => ({
  id,
  name,
  color,
  kind: 'expense',
  icon: 'help',
  order: 0,
  updatedAt: '2026-01-01T00:00:00.000Z',
  deleted: false,
});

describe('pieRows', () => {
  it('ordena de mayor a menor y da un color distinto a cada porción', () => {
    // Dos categorías con el mismo color guardado.
    const cats = new Map([
      ['a', cat('a', 'Casa', CATEGORY_COLORS[0]!)],
      ['b', cat('b', 'Ocio', CATEGORY_COLORS[0]!)],
      ['c', cat('c', 'Coche', CATEGORY_COLORS[2]!)],
    ]);
    const rows = pieRows(
      new Map([
        ['a', 500],
        ['b', 9000],
        ['c', 1200],
      ]),
      (id) => cats.get(id)!,
    );
    expect(rows.map((r) => r.id)).toEqual(['b', 'c', 'a']);
    expect(new Set(rows.map((r) => r.color)).size).toBe(3);
    // La de más gasto conserva su color; la otra recibe uno libre.
    expect(rows[0]!.color).toBe('var(--cat-1)');
    expect(rows[1]!.color).toBe('var(--cat-3)');
  });

  it('junta las que se muestran con el mismo nombre', () => {
    const unknown = (id: string) => cat(id, 'Sin categoría', '#94a3b8');
    const rows = pieRows(
      new Map([
        ['x', 100],
        ['y', 300],
      ]),
      unknown,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'y', amount: 400 });
  });

  it('con más categorías que colores agrupa las pequeñas en gris', () => {
    const totals = new Map([...Array(18).keys()].map((i) => [`c${i}`, (18 - i) * 100]));
    const rows = pieRows(totals, (id) => cat(id, id, CATEGORY_COLORS[0]!));
    const coloured = rows.filter((r) => !r.grouped);
    expect(coloured).toHaveLength(CATEGORY_COLORS.length - 1);
    expect(new Set(coloured.map((r) => r.color)).size).toBe(coloured.length);
    expect(rows.filter((r) => r.grouped).every((r) => r.color === OTHER_COLOR)).toBe(true);
    expect(rows.filter((r) => r.grouped).map((r) => r.id)).toEqual(['c15', 'c16', 'c17']);
  });
});
