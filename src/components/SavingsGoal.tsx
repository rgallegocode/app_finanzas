import { useState, type FormEvent } from 'react';
import { currencySymbol, fmt, t } from '../app/config';
import { useRecurring, useSetting } from '../app/data';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { setSetting } from '../data/repo';
import {
  goalToText,
  parseGoal,
  pendingRecurring,
  SAVINGS_GOAL_KEY,
  spendingAllowance,
  type SavingsGoal,
} from '../domain/goal';
import type { Cents } from '../domain/types';
import { todayISO } from '../lib/dates';
import { Sheet } from './Sheet';

const goalLabel = (g: SavingsGoal) =>
  g.kind === 'percent' ? fmt.percent(g.value) : fmt.money(g.value);

/** «Puedes gastar X € este mes» según el objetivo de ahorro. Solo para el mes en curso. */
export function SavingsGoalSummary({ income, spent }: { income: Cents; spent: Cents }) {
  const goalText = useSetting(SAVINGS_GOAL_KEY);
  const recurring = useRecurring() ?? [];
  const [editing, setEditing] = useState(false);
  if (goalText === undefined) return null;
  const goal = parseGoal(goalText);
  const today = todayISO();

  let body;
  if (!goal) {
    body = (
      <button type="button" className="link-btn" onClick={() => setEditing(true)}>
        {t('goal.set')}
      </button>
    );
  } else if (income <= 0) {
    body = <p className="hint">{t('goal.needIncome')}</p>;
  } else {
    const pending = pendingRecurring(recurring, today);
    const a = spendingAllowance({ income, spent, goal, pendingRecurring: pending, today });
    body = (
      <>
        <p className={`goal-available ${a.available >= 0 ? 'status-ok' : 'status-over'}`}>
          {a.available >= 0
            ? t('goal.canSpend', { amount: fmt.money(a.available) })
            : t('goal.over', { amount: fmt.money(-a.available) })}
        </p>
        {a.available > 0 && (
          <p className="goal-daily">
            {a.daysLeft === 1
              ? t('goal.perDayLast', { amount: fmt.money(a.perDay) })
              : t('goal.perDay', { amount: fmt.money(a.perDay), days: a.daysLeft })}
          </p>
        )}
        <p className="hint">
          {t('goal.detail', {
            save: fmt.money(a.saveTarget),
            goal: goalLabel(goal),
            pending: fmt.money(pending),
          })}{' '}
          ·{' '}
          <button type="button" className="link-btn" onClick={() => setEditing(true)}>
            {t('goal.edit')}
          </button>
        </p>
      </>
    );
  }

  return (
    <div className="goal-box">
      {body}
      <GoalSheet open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

/** Panel para fijar, cambiar o quitar el objetivo de ahorro. */
export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const goal = parseGoal(useSetting(SAVINGS_GOAL_KEY));
  return (
    <Sheet title={t('goal.title')} open={open} onClose={onClose}>
      <GoalForm key={String(open)} initial={goal} onDone={onClose} />
    </Sheet>
  );
}

function GoalForm({ initial, onDone }: { initial: SavingsGoal | null; onDone: () => void }) {
  const db = useDb();
  const toast = useToast();
  const [kind, setKind] = useState<SavingsGoal['kind']>(initial?.kind ?? 'percent');
  const [value, setValue] = useState(
    initial ? goalToText(initial).replace('%', '').replace('.', ',') : '20',
  );
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const goal = parseGoal(kind === 'percent' ? `${value}%` : value);
    if (!goal) return setError(t('goal.invalid'));
    await setSetting(db, SAVINGS_GOAL_KEY, goalToText(goal));
    toast(t('goal.saved'));
    onDone();
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <p className="hint">{t('goal.hint')}</p>
      <fieldset className="field">
        <legend>{t('goal.kind')}</legend>
        <div className="segmented">
          {(['percent', 'amount'] as const).map((k) => (
            <label key={k} className={kind === k ? 'selected' : undefined}>
              <input
                type="radio"
                name="goal-kind"
                checked={kind === k}
                onChange={() => setKind(k)}
              />
              {k === 'percent' ? t('goal.kindPercent') : t('goal.kindAmount')}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>{t('goal.value')}</span>
        <span className="money-input wide">
          <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
          <span aria-hidden className={kind === 'percent' ? undefined : 'currency'}>
            {kind === 'percent' ? '%' : currencySymbol}
          </span>
        </span>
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
            onClick={async () => {
              await setSetting(db, SAVINGS_GOAL_KEY, null);
              toast(t('goal.removed'));
              onDone();
            }}
          >
            {t('goal.remove')}
          </button>
        )}
        <button type="submit" className="btn btn-primary grow">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}
