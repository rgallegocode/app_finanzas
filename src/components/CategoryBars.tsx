import { fmt, t } from '../app/config';
import type { Category, Cents } from '../domain/types';
import { CategoryIcon } from './CategoryIcon';

/** Barras horizontales por categoría, de mayor a menor gasto. */
export function CategoryBars({
  totals,
  lookup,
}: {
  totals: Map<string, Cents>;
  lookup: (id: string) => Category;
}) {
  const rows = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  const max = rows[0]?.[1] ?? 1;
  if (rows.length === 0) return null;
  return (
    <ul className="cat-bars">
      {rows.map(([id, amount]) => {
        const c = lookup(id);
        return (
          <li key={id} className="cat-bar">
            <CategoryIcon category={c} size={32} />
            <div className="cat-bar-main">
              <div className="cat-bar-text">
                <span className="cat-bar-name">{c.name}</span>
                <span className="amount">{fmt.money(amount)}</span>
              </div>
              <div className="cat-bar-track" aria-hidden>
                <div
                  className="cat-bar-fill"
                  style={{ width: `${(amount / max) * 100}%`, background: c.color }}
                />
              </div>
              <span className="sr-only">
                {t('home.ofTotal', { percent: fmt.percent(amount / total) })}
              </span>
            </div>
            <span className="cat-bar-pct" aria-hidden>
              {fmt.percent(amount / total)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
