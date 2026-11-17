import { categoryColor } from '../components/categoryColor';
import { Check, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { currencySymbol, fmt, settings, t } from '../app/config';
import { useCategories, useExpense, useIncome, useRecentExpenses, useRecurring } from '../app/data';
import { back, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CategoryIcon } from '../components/CategoryIcon';
import { TopBar } from '../components/TopBar';
import {
  addExpense,
  budgetAlertFor,
  deleteExpense,
  deleteIncome,
  restoreExpense,
  restoreIncome,
  saveIncome,
  updateExpense,
} from '../data/repo';
import type { BudgetAlert } from '../domain/alerts';
import { categoriesByUsage } from '../domain/stats';
import { todayISO } from '../lib/dates';
import { centsToInput, parseAmount } from '../lib/money';
import { decimalSeparator } from '../lib/format';
import { successFeedback } from '../lib/feedback';

export type EntryKind = 'expense' | 'income';

function alertText(category: string, a: BudgetAlert): string {
  if (a.status === 'over') return t('alert.over', { category, amount: fmt.money(a.overBy) });
  return a.daysLeft !== null
    ? t('alert.warning', { category, percent: fmt.percent(a.ratio), days: a.daysLeft })
    : t('alert.warningNoDays', { category, percent: fmt.percent(a.ratio) });
}

/**
 * Alta y edición de gastos e ingresos. El flujo rápido es: importe → categoría → Guardar.
 * Un alta nueva empieza siempre como gasto; el selector de arriba la cambia a ingreso.
 */
export function ExpenseForm({ id, kind: initialKind }: { id: string | null; kind: EntryKind }) {
  const db = useDb();
  const toast = useToast();
  const [kind, setKind] = useState<EntryKind>(initialKind);
  const isIncome = kind === 'income';
  const existingExpense = useExpense(isIncome ? null : id);
  const existingIncome = useIncome(isIncome ? id : null);
  const existing = isIncome ? existingIncome : existingExpense;
  const categories = useCategories();
  const incomeCategories = useCategories('income');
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
    setCategoryId((existingExpense ?? existingIncome)?.categoryId || null);
    setDate(existing.date);
    setNote(existing.note);
  }

  // El orden de las categorías se fija al abrir para que no salten mientras eliges.
  const [order, setOrder] = useState<string[] | null>(null);
  if (order === null && categories && recent) {
    setOrder(categoriesByUsage(categories, recent, today).map((c) => c.id));
  }
  // Los ingresos son pocos y la categoría es opcional: van en su orden, sin reordenar por uso.
  const chips = isIncome
    ? (incomeCategories ?? [])
    : (categories ?? [])
        .slice()
        .sort((a, b) => (order ?? []).indexOf(a.id) - (order ?? []).indexOf(b.id));

  const title = isIncome
    ? id
      ? t('income.edit')
      : t('income.new')
    : id
      ? t('add.editTitle')
      : t('add.title');

  if (id && existing === null) {
    return (
      <>
        <TopBar title={title} showBack />
        <main className="screen">
          <p className="empty">404</p>
        </main>
      </>
    );
  }

  const parsed = parseAmount(amount);
  const generatedById = (isIncome ? existingIncome : existingExpense)?.recurringId;
  const generatedBy = generatedById ? recurring?.find((r) => r.id === generatedById) : undefined;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!parsed || parsed <= 0) {
      setError(t('add.invalidAmount'));
      amountRef.current?.focus();
      return;
    }
    if (!isIncome && !categoryId) {
      setError(t('add.pickCategory'));
      return;
    }
    // Antes de cualquier await: iOS solo deja sonar y vibrar dentro del propio toque.
    if (!existing) successFeedback();
    const base = { amount: parsed, date: date || today, note: note.trim() };
    if (isIncome) {
      await saveIncome(db, { ...base, categoryId: categoryId ?? '', id: existingIncome?.id });
      toast(t('income.saved'));
    } else {
      const data = { ...base, categoryId: categoryId! };
      if (existingExpense) await updateExpense(db, { ...existingExpense, ...data });
      else await addExpense(db, data);
      const alert = await budgetAlertFor(db, data.categoryId, data.date, today);
      const saved = existingExpense ? t('home.updated') : t('home.saved');
      const name = categories?.find((c) => c.id === data.categoryId)?.name ?? '';
      toast(alert ? `${saved}. ${alertText(name, alert)}` : saved);
    }
    // Volver atrás (y no abrir Inicio de nuevo) te deja donde estabas, con tu scroll.
    back(ROUTES.home);
  };

  const remove = async () => {
    if (existingIncome) {
      const income = existingIncome;
      await deleteIncome(db, income);
      toast(t('income.deleted'), {
        label: t('common.undo'),
        run: () => void restoreIncome(db, income),
      });
    } else if (existingExpense) {
      const expense = existingExpense;
      await deleteExpense(db, expense);
      toast(t('home.deleted'), {
        label: t('common.undo'),
        run: () => void restoreExpense(db, expense),
      });
    }
    back(ROUTES.home);
  };

  return (
    <>
      <TopBar title={title} showBack />
      <main className="screen add-screen">
        <form onSubmit={submit} noValidate>
          {!id && (
            <fieldset className="segmented kind-switch">
              <legend className="sr-only">{t('add.kind')}</legend>
              {(['expense', 'income'] as const).map((k) => (
                <label key={k} className={kind === k ? 'selected' : undefined}>
                  <input
                    type="radio"
                    name="entry-kind"
                    checked={kind === k}
                    onChange={() => {
                      setKind(k);
                      setCategoryId(null);
                      setError(null);
                    }}
                  />
                  {k === 'income' ? t('add.kindIncome') : t('add.kindExpense')}
                </label>
              ))}
            </fieldset>
          )}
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
              // El ✓ del teclado guarda directamente: importe → categoría → ✓, con una mano.
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                void submit();
              }}
            />
            <span className="amount-currency" aria-hidden>
              {currencySymbol}
            </span>
          </label>

          {chips.length > 0 && (
            <fieldset className="chips">
              <legend className="sr-only">{t('add.category')}</legend>
              {chips.map((c) => {
                const selected = c.id === categoryId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip${selected ? ' selected' : ''}`}
                    style={selected ? { borderColor: categoryColor(c.color) } : undefined}
                    aria-pressed={selected}
                    // Si estás escribiendo el importe, elegir categoría no cierra el teclado.
                    onMouseDown={(e) => {
                      if (document.activeElement === amountRef.current) e.preventDefault();
                    }}
                    onClick={() => {
                      // En los ingresos la categoría es opcional: tocarla otra vez la quita.
                      setCategoryId(isIncome && selected ? null : c.id);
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
          )}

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
                placeholder={isIncome ? t('income.notePlaceholder') : t('add.notePlaceholder')}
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
                onClick={() => void remove()}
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
