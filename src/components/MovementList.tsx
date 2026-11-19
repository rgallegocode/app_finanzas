import { fmt, t } from '../app/config';
import { navigate, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { deleteExpense, deleteIncome, restoreExpense, restoreIncome } from '../data/repo';
import type { MovementDay } from '../domain/stats';
import type { Category } from '../domain/types';
import { addDays, todayISO } from '../lib/dates';
import { ExpenseItem, IncomeItem } from './ExpenseItem';

/**
 * Lista de movimientos agrupados por día, con el total gastado (e ingresado) de cada día. Con
 * `byMonth`, cada grupo es un mes (`date` = MonthKey) y cada fila lleva su día.
 */
export function MovementList({
  days,
  lookup,
  byMonth = false,
}: {
  days: MovementDay[];
  lookup: (id: string) => Category;
  byMonth?: boolean;
}) {
  const db = useDb();
  const toast = useToast();
  const today = todayISO();
  const yesterday = addDays(today, -1);

  const dayLabel = (date: string) =>
    byMonth
      ? fmt.month(date)
      : date === today
        ? t('common.today')
        : date === yesterday
          ? t('common.yesterday')
          : fmt.dayHeading(date);
  const rowDate = (date: string) => (byMonth ? fmt.dayHeading(date) : undefined);

  return (
    <>
      {days.map((d) => (
        <div key={d.date} className="day-group">
          <h3 className="day-heading">
            <span>{dayLabel(d.date)}</span>
            <span>
              {d.earned > 0 && (
                <span
                  className="amount earned"
                  aria-label={t(byMonth ? 'home.monthEarned' : 'home.dayEarned', {
                    amount: fmt.money(d.earned),
                  })}
                >
                  +{fmt.money(d.earned)}
                </span>
              )}
              {d.spent > 0 && (
                <span
                  className="amount"
                  aria-label={t(byMonth ? 'home.monthTotal' : 'home.dayTotal', {
                    amount: fmt.money(d.spent),
                  })}
                >
                  {fmt.money(d.spent)}
                </span>
              )}
            </span>
          </h3>
          <ul className="expense-list">
            {d.items.map((m) =>
              m.kind === 'expense' ? (
                <ExpenseItem
                  key={m.item.id}
                  expense={m.item}
                  category={lookup(m.item.categoryId)}
                  dateLabel={rowDate(m.item.date)}
                  onOpen={() => navigate(ROUTES.edit(m.item.id))}
                  onDelete={() => {
                    const e = m.item;
                    void deleteExpense(db, e);
                    toast(t('home.deleted'), {
                      label: t('common.undo'),
                      run: () => void restoreExpense(db, e),
                    });
                  }}
                />
              ) : (
                <IncomeItem
                  key={m.item.id}
                  income={m.item}
                  category={m.item.categoryId ? lookup(m.item.categoryId) : null}
                  dateLabel={rowDate(m.item.date)}
                  onOpen={() => navigate(ROUTES.editIncome(m.item.id))}
                  onDelete={() => {
                    const i = m.item;
                    void deleteIncome(db, i);
                    toast(t('income.deleted'), {
                      label: t('common.undo'),
                      run: () => void restoreIncome(db, i),
                    });
                  }}
                />
              ),
            )}
          </ul>
        </div>
      ))}
    </>
  );
}
