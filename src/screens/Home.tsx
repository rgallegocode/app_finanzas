import { Plus } from 'lucide-react';
import { fmt, t } from '../app/config';
import { useBudgets, useCategoryLookup, useMonthExpenses } from '../app/data';
import { navigate, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CategoryBars } from '../components/CategoryBars';
import { ExpenseItem } from '../components/ExpenseItem';
import { MonthPicker } from '../components/MonthPicker';
import { ProgressBar } from '../components/ProgressBar';
import { TopBar } from '../components/TopBar';
import { deleteExpense, restoreExpense } from '../data/repo';
import { budgetSummary, groupByDay, totalsByCategory } from '../domain/stats';
import type { MonthKey } from '../domain/types';
import { addDays, todayISO } from '../lib/dates';

export function Home({ month, setMonth }: { month: MonthKey; setMonth: (m: MonthKey) => void }) {
  const db = useDb();
  const toast = useToast();
  const expenses = useMonthExpenses(month);
  const budgets = useBudgets(month);
  const lookup = useCategoryLookup();

  const today = todayISO();
  const yesterday = addDays(today, -1);
  const list = expenses ?? [];
  const summary = budgetSummary(budgets ?? [], list);
  const groups = groupByDay(list);

  const dayLabel = (date: string) =>
    date === today
      ? t('common.today')
      : date === yesterday
        ? t('common.yesterday')
        : fmt.dayHeading(date);

  return (
    <>
      <TopBar>
        <MonthPicker month={month} onChange={setMonth} />
      </TopBar>
      <main className="screen" id="main">
        <section
          className="card summary"
          aria-label={t('home.spentIn', { month: fmt.month(month) })}
        >
          <p className="summary-label">{t('home.spentIn', { month: fmt.month(month) })}</p>
          <p className="summary-total amount">{fmt.money(summary.spent)}</p>
          {summary.budgeted > 0 ? (
            <>
              <p className={`summary-remaining status-${summary.status}`}>
                {summary.remaining >= 0
                  ? t('home.remaining', {
                      amount: fmt.money(summary.remaining),
                      budget: fmt.money(summary.budgeted),
                    })
                  : t('home.over', {
                      amount: fmt.money(-summary.remaining),
                      budget: fmt.money(summary.budgeted),
                    })}
              </p>
              <ProgressBar
                ratio={summary.ratio ?? 0}
                status={summary.status}
                label={fmt.percent(summary.ratio ?? 0)}
              />
            </>
          ) : (
            <p className="summary-remaining muted">
              {t('home.noBudget')} ·{' '}
              <button type="button" className="link-btn" onClick={() => navigate(ROUTES.budget)}>
                {t('home.setBudget')}
              </button>
            </p>
          )}
        </section>

        {list.length > 0 && (
          <section className="card" aria-labelledby="by-cat">
            <h2 id="by-cat" className="section-title">
              {t('home.byCategory')}
            </h2>
            <CategoryBars totals={totalsByCategory(list)} lookup={lookup} />
          </section>
        )}

        <section aria-labelledby="latest">
          <h2 id="latest" className="section-title">
            {t('home.latest')}
          </h2>
          {expenses && list.length === 0 && <p className="empty">{t('home.empty')}</p>}
          {list.length > 0 && <p className="hint">{t('home.swipeHint')}</p>}
          {groups.map((g) => (
            <div key={g.date} className="day-group">
              <h3 className="day-heading">
                <span>{dayLabel(g.date)}</span>
                <span
                  className="amount"
                  aria-label={t('home.dayTotal', { amount: fmt.money(g.total) })}
                >
                  {fmt.money(g.total)}
                </span>
              </h3>
              <ul className="expense-list">
                {g.items.map((e) => (
                  <ExpenseItem
                    key={e.id}
                    expense={e}
                    category={lookup(e.categoryId)}
                    onOpen={() => navigate(ROUTES.edit(e.id))}
                    onDelete={() => {
                      void deleteExpense(db, e);
                      toast(t('home.deleted'), {
                        label: t('common.undo'),
                        run: () => void restoreExpense(db, e),
                      });
                    }}
                  />
                ))}
              </ul>
            </div>
          ))}
        </section>
      </main>
      <button
        type="button"
        className="fab"
        aria-label={t('home.add')}
        onClick={() => navigate(ROUTES.add)}
      >
        <Plus size={30} aria-hidden />
      </button>
    </>
  );
}
