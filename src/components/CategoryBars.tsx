import { categoryColor } from './categoryColor';
import { fmt, t } from '../app/config';
import type { Category, Cents } from '../domain/types';
import { ChevronRight } from 'lucide-react';
import { useHistoryState } from '../app/router';
import { CategoryIcon } from './CategoryIcon';

/**
 * Barras horizontales por categoría, de mayor a menor gasto. Con `onSelect`, cada fila es un botón
 * que abre los gastos de esa categoría. Con `limit`, solo enseña las mayores y un botón para ver
 * el resto (lo desplegado se recuerda al volver atrás).
 */
export function CategoryBars({
  totals,
  lookup,
  onSelect,
  showPercent = true,
  limit,
}: {
  totals: Map<string, Cents>;
  lookup: (id: string) => Category;
  onSelect?: (categoryId: string) => void;
  showPercent?: boolean;
  limit?: number;
}) {
  const [expanded, setExpanded] = useHistoryState('catsExpanded', false);
  const rows = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  const max = rows[0]?.[1] ?? 1;
  if (rows.length === 0) return null;
  const collapsible = limit !== undefined && rows.length > limit;
  const shown = collapsible && !expanded ? rows.slice(0, limit) : rows;
  return (
    <>
      <ul className="cat-bars">
        {shown.map(([id, amount]) => {
          const c = lookup(id);
          const content = (
            <>
              <CategoryIcon category={c} size={32} />
              <div className="cat-bar-main">
                <div className="cat-bar-text">
                  <span className="cat-bar-name">{c.name}</span>
                  <span className="amount">{fmt.money(amount)}</span>
                </div>
                <div className="cat-bar-track" aria-hidden>
                  <div
                    className="cat-bar-fill"
                    style={{
                      width: `${(amount / max) * 100}%`,
                      background: categoryColor(c.color),
                    }}
                  />
                </div>
                <span className="sr-only">
                  {t('home.ofTotal', { percent: fmt.percent(amount / total) })}
                </span>
              </div>
              {showPercent && (
                <span className="cat-bar-pct" aria-hidden>
                  {fmt.percent(amount / total)}
                </span>
              )}
              {onSelect && <ChevronRight className="cat-bar-chevron" size={18} aria-hidden />}
            </>
          );
          return (
            <li key={id} className="cat-bar-item">
              {onSelect ? (
                <button type="button" className="cat-bar cat-bar-btn" onClick={() => onSelect(id)}>
                  {content}
                </button>
              ) : (
                <div className="cat-bar">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
      {collapsible && (
        <button
          type="button"
          className="btn btn-secondary full more-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('home.showLessCats') : t('home.showAllCats', { n: rows.length })}
        </button>
      )}
    </>
  );
}
