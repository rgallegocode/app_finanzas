import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { fmt, t } from '../app/config';
import type { MonthKey } from '../domain/types';
import { addMonths, monthOf, todayISO } from '../lib/dates';
import { Sheet } from './Sheet';

const monthsOf = (year: number): MonthKey[] =>
  Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}` as MonthKey);

export function MonthPicker({
  month,
  onChange,
}: {
  month: MonthKey;
  onChange: (m: MonthKey) => void;
}) {
  const [open, setOpen] = useState(false);
  // Los 12 meses del año, invisibles y apilados con el visible: la etiqueta mide lo que el mes más
  // largo (en el idioma y la fuente actuales) y las flechas no se mueven al cambiar de mes.
  const sizers = monthsOf(Number(month.slice(0, 4)));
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
        {/* Tocar el mes abre la rejilla para saltar directamente a cualquier mes. */}
        <button
          type="button"
          className="month-button"
          aria-haspopup="dialog"
          title={t('month.chooseTitle')}
          onClick={() => setOpen(true)}
        >
          {sizers.map((m) => (
            <span key={m} className="month-sizer" aria-hidden>
              {fmt.month(m)}
            </span>
          ))}
          <span className="month-text">{fmt.month(month)}</span>
        </button>
      </h1>
      <button
        type="button"
        className="icon-btn"
        aria-label={t('month.next')}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight aria-hidden />
      </button>
      <Sheet title={t('month.chooseTitle')} open={open} onClose={() => setOpen(false)}>
        {open && (
          <MonthGrid
            month={month}
            onPick={(m) => {
              onChange(m);
              setOpen(false);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

/** Rejilla de los 12 meses de un año, con flechas para cambiar de año. */
function MonthGrid({ month, onPick }: { month: MonthKey; onPick: (m: MonthKey) => void }) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const current = monthOf(todayISO());
  return (
    <div className="month-grid-wrap">
      <div className="year-picker">
        <button
          type="button"
          className="icon-btn"
          aria-label={t('month.prevYear')}
          onClick={() => setYear(year - 1)}
        >
          <ChevronLeft aria-hidden />
        </button>
        <span className="year-label" aria-live="polite">
          {year}
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label={t('month.nextYear')}
          onClick={() => setYear(year + 1)}
        >
          <ChevronRight aria-hidden />
        </button>
      </div>
      <div className="month-grid">
        {monthsOf(year).map((m) => (
          <button
            key={m}
            type="button"
            className={`month-cell${m === month ? ' selected' : ''}${m === current ? ' current' : ''}`}
            aria-pressed={m === month}
            aria-label={fmt.month(m)}
            onClick={() => onPick(m)}
          >
            {fmt.monthShort(m)}
          </button>
        ))}
      </div>
      {month !== current && (
        <button type="button" className="btn btn-secondary full" onClick={() => onPick(current)}>
          {t('month.thisMonth')}
        </button>
      )}
    </div>
  );
}
