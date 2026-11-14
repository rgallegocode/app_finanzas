import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { fmt, t } from '../app/config';
import {
  useAllExpenses,
  useAllIncomes,
  useBudgets,
  useCategoryLookup,
  useMonthExpenses,
  useMonthIncomes,
  useRecurring,
  useSetting,
} from '../app/data';
import { navigate, ROUTES, useHistoryState } from '../app/router';
import { CategoryBars } from '../components/CategoryBars';
import { MonthPicker } from '../components/MonthPicker';
import { MovementList } from '../components/MovementList';
import { GoalSheet } from '../components/SavingsGoal';
import { TopBar } from '../components/TopBar';
import {
  homeSummary,
  monthClose,
  parseGoal,
  pendingRecurring,
  SAVINGS_GOAL_KEY,
  type MonthClose,
} from '../domain/goal';
import { searchExpenses, searchIncomes } from '../domain/search';
import { groupMovementsByDay, sumAmounts, totalsByCategory } from '../domain/stats';
import type { MonthKey } from '../domain/types';
import { monthOf, todayISO } from '../lib/dates';

const PAGE_SIZE = 30;

/**
 * Inicio: lo que puedes gastar, el dinero del mes, el reparto por categoría y todos los
 * movimientos por días (paginados). Las cifras de detalle viven en la pestaña Detalles.
 */
