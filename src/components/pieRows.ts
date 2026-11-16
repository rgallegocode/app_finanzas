import { CATEGORY_COLORS } from '../data/defaults';
import type { Category, Cents } from '../domain/types';
import { categoryColorIndex, paletteColor } from './categoryColor';

/** Color de la porción «Otras»: neutro, para que no se confunda con ninguna categoría. */
export const OTHER_COLOR = 'var(--border-strong)';

export interface PieRow {
  /** Id con el que se abre la categoría (si se juntaron varias, la de más gasto). */
  id: string;
  category: Category;
  amount: Cents;
  /** Color en el gráfico: único por porción; las pequeñas que no caben comparten OTHER_COLOR. */
  color: string;
  /** true si va dentro de la porción «Otras». */
  grouped: boolean;
}

/**
 * Filas del gráfico circular, de mayor a menor:
 * - Las categorías que se muestran con el mismo nombre (p. ej. varias borradas que salen como
 *   «Sin categoría», o duplicadas por la sincronización) se suman en una sola.
 * - Cada porción lleva un color distinto: la paleta tiene 16 y puede haber más categorías, así que dos
 *   podían salir iguales y parecer una dentro de otra. Se respeta el color propio si está libre.
 * - Si hay más categorías que colores, las más pequeñas se juntan en una porción gris «Otras».
 */
export function pieRows(totals: Map<string, Cents>, lookup: (id: string) => Category): PieRow[] {
  const merged = new Map<string, { id: string; top: Cents; category: Category; amount: Cents }>();
  for (const [id, amount] of totals) {
    if (amount <= 0) continue;
    const category = lookup(id);
    const key = category.name.trim().toLocaleLowerCase();
    const prev = merged.get(key);
    if (!prev) merged.set(key, { id, top: amount, category, amount });
    else {
      prev.amount += amount;
      if (amount > prev.top) Object.assign(prev, { id, top: amount, category });
    }
  }
  const rows = [...merged.values()].sort(
    (a, b) => b.amount - a.amount || a.category.name.localeCompare(b.category.name),
  );

  const n = CATEGORY_COLORS.length;
  const coloured = rows.length <= n ? rows.length : n - 1;
  const used = new Set<number>();
  const colourOf = new Map<number, number>();
  // Primero quien puede quedarse su color (por orden de gasto); luego el resto, con los libres.
  rows.slice(0, coloured).forEach((r, i) => {
    const own = categoryColorIndex(r.category.color);
    if (!used.has(own)) {
      used.add(own);
      colourOf.set(i, own);
    }
  });
  rows.slice(0, coloured).forEach((_, i) => {
    if (colourOf.has(i)) return;
    const free = [...Array(n).keys()].find((c) => !used.has(c))!;
    used.add(free);
    colourOf.set(i, free);
  });

  return rows.map((r, i) => ({
    id: r.id,
    category: r.category,
    amount: r.amount,
    color: i < coloured ? paletteColor(colourOf.get(i)!) : OTHER_COLOR,
    grouped: i >= coloured,
  }));
}
