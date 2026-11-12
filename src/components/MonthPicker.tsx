import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fmt, t } from '../app/config';
import type { MonthKey } from '../domain/types';
import { addMonths } from '../lib/dates';

export function MonthPicker({
  month,
  onChange,
}: {
  month: MonthKey;
  onChange: (m: MonthKey) => void;
}) {
  return (
    <div className="month-picker">
      <button
        type="button"
        className="icon-btn"
        aria-label={t('month.prev')}
        onClick={() => onChange(addMonths(month, -1))}
      >
        <ChevronLeft aria-hidden />
      </button>
      <h1 className="month-label" aria-live="polite">
        {fmt.month(month)}
      </h1>
      <button
        type="button"
        className="icon-btn"
        aria-label={t('month.next')}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
