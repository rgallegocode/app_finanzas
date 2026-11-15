import { categoryColor } from './categoryColor';
import { ChevronRight } from 'lucide-react';
import { fmt, t } from '../app/config';
import type { Category, Cents } from '../domain/types';

const R = 40;
const STROKE = 18;
const C = 2 * Math.PI * R;
/** Hueco entre porciones (en unidades del contorno) para que se distingan colores parecidos. */
const GAP = 0.8;

/**
 * Gráfico circular (anillo) del gasto por categoría, con el total en el centro y una leyenda
 * de mayor a menor. Con `onSelect`, cada fila de la leyenda abre los gastos de esa categoría.
 */
export function CategoryPie({
  totals,
  lookup,
  onSelect,
}: {
  totals: Map<string, Cents>;
  lookup: (id: string) => Category;
  onSelect?: (categoryId: string) => void;
}) {
  const rows = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  if (rows.length === 0) return null;

  const lens = rows.map(([, amount]) => (amount / total) * C);
  const slices = rows.map(([id], i) => ({
    id,
    len: lens[i]!,
    start: lens.slice(0, i).reduce((a, b) => a + b, 0),
    color: categoryColor(lookup(id).color),
  }));
  const gap = rows.length > 1 ? GAP : 0;

  return (
    <div className="cat-pie">
      <figure className="cat-pie-chart">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={t('details.pieLabel', { total: fmt.money(total) })}
        >
          <g transform="rotate(-90 50 50)">
            {slices.map((s) => (
              <circle
                key={s.id}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth={STROKE}
                strokeDasharray={`${Math.max(0, s.len - gap)} ${C}`}
                strokeDashoffset={-s.start}
              />
            ))}
          </g>
        </svg>
        <figcaption className="cat-pie-center" aria-hidden>
          <span className="amount">{fmt.money(total)}</span>
        </figcaption>
      </figure>
      <ul className="cat-pie-legend">
        {rows.map(([id, amount]) => {
          const c = lookup(id);
          const content = (
            <>
              <span
                className="cat-pie-dot"
                style={{ background: categoryColor(c.color) }}
                aria-hidden
              />
              <span className="cat-bar-name">{c.name}</span>
              <span className="cat-pie-pct">{fmt.percent(amount / total)}</span>
              <span className="amount">{fmt.money(amount)}</span>
              {onSelect && <ChevronRight className="cat-bar-chevron" size={18} aria-hidden />}
            </>
          );
          return (
            <li key={id} className="cat-bar-item">
              {onSelect ? (
                <button
                  type="button"
                  className="cat-pie-row cat-bar-btn"
                  onClick={() => onSelect(id)}
                >
                  {content}
                </button>
              ) : (
                <div className="cat-pie-row">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
