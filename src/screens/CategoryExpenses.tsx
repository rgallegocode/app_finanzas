import { catVar } from '../components/categoryColor';
import { fmt, t } from '../app/config';
import { useBudgets, useCategoryLookup, useMonthExpenses } from '../app/data';
import { CategoryIcon } from '../components/CategoryIcon';
import { MonthPicker } from '../components/MonthPicker';
import { MovementList } from '../components/MovementList';
import { ProgressBar } from '../components/ProgressBar';
import { TopBar } from '../components/TopBar';
import { budgetStatus, groupMovementsByDay, sumAmounts } from '../domain/stats';
import type { MonthKey } from '../domain/types';

/** Todos los gastos de una categoría en el mes elegido. */
export function CategoryExpenses({
  categoryId,
  month,
  setMonth,
}: {
  categoryId: string;
  month: MonthKey;
  setMonth: (m: MonthKey) => void;
}) {
  const lookup = useCategoryLookup();
  const category = lookup(categoryId);
  const expenses = useMonthExpenses(month);
  const budget = (useBudgets(month) ?? []).find((b) => b.categoryId === categoryId)?.amount;

  const list = (expenses ?? []).filter((e) => e.categoryId === categoryId);
  const spent = sumAmounts(list);
  const { days } = groupMovementsByDay(list, []);
  const status = budget !== undefined ? budgetStatus(spent, budget) : 'ok';

  return (
    <>
      <TopBar title={category.name} showBack />
      <main className="screen" id="main">
        <MonthPicker month={month} onChange={setMonth} />
        <section className="card summary" aria-label={category.name} style={catVar(category.color)}>
          <div className="totals-row">
            <div>
              <p className="summary-label">{t('budget.spent')}</p>
              <p className="summary-total amount">{fmt.money(spent)}</p>
            </div>
            <CategoryIcon category={category} size={48} />
          </div>
          {budget !== undefined && (
            <>
              <ProgressBar
                ratio={budget > 0 ? spent / budget : spent > 0 ? 2 : 0}
                status={status}
                label={t('budget.progress', {
                  spent: fmt.money(spent),
                  budget: fmt.money(budget),
                  percent: budget > 0 ? fmt.percent(spent / budget) : '—',
                })}
              />
              <p className={`summary-remaining status-${status}`}>
                {budget - spent >= 0
                  ? t('budget.remaining', { amount: fmt.money(budget - spent) })
                  : t('budget.over', { amount: fmt.money(spent - budget) })}
              </p>
            </>
          )}
        </section>
        {expenses && list.length === 0 && <p className="empty">{t('category.empty')}</p>}
        <section aria-label={t('home.latest')}>
          <MovementList days={days} lookup={lookup} />
        </section>
      </main>
    </>
  );
}
