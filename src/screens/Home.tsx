import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { fmt, t } from '../app/config';
import {
  useBudgets,
  useCategoryLookup,
  useAllExpenses,
  useExpensesUntil,
  useInvestmentOps,
  useMonthExpenses,
  useMonthIncomes,
} from '../app/data';
import { navigate, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CategoryBars } from '../components/CategoryBars';
import { ExpenseItem } from '../components/ExpenseItem';
import { AntHabits } from '../components/AntHabits';
import { IncomeList } from '../components/Incomes';
import { SavingsGoalSummary } from '../components/SavingsGoal';
import { Trends } from '../components/Trends';
import { MonthPicker } from '../components/MonthPicker';
import { ProgressBar } from '../components/ProgressBar';
import { TopBar } from '../components/TopBar';
import { deleteExpense, restoreExpense } from '../data/repo';
import { netInvested } from '../domain/projection';
import { searchExpenses } from '../domain/search';
import { budgetSummary, groupByDay, savings, totalsByCategory } from '../domain/stats';
import type { Income, MonthKey } from '../domain/types';
import { addDays, monthOf, todayISO } from '../lib/dates';

export function Home({ month, setMonth }: { month: MonthKey; setMonth: (m: MonthKey) => void }) {
  const db = useDb();
  const toast = useToast();
  const expenses = useMonthExpenses(month);
  const budgets = useBudgets(month);
  const lookup = useCategoryLookup();
  const incomes = useMonthIncomes(month) ?? [];
  const history = useExpensesUntil(month, 6);
  const invested = netInvested(useInvestmentOps() ?? [], month);
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const all = useAllExpenses(searching);
  const [editingIncome, setEditingIncome] = useState<Income | 'new' | null>(null);

  const today = todayISO();
  const yesterday = addDays(today, -1);
  const list = expenses ?? [];
  const summary = budgetSummary(budgets ?? [], list);
  const results = searching ? searchExpenses(all ?? [], query, lookup) : [];
  const groups = groupByDay(searching ? results : list);
  const saving = savings(incomes, list);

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
          <p className="summary-income">
            {saving.rate !== null && (
              <span className={saving.saved >= 0 ? 'status-ok' : 'status-over'}>
                {saving.saved >= 0
                  ? t('income.summary', {
                      income: fmt.money(saving.income),
                      saved: fmt.money(saving.saved),
                      rate: fmt.percent(saving.rate),
                    })
                  : t('income.summaryNegative', {
                      income: fmt.money(saving.income),
                      amount: fmt.money(-saving.saved),
                    })}
                {invested > 0 && ` · ${t('income.invested', { amount: fmt.money(invested) })}`}{' '}
                ·{' '}
              </span>
            )}
            <button type="button" className="link-btn" onClick={() => setEditingIncome('new')}>
              {t('income.add')}
            </button>
          </p>
          {month === monthOf(today) && (
            <SavingsGoalSummary income={saving.income} spent={saving.spent} />
          )}
        </section>

        <IncomeList incomes={incomes} editing={editingIncome} setEditing={setEditingIncome} />

        {history && <Trends expenses={history} month={month} lookup={lookup} />}

        {month === monthOf(today) && <AntHabits lookup={lookup} />}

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
          <div className="search-box">
            <Search size={18} aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('search.label')}
            />
            {searching && (
              <button
                type="button"
                className="icon-btn small"
                aria-label={t('search.clear')}
                onClick={() => setQuery('')}
              >
                <X size={18} aria-hidden />
              </button>
            )}
          </div>
          {searching ? (
            <p className="hint" role="status">
              {results.length > 0
                ? t('search.results', { n: results.length })
                : t('search.empty', { query: query.trim() })}
            </p>
          ) : (
            <>
              {expenses && list.length === 0 && <p className="empty">{t('home.empty')}</p>}
              {list.length > 0 && <p className="hint">{t('home.swipeHint')}</p>}
            </>
          )}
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
