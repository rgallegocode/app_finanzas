import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { currencySymbol, fmt, settings, t } from '../app/config';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { deleteIncome, restoreIncome, saveIncome } from '../data/repo';
import type { Income } from '../domain/types';
import { todayISO } from '../lib/dates';
import { centsToInput, parseAmount } from '../lib/money';
import { Sheet } from './Sheet';

/** Lista de ingresos del mes (tocar para editar) y hoja para añadir o editar uno. */
export function IncomeList({
  incomes,
  editing,
  setEditing,
}: {
  incomes: Income[];
  editing: Income | 'new' | null;
  setEditing: (v: Income | 'new' | null) => void;
}) {
  const db = useDb();
  const toast = useToast();
  const sorted = [...incomes].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      {sorted.length > 0 && (
        <section aria-labelledby="incomes">
          <h2 id="incomes" className="section-title">
            {t('income.title')}
          </h2>
          <ul className="card settings-list">
            {sorted.map((i) => (
              <li key={i.id}>
                <button type="button" className="income-row" onClick={() => setEditing(i)}>
                  <span className="expense-text">
                    <span className="expense-title">{i.note || t('income.untitled')}</span>
                    <span className="expense-sub">{fmt.date(i.date)}</span>
                  </span>
                  <span className="amount status-ok">+{fmt.money(i.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet
        title={editing === 'new' ? t('income.new') : t('income.edit')}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <IncomeForm
            initial={editing === 'new' ? null : editing}
            onDone={() => {
              setEditing(null);
              toast(t('income.saved'));
            }}
            onDelete={async (i) => {
              await deleteIncome(db, i);
              setEditing(null);
              toast(t('income.deleted'), {
                label: t('common.undo'),
                run: () => void restoreIncome(db, i),
              });
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function IncomeForm({
  initial,
  onDone,
  onDelete,
}: {
  initial: Income | null;
  onDone: () => void;
  onDelete: (i: Income) => void;
}) {
  const db = useDb();
  const [amount, setAmount] = useState(
    initial ? centsToInput(initial.amount, settings.locale) : '',
  );
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = parseAmount(amount);
    if (!cents || cents <= 0) return setError(t('add.invalidAmount'));
    await saveIncome(db, {
      id: initial?.id,
      amount: cents,
      date: date || todayISO(),
      note: note.trim(),
    });
    onDone();
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>{t('add.amount')}</span>
        <span className="money-input wide">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            autoFocus={!initial}
          />
          <span aria-hidden>{currencySymbol}</span>
        </span>
      </label>
      <label className="field">
        <span>{t('add.note')}</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('income.notePlaceholder')}
          maxLength={80}
        />
      </label>
      <label className="field">
        <span>{t('add.date')}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