export function Home({ month, setMonth }: { month: MonthKey; setMonth: (m: MonthKey) => void }) {
  const expenses = useMonthExpenses(month);
  const incomes = useMonthIncomes(month);
  const budgets = useBudgets(month);
  const recurring = useRecurring();
  const goalText = useSetting(SAVINGS_GOAL_KEY);
  const lookup = useCategoryLookup();
  // Páginas cargadas: se recuerda al volver de editar un gasto, igual que el scroll.
  const [pages, setPages] = useHistoryState('pages', 1);
  const [query, setQuery] = useState('');
  const [goalOpen, setGoalOpen] = useState(false);
  const searching = query.trim().length > 0;
  const all = useAllExpenses(searching);
  const allIncomes = useAllIncomes(searching);

  const today = todayISO();
  const list = expenses ?? [];
  const incomeList = incomes ?? [];
  const spent = sumAmounts(list);
  const income = sumAmounts(incomeList);
  const budgeted = sumAmounts(budgets ?? []);
  const goal = parseGoal(goalText);
  const past = month < monthOf(today);
  const s = homeSummary({
    month,
    today,
    income,
    spent,
    recurringSpent: sumAmounts(list.filter((e) => e.recurringId)),
    budgeted,
    goal,
    pendingRecurring: pendingRecurring(recurring ?? [], today),
    todaySpent: sumAmounts(list.filter((e) => e.date === today && !e.recurringId)),
  });

  const results = searching ? searchExpenses(all ?? [], query, lookup) : [];
  const incomeResults = searching ? searchIncomes(allIncomes ?? [], query) : [];
  const found = results.length + incomeResults.length;
  const { days, total } = searching
    ? groupMovementsByDay(results, incomeResults)
    : groupMovementsByDay(list, incomeList, pages * PAGE_SIZE);
  const shown = Math.min(total, pages * PAGE_SIZE);
  const loaded = expenses !== undefined && incomes !== undefined;
  // La tarjeta espera a todo lo que usa el cálculo: si no, la cifra salta mientras carga.
  const summaryReady =
    loaded && budgets !== undefined && recurring !== undefined && goalText !== undefined;

  return (
    <>
      <TopBar>
        <MonthPicker
          month={month}
          onChange={(m) => {
            setMonth(m);
            setPages(1);
          }}
        />
      </TopBar>
      <main className="screen" id="main">
        {past ? (
          summaryReady && (
            <MonthCloseCard month={month} close={monthClose({ income, spent, budgeted, goal })} />
          )
        ) : (
          <section className="card summary available" aria-labelledby="can-spend">
            {!summaryReady ? null : s.leftToday !== null && s.available !== null ? (
              <>
                <p id="can-spend" className="summary-label">
                  {t('home.today')}
                </p>
                <p className="summary-total available-total amount">
                  {fmt.money(Math.max(0, s.leftToday))}
                </p>
                {s.leftToday < 0 && (
                  <p className="available-sub status-over">
                    {t('home.overToday', { amount: fmt.money(-s.leftToday) })}
                  </p>
                )}
                {s.available >= 0 ? (
                  <p className="available-sub">
                    {s.daysLeft === 1
                      ? t('home.untilEndLast', { amount: fmt.money(s.available) })
                      : t('home.untilEnd', { amount: fmt.money(s.available), days: s.daysLeft! })}
                  </p>
                ) : (
                  <p className="available-sub status-over">
                    {t('home.overMonth', { amount: fmt.money(-s.available) })}
                  </p>
                )}
                {s.pace !== null && (
                  <p
                    className={`pace ${Math.abs(s.pace) < 100 || s.pace > 0 ? 'status-ok' : 'status-over'}`}
                  >
                    {Math.abs(s.pace) < 100
                      ? t('home.paceOn')
                      : s.pace > 0
                        ? t('home.paceUnder', { amount: fmt.money(s.pace) })
                        : t('home.paceOver', { amount: fmt.money(-s.pace) })}
                  </p>
                )}
              </>
            ) : (
              <>
                <p id="can-spend" className="summary-label">
                  {t('home.canSpend')}
                </p>
                {s.available !== null ? (
                  <p
                    className={`summary-total available-total amount${s.available < 0 ? ' status-over' : ''}`}
                  >
                    {fmt.money(s.available)}
                  </p>
                ) : (
                  <p className="summary-remaining muted">
                    {goal && s.daysLeft !== null && income === 0
                      ? t('goal.needIncome')
                      : t('home.noBudget')}{' '}
                    ·{' '}
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => navigate(ROUTES.budget)}
                    >
                      {t('home.setBudget')}
                    </button>
                    {!goal && s.daysLeft !== null && (
                      <>
                        {' '}
                        ·{' '}
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => setGoalOpen(true)}
                        >
                          {t('goal.set')}
                        </button>
                      </>
                    )}
                  </p>
                )}
              </>
            )}
            {s.balance !== null && (
              <dl className="available-stats">
                <div className="stat-row">
                  <dt>{t('home.balance')}</dt>
                  <dd className={`amount ${s.balance >= 0 ? 'status-ok' : 'status-over'}`}>
                    {fmt.money(s.balance)}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        )}

        {list.length > 0 && (
          <section className="card" aria-labelledby="by-cat">
            <h2 id="by-cat" className="section-title">
              {t('home.byCategory')}
            </h2>
            <CategoryBars
              totals={totalsByCategory(list)}
              lookup={lookup}
              showPercent={false}
              limit={4}
              onSelect={(id) => navigate(ROUTES.category(id))}
            />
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
              {found > 0
                ? t('search.results', { n: found })
                : t('search.empty', { query: query.trim() })}
            </p>
          ) : (
            loaded && total === 0 && <p className="empty">{t('home.empty')}</p>
          )}
          <MovementList days={days} lookup={lookup} />
          {!searching && shown < total && (
            <button
              type="button"
              className="btn btn-secondary full more-btn"
              onClick={() => setPages(pages + 1)}
            >
              {t('home.more', { shown, total })}
            </button>
          )}
        </section>
      </main>
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />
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

/** Tarjeta de un mes ya cerrado: gastado, ingresado, ahorrado y si cumpliste. */
function MonthCloseCard({ month, close }: { month: MonthKey; close: MonthClose }) {
  return (
    <section className="card summary available" aria-labelledby="month-close">
      <p id="month-close" className="summary-label">
        {t('home.closeTitle', { month: fmt.month(month) })}
      </p>
      <dl className="available-stats">
        <div className="stat-row">
          <dt>{t('home.closeSpent')}</dt>
          <dd className="amount">{fmt.money(close.spent)}</dd>
        </div>
        {close.saved !== null && (
          <>
            <div className="stat-row">
              <dt>{t('home.closeIncome')}</dt>
              <dd className="amount">{fmt.money(close.income)}</dd>
            </div>
            <div className="stat-row">
              <dt>{t('home.closeSaved')}</dt>
              <dd className={`amount ${close.saved >= 0 ? 'status-ok' : 'status-over'}`}>
                {fmt.money(close.saved)} · {fmt.percent(close.rate ?? 0)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {close.budgetLeft !== null && (
        <p className={`available-sub ${close.budgetLeft >= 0 ? 'status-ok' : 'status-over'}`}>
          {close.budgetLeft >= 0
            ? t('home.closeBudgetOk', { amount: fmt.money(close.budgetLeft) })
            : t('home.closeBudgetOver', { amount: fmt.money(-close.budgetLeft) })}
        </p>
      )}
      {close.goalDiff !== null && (
        <p className={`available-sub ${close.goalDiff >= 0 ? 'status-ok' : 'status-over'}`}>
          {close.goalDiff >= 0
            ? t('home.closeGoalOk')
            : t('home.closeGoalShort', { amount: fmt.money(-close.goalDiff) })}
        </p>
      )}
    </section>
  );
}
