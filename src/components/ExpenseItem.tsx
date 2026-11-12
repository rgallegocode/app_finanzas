import { Repeat, Trash2 } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { fmt, t } from '../app/config';
import type { Category, Expense } from '../domain/types';
import { CategoryIcon } from './CategoryIcon';

const DELETE_THRESHOLD = 96;

/** Fila de gasto: tocar para editar, deslizar a la izquierda (o tecla Supr) para borrar. */
export function ExpenseItem({
  expense,
  category,
  onOpen,
  onDelete,
}: {
  expense: Expense;
  category: Category;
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

  const label = expense.note || category.name;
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
        aria-label={`${label}, ${category.name}, ${fmt.money(expense.amount)}${expense.recurringId ? `, ${t('common.recurringBadge')}` : ''}`}
      >
        <CategoryIcon category={category} />
        <span className="expense-text">
          <span className="expense-title">{label}</span>
          {expense.note && <span className="expense-sub">{category.name}</span>}
        </span>
        {expense.recurringId && <Repeat className="recurring-badge" size={16} aria-hidden />}
        <span className="amount">{fmt.money(expense.amount)}</span>
      </button>
    </li>
  );
}
