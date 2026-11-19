import { HandCoins, Repeat, Trash2 } from 'lucide-react';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { fmt, t } from '../app/config';
import type { Category, Expense, Income } from '../domain/types';
import { CategoryIcon } from './CategoryIcon';

const DELETE_THRESHOLD = 96;

/** Fila de gasto: tocar para editar, deslizar a la izquierda (o tecla Supr) para borrar. */
export function ExpenseItem({
  expense,
  category,
  dateLabel,
  onOpen,
  onDelete,
}: {
  expense: Expense;
  category: Category;
  /** Día del movimiento, cuando la lista no va agrupada por día (resultados de búsqueda). */
  dateLabel?: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const label = expense.note || category.name;
  return (
    <MovementRow
      icon={<CategoryIcon category={category} />}
      title={label}
      sub={joinSub(dateLabel, expense.note ? category.name : undefined)}
      badge={
        expense.recurringId ? <Repeat className="recurring-badge" size={16} aria-hidden /> : null
      }
      amount={fmt.money(expense.amount)}
      ariaLabel={`${label}, ${category.name}, ${fmt.money(expense.amount)}${expense.recurringId ? `, ${t('common.recurringBadge')}` : ''}`}
      onOpen={onOpen}
      onDelete={onDelete}
    />
  );
}

/**
 * Fila de ingreso: igual que la de gasto, con el importe en verde y en positivo. Sin categoría
 * (los ingresos de antes de que existieran) lleva el icono genérico de ingreso.
 */
export function IncomeItem({
  income,
  category,
  dateLabel,
  onOpen,
  onDelete,
}: {
  income: Income;
  category: Category | null;
  dateLabel?: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const label = income.note || category?.name || t('income.untitled');
  const amount = `+${fmt.money(income.amount)}`;
  return (
    <MovementRow
      icon={
        category ? (
          <CategoryIcon category={category} />
        ) : (
          <span className="cat-icon income-icon" aria-hidden>
            <HandCoins size={22} />
          </span>
        )
      }
      title={label}
      sub={joinSub(dateLabel, income.note && category ? category.name : undefined)}
      badge={
        income.recurringId ? <Repeat className="recurring-badge" size={16} aria-hidden /> : null
      }
      amount={amount}
      positive
      ariaLabel={`${t('income.untitled')}: ${label}, ${amount}${income.recurringId ? `, ${t('common.recurringIncomeBadge')}` : ''}`}
      onOpen={onOpen}
      onDelete={onDelete}
    />
  );
}

function joinSub(...parts: (string | undefined)[]): string | undefined {
  return parts.filter(Boolean).join(' · ') || undefined;
}

function MovementRow({
  icon,
  title,
  sub,
  badge,
  amount,
  positive = false,
  ariaLabel,
  onOpen,
  onDelete,
}: {
  icon: ReactNode;
  title: string;
  sub?: string;
  badge?: ReactNode;
  amount: string;
  positive?: boolean;
  ariaLabel: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const moved = useRef(false);

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, swiping: false };
    moved.current = false;
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    if (!s) return;
    const x = e.clientX - s.x;
    const y = e.clientY - s.y;
    if (!s.swiping) {
      if (Math.abs(x) > 10 && Math.abs(x) > Math.abs(y) * 1.5) {
        s.swiping = true;
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      } else if (Math.abs(y) > 10) {
        start.current = null; // es un scroll vertical
        return;
      } else return;
    }
    moved.current = true;
    setDx(Math.min(0, x));
  };
  const onPointerUp = () => {
    const swiped = dx < -DELETE_THRESHOLD;
    start.current = null;
    setDragging(false);
    if (swiped) {
      setDx(-window.innerWidth);
      window.setTimeout(onDelete, 160);
    } else setDx(0);
  };

  return (
    <li className="expense-item">
      <div
        className="expense-delete-bg"
        aria-hidden
        style={{ opacity: Math.min(1, -dx / DELETE_THRESHOLD) }}
      >
        <Trash2 />
      </div>
      <button
        type="button"
        className="expense-row"
        style={{
          transform: dx ? `translateX(${dx}px)` : undefined,
          transition: dragging ? 'none' : undefined,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          start.current = null;
          setDragging(false);
          setDx(0);
        }}
        onClick={() => {
          if (!moved.current) onOpen();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            onDelete();
          }
        }}
        aria-label={ariaLabel}
      >
        {icon}
        <span className="expense-text">
          <span className="expense-title">{title}</span>
          {sub && <span className="expense-sub">{sub}</span>}
        </span>
        {badge}
        <span className={`amount${positive ? ' positive' : ''}`}>{amount}</span>
      </button>
    </li>
  );
}
