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
  // Los 12 meses del año, invisibles y apilados con el visible: la etiqueta mide lo que el mes más
  // largo (en el idioma y la fuente actuales) y las flechas no se mueven al cambiar de mes.
  const year = month.slice(0, 4);
  const sizers = Array.from(
    { length: 12 },
    (_, i) => `${year}-${String(i + 1).padStart(2, '0')}` as MonthKey,
  );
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
        {sizers.map((m) => (
          <span key={m} className="month-sizer" aria-hidden>
            {fmt.month(m)}
          </span>
        ))}
        <span className="month-text">{fmt.month(month)}</span>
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
