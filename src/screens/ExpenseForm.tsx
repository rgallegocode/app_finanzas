import { Check, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { currencySymbol, fmt, settings, t } from '../app/config';
import { useCategories, useExpense, useRecentExpenses, useRecurring } from '../app/data';
import { back, navigate, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CategoryIcon } from '../components/CategoryIcon';
import { TopBar } from '../components/TopBar';
import {
  addExpense,
  budgetAlertFor,
  deleteExpense,
  restoreExpense,
  updateExpense,
} from '../data/repo';
import type { BudgetAlert } from '../domain/alerts';
import { categoriesByUsage } from '../domain/stats';
import { todayISO } from '../lib/dates';
import { centsToInput, parseAmount } from '../lib/money';
import { decimalSeparator } from '../lib/format';

function alertText(category: string, a: BudgetAlert): string {
  if (a.status === 'over') return t('alert.over', { category, amount: fmt.money(a.overBy) });
  return a.daysLeft !== null
    ? t('alert.warning', { category, percent: fmt.percent(a.ratio), days: a.daysLeft })
    : t('alert.warningNoDays', { category, percent: fmt.percent(a.ratio) });
}

/** Alta y edición de gastos. El flujo rápido es: importe → categoría → Guardar. */
export function ExpenseForm({ id }: { id: string | null }) {
  const db = useDb();
  const toast = useToast();
  const existing = useExpense(id);
  const categories = useCategories();
  const recent = useRecentExpenses();
  const recurring = useRecurring();
  const today = todayISO();

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // Al editar, rellenar el formulario una sola vez (en cuanto llega el gasto de IndexedDB).
  if (existing && loadedId !== existing.id) {
    setLoadedId(existing.id);
    setAmount(centsToInput(existing.amount, settings.locale));
    setCategoryId(existing.categoryId);
    setDate(existing.date);
    setNote(existing.note);
  }

  // El orden de las categorías se fija al abrir para que no salten mientras eliges.
  const [order, setOrder] = useState<string[] | null>(null);
  if (order === null && categories && recent) {
    setOrder(categoriesByUsage(categories, recent, today).map((c) => c.id));
  }
  const chips = (categories ?? [])
    .slice()
    .sort((a, b) => (order ?? []).indexOf(a.id) - (order ?? []).indexOf(b.id));

  if (id && existing === null) {
    return (
      <>
        <TopBar title={t('add.editTitle')} showBack />
        <main className="screen">
          <p className="empty">404</p>
        </main>
      </>
    );
  }

  const parsed = parseAmount(amount);
  const generatedBy = existing?.recurringId
    ? recurring?.find((r) => r.id === existing.recurringId)
    : undefined;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!parsed || parsed <= 0) {
      setError(t('add.invalidAmount'));
      amountRef.current?.focus();
      return;
    }
    if (!categoryId) {
      setError(t('add.pickCategory'));
      return;
    }
    const data = { amount: parsed, categoryId, date: date || today, note: note.trim() };
    if (existing) await updateExpense(db, { ...existing, ...data });
    else await addExpense(db, data);
    const alert = await budgetAlertFor(db, data.categoryId, data.date, today);
    const saved = existing ? t('home.updated') : t('home.saved');
    const name = categories?.find((c) => c.id === data.categoryId)?.name ?? '';
    toast(alert ? `${saved}. ${alertText(name, alert)}` : saved);
    if (existing) back(ROUTES.home);
    else navigate(ROUTES.home, { replace: true });
  };

  return (
    <>
      <TopBar title={id ? t('add.editTitle') : t('add.title')} showBack />
      <main className="screen add-screen">
        <form onSubmit={submit} noValidate>
          <label className="amount-field">
            <span className="sr-only">{t('add.amount')}</span>
            <input
              ref={amountRef}
              className="amount-input"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              autoFocus={!id}
              placeholder={`0${decimalSeparator(settings.locale)}00`}
              value={amount}
              aria-invalid={error === t('add.invalidAmount')}
              onChange={(e) => {
                setAmount(e.target.value);
                setError(null);
              }}
            />
            <span className="amount-currency" aria-hidden>
              {currencySymbol}
            </span>
          </label>

          <fieldset className="chips">
            <legend className="sr-only">{t('add.category')}</legend>
            {chips.map((c) => {
              const selected = c.id === categoryId;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`chip${selected ? ' selected' : ''}`}
                  style={selected ? { borderColor: c.color } : undefined}
                  aria-pressed={selected}
                  onClick={() => {
                    setCategoryId(c.id);
                    setError(null);
                  }}
                >
                  <CategoryIcon category={c} size={36} />
                  <span>{c.name}</span>
                  {selected && <Check className="chip-check" size={16} aria-hidden />}
                </button>
              );
            })}
          </fieldset>

          <div className="row-fields">
            <label className="field">
              <span>{t('add.date')}</span>
              <input
                type="date"
                value={date}
                max="2999-12-31"
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>
            <label className="field grow">
              <span>{t('add.note')}</span>
              <input
                type="text"
                value={note}
                maxLength={120}
                placeholder={t('add.notePlaceholder')}
                enterKeyHint="done"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>

          {generatedBy && (
            <p className="hint">{t('add.generatedBy', { name: generatedBy.name })}</p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions sticky-actions">
            {existing && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={async () => {
                  await deleteExpense(db, existing);
                  toast(t('home.deleted'), {
                    label: t('common.undo'),
                    run: () => void restoreExpense(db, existing),
                  });
                  back(ROUTES.home);
                }}
              >
                <Trash2 size={18} aria-hidden /> {t('common.delete')}
              </button>
            )}
            <button type="submit" className="btn btn-primary grow">
              {t('common.save')}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
