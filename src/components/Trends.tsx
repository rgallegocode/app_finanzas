import { fmt, t } from '../app/config';
import { monthlyTotals, paceVsPreviousMonth, risingCategories } from '../domain/trends';
import type { Category, Expense, MonthKey } from '../domain/types';
import { monthOf, todayISO } from '../lib/dates';

/** Evolución de los últimos 6 meses, ritmo frente al mes anterior y categorías que suben. */
export function Trends({
  expenses,
  month,
  lookup,
}: {
  expenses: Expense[];
  month: MonthKey;
  lookup: (id: string) => Category;
}) {
  const today = todayISO();
  const isCurrent = monthOf(today) === month;
  const totals = monthlyTotals(expenses, month, 6);
  const max = Math.max(1, ...totals.map((m) => m.total));
  if (totals.every((m) => m.total === 0)) return null;

  const pace = isCurrent ? paceVsPreviousMonth(expenses, today) : null;
  const rises = isCurrent ? risingCategories(expenses, today) : [];

  return (
    <section className="card" aria-labelledby="trends">
      <h2 id="trends" className="section-title">
        {t('trends.title')}
      </h2>
      <ol className="month-bars" aria-label={t('trends.chart')}>
        {totals.map((m) => (
          <li key={m.month} className={m.month === month ? 'current' : undefined}>
            <span className="month-bar-value amount">{fmt.moneyShort(m.total)}</span>
            <span className="month-bar-track" aria-hidden>
              <span className="month-bar-fill" style={{ height: `${(m.total / max) * 100}%` }} />
            </span>
            <span className="month-bar-label">{fmt.monthShort(m.month)}</span>
          </li>
        ))}
      </ol>
      {pace && pace.change !== null && (
        <p className={`trend-line ${pace.change > 0 ? 'status-over' : 'status-ok'}`}>
          {pace.change > 0
            ? t('trends.paceUp', { percent: fmt.percent(pace.change) })
            : t('trends.paceDown', { percent: fmt.percent(-pace.change) })}
        </p>
      )}
      {rises.length > 0 && (
        <ul className="trend-rises">
          {rises.map((r) => (
            <li key={r.categoryId}>
              {t('trends.rise', {
                category: lookup(r.categoryId).name,
                percent: fmt.percent(r.change),
                average: fmt.money(r.average),
              })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
