import { Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { currencySymbol, fmt, settings, t } from '../app/config';
import { useCategories, useCategoryLookup, useRecurring } from '../app/data';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CategoryIcon } from '../components/CategoryIcon';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { deleteRecurring, saveRecurring, setRecurringActive } from '../data/repo';
import { annualCost, subscriptionAudit } from '../domain/audit';
import { pendingRecurring, pendingRecurringIncome } from '../domain/goal';
import {
  expenseRecurring,
  hasEnded,
  incomeRecurring,
  intervalOf,
  isIncomeRecurring,
  monthlyEquivalent,
  nextCharge,
  nextCharges,
  remainingInstallments,
  totalMonthlyCommitted,
  totalMonthlyIncome,
} from '../domain/schedule';
import type { CategoryKind, Frequency, Recurring as R } from '../domain/types';
import { todayISO } from '../lib/dates';
import { frequencyLabel, nextChargeText } from '../app/recurringText';
import { centsToInput, parseAmount } from '../lib/money';

const FREQS: Frequency[] = ['monthly', 'yearly', 'weekly'];

/** Clave de orden por próximo cobro: los terminados, al final. */
const nextKey = (r: R, today: string) => nextCharge(r, today)?.date ?? '9999-12-31';

export function Recurring() {
  const db = useDb();
  const toast = useToast();
  const items = useRecurring() ?? [];
  const lookup = useCategoryLookup();
  const [editing, setEditing] = useState<R | 'new' | null>(null);
  const today = todayISO();

  const [sortBy, setSortBy] = useState<'next' | 'annual'>('next');
  const audit = subscriptionAudit(items, today);
  const review = new Map(audit.items.map((i) => [i.recurring.id, i]));
  const sorted = [...items].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      (sortBy === 'annual'
        ? annualCost(b.amount, b.frequency) - annualCost(a.amount, a.frequency)
        : nextKey(a, today).localeCompare(nextKey(b, today))),
  );
  const leftThisMonth = pendingRecurring(items, today);
  const next = nextChargeText(nextCharges(expenseRecurring(items), today));
  const incomes = incomeRecurring(items);
  const incomeLeft = pendingRecurringIncome(items, today);
  const nextIncome = nextChargeText(nextCharges(incomes, today), true);

  return (
    <>
      <TopBar title={t('recurring.title')} />
      <main className="screen" id="main">
        <section className="card summary">
          <p className="summary-label">{t('recurring.committed')}</p>
          <p className="summary-total amount">{fmt.money(totalMonthlyCommitted(items, today))}</p>
          <p className="hint">{t('recurring.committedHint')}</p>
          {audit.annualTotal > 0 && (
            <p className="summary-remaining">
              {t('audit.annual', { amount: fmt.money(audit.annualTotal) })}
              {audit.subscriptionsAnnual > 0 &&
                ` · ${t('audit.subscriptions', { amount: fmt.money(audit.subscriptionsAnnual) })}`}
            </p>
          )}
        </section>

        {expenseRecurring(items).some((r) => r.active) && (
          <section className="card summary" aria-labelledby="recurring-left">
            <p id="recurring-left" className="summary-label">
              {t('recurring.leftThisMonth')}
            </p>
            {leftThisMonth > 0 ? (
              <p className="summary-subtotal amount">{fmt.money(leftThisMonth)}</p>
            ) : (
              <p className="today-left">{t('recurring.noneLeftThisMonth')}</p>
            )}
            <p className="hint">{next ?? t('recurring.noUpcoming')}</p>
          </section>
        )}

        {incomes.some((r) => r.active) && (
          <section className="card summary" aria-labelledby="recurring-income-left">
            <p id="recurring-income-left" className="summary-label">
              {t('recurring.incomeLeftThisMonth')}
            </p>
            {incomeLeft > 0 ? (
              <p className="summary-subtotal amount positive">+{fmt.money(incomeLeft)}</p>
            ) : (
              <p className="today-left">{t('recurring.noneIncomeLeftThisMonth')}</p>
            )}
            <p className="hint">{nextIncome ?? t('recurring.noUpcomingIncome')}</p>
            <p className="hint">
              {t('recurring.incomeMonthly', {
                amount: fmt.money(totalMonthlyIncome(items, today)),
              })}
            </p>
          </section>
        )}

        {items.length > 1 && (
          <div className="segmented" role="radiogroup" aria-label={t('audit.sortLabel')}>
            {(['next', 'annual'] as const).map((k) => (
              <label key={k} className={sortBy === k ? 'selected' : undefined}>
                <input
                  type="radio"
                  name="recurring-sort"
                  checked={sortBy === k}
                  onChange={() => setSortBy(k)}
                />
                {k === 'next' ? t('audit.sortNext') : t('audit.sortAnnual')}
              </label>
            ))}
          </div>
        )}

        {items.length === 0 && <p className="empty">{t('recurring.empty')}</p>}

        <ul className="recurring-list">
          {sorted.map((r) => {
            const c = lookup(r.categoryId);
            const ended = hasEnded(r, today) || (r.active && !nextCharge(r, today));
            const left = remainingInstallments(r, today);
            const nextDate = nextCharge(r, today)?.date;
            const income = isIncomeRecurring(r);
            return (
              <li
                key={r.id}
                className={`card recurring-item${r.active && !ended ? '' : ' paused'}`}
              >
                <button type="button" className="recurring-main" onClick={() => setEditing(r)}>
                  <CategoryIcon category={c} />
                  <span className="expense-text">
                    <span className="expense-title">{r.name}</span>
                    <span className="expense-sub">
                      {frequencyLabel(r)} ·{' '}
                      {ended
                        ? t('recurring.ended', { date: fmt.date(r.endDate || today) })
                        : r.active && nextDate
                          ? t(income ? 'recurring.nextIncomeDate' : 'recurring.next', {
                              date: fmt.date(nextDate),
                            })
                          : t('recurring.paused')}
                    </span>
                    {!ended && left !== null && (
                      <span className="expense-sub">
                        {left === 1
                          ? t(
                              income ? 'recurring.incomesLeftOne' : 'recurring.installmentsLeftOne',
                              {
                                date: fmt.date(r.endDate),
                              },
                            )
                          : t(income ? 'recurring.incomesLeft' : 'recurring.installmentsLeft', {
                              n: left,
                              date: fmt.date(r.endDate),
                            })}
                      </span>
                    )}
                    {review.get(r.id)?.review && (
                      <span className="expense-sub status-warning">
                        {t('audit.review', { months: review.get(r.id)!.monthsActive })}
                      </span>
                    )}
                  </span>
                  <span className="amount-col">
                    <span className={`amount${income ? ' positive' : ''}`}>
                      {income ? '+' : ''}
                      {fmt.money(r.amount)}
                    </span>
                    {(r.frequency !== 'monthly' || intervalOf(r) > 1) && (
                      <span className="expense-sub">
                        {t('recurring.perMonth', {
                          amount: fmt.money(
                            monthlyEquivalent(r.amount, r.frequency, intervalOf(r)),
                          ),
                        })}
                      </span>
                    )}
                    {(r.frequency !== 'yearly' || intervalOf(r) > 1) && (
                      <span className="expense-sub">
                        {t('audit.perYear', {
                          amount: fmt.money(annualCost(r.amount, r.frequency, intervalOf(r))),
                        })}
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${r.active ? t('recurring.pause') : t('recurring.resume')} ${r.name}`}
                  onClick={() => void setRecurringActive(db, r, !r.active)}
                >
                  {r.active ? <Pause aria-hidden /> : <Play aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      <button
        type="button"
        className="fab"
        aria-label={t('recurring.add')}
        onClick={() => setEditing('new')}
      >
        <Plus size={30} aria-hidden />
      </button>

      <Sheet
        title={editing === 'new' ? t('recurring.new') : t('recurring.edit')}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <RecurringForm
            initial={editing === 'new' ? null : editing}
            onDone={(msg) => {
              setEditing(null);
              toast(msg);
            }}
            onDelete={async (r) => {
              if (!window.confirm(t('recurring.deleteConfirm', { name: r.name }))) return;
              await deleteRecurring(db, r);
              setEditing(null);
              toast(t('recurring.deleted'));
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function RecurringForm({
  initial,
  onDone,
  onDelete,
}: {
  initial: R | null;
  onDone: (msg: string) => void;
  onDelete: (r: R) => void;
}) {
  const db = useDb();
  const expenseCategories = useCategories('expense') ?? [];
  const incomeCategories = useCategories('income') ?? [];
  const today = todayISO();
  const [kind, setKind] = useState<CategoryKind>(initial?.kind ?? 'expense');
  const isIncome = kind === 'income';
  const categories = isIncome ? incomeCategories : expenseCategories;
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(
    initial ? centsToInput(initial.amount, settings.locale) : '',
  );
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? 'suscripciones');
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? 'monthly');
  const [interval, setEvery] = useState(initial ? intervalOf(initial) : 1);
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [chargeDay, setChargeDay] = useState(initial?.chargeDay ?? Number(today.slice(8, 10)));
  const [startDate, setStartDate] = useState(initial?.startDate ?? today);
  const [active, setActive] = useState(initial?.active ?? true);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = parseAmount(amount);
    if (!name.trim()) return setError(t('recurring.invalidName'));
    if (!cents || cents <= 0) return setError(t('add.invalidAmount'));
    if (endDate && endDate < (startDate || today))
      return setError(t(isIncome ? 'recurring.invalidEndDateIncome' : 'recurring.invalidEndDate'));
    const day =
      frequency === 'weekly'
        ? Math.min(7, Math.max(1, chargeDay))
        : Math.min(31, Math.max(1, chargeDay));
    await saveRecurring(db, {
      id: initial?.id,
      kind,
      name: name.trim(),
      amount: cents,
      categoryId,
      frequency,
      chargeDay: day,
      interval: Math.min(99, Math.max(1, Math.round(interval) || 1)),
      startDate: startDate || today,
      endDate,
      active,
    });
    onDone(t('recurring.saved'));
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {/* El tipo solo se elige al crearlo: cambiarlo después rellenaría cobros ya pasados. */}
      {!initial && (
        <fieldset className="segmented kind-switch">
          <legend className="sr-only">{t('add.kind')}</legend>
          {(['expense', 'income'] as const).map((k) => (
            <label key={k} className={kind === k ? 'selected' : undefined}>
              <input
                type="radio"
                name="recurring-kind"
                checked={kind === k}
                onChange={() => {
                  setKind(k);
                  setCategoryId(
                    k === 'income'
                      ? ((
                          incomeCategories.find((c) => c.id === 'ingreso-nomina') ??
                          incomeCategories[0]
                        )?.id ?? '')
                      : 'suscripciones',
                  );
                }}
              />
              {k === 'income' ? t('add.kindIncome') : t('add.kindExpense')}
            </label>
          ))}
        </fieldset>
      )}
      <label className="field">
        <span>{t('recurring.name')}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t(
            isIncome ? 'recurring.incomeNamePlaceholder' : 'recurring.namePlaceholder',
          )}
          maxLength={60}
          required
        />
      </label>
      <label className="field">
        <span>{t('add.amount')}</span>
        <span className="money-input wide">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
          />
          <span aria-hidden className="currency">
            {currencySymbol}
          </span>
        </span>
      </label>
      <label className="field">
        <span>{t('add.category')}</span>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {isIncome && <option value="">{t('common.noCategory')}</option>}
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="field">
        <legend>{t('recurring.frequency')}</legend>
        <div className="segmented">
          {FREQS.map((f) => (
            <label key={f} className={frequency === f ? 'selected' : undefined}>
              <input
                type="radio"
                name="frequency"
                value={f}
                checked={frequency === f}
                onChange={() => {
                  setFrequency(f);
                  if (f === 'weekly' && chargeDay > 7) setChargeDay(1);
                }}
              />
              {t(`recurring.freq.${f}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="row-fields">
        {frequency === 'weekly' ? (
          <label className="field grow">
            <span>{t('recurring.chargeWeekday')}</span>
            <select value={chargeDay} onChange={(e) => setChargeDay(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {fmt.weekday(d)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="field">
            <span>{t(isIncome ? 'recurring.incomeDay' : 'recurring.chargeDay')}</span>
            {/* Lista cerrada del 1 al 31: con un campo numérico se podía dejar vacío o en 0. */}
            <select value={chargeDay} onChange={(e) => setChargeDay(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field grow">
          <span>{t('recurring.startDate')}</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
      </div>
      {frequency === 'yearly' && <p className="hint">{t('recurring.startDateHintYearly')}</p>}
      <div className="row-fields">
        <label className="field">
          <span>{t('recurring.interval')}</span>
          <span className="money-input">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={interval}
              onChange={(e) => setEvery(Number(e.target.value))}
            />
            <span className="currency">{t(`recurring.unit.${frequency}`)}</span>
          </span>
        </label>
        <label className="field grow">
          <span>{t(isIncome ? 'recurring.endDateIncome' : 'recurring.endDate')}</span>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>
      </div>
      {!isIncome && <p className="hint">{t('recurring.endDateHint')}</p>}
      <label className="check">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>{t('recurring.active')}</span>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {initial && (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(initial)}
          >
            <Trash2 size={18} aria-hidden /> {t('common.delete')}
          </button>
        )}
        <button type="submit" className="btn btn-primary grow">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}
