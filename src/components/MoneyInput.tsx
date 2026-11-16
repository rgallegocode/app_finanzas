import { useState } from 'react';
import { currencySymbol, settings } from '../app/config';
import type { Cents } from '../domain/types';
import { centsToInput, parseAmount } from '../lib/money';

/** Campo de importe que guarda al salir (blur) o con Intro. Vacío = sin valor. */
export function MoneyInput({
  value,
  onCommit,
  label,
  placeholder = '—',
  id,
}: {
  value: Cents | null;
  onCommit: (v: Cents | null) => void;
  label: string;
  placeholder?: string;
  id?: string;
}) {
  const [text, setText] = useState(value === null ? '' : centsToInput(value, settings.locale));
  // Si el valor cambia desde fuera (sincronización, copiar mes anterior), se refleja en el campo.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(value === null ? '' : centsToInput(value, settings.locale));
  }

  const commit = () => {
    const trimmed = text.trim();
    const next = trimmed === '' ? null : parseAmount(trimmed);
    if (trimmed !== '' && next === null) {
      setText(value === null ? '' : centsToInput(value, settings.locale));
      return;
    }
    if (next !== value) onCommit(next);
  };

  return (
    <span className="money-input">
      <input
        id={id}
        inputMode="decimal"
        enterKeyHint="done"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <span aria-hidden className="currency">
        {currencySymbol}
      </span>
    </span>
  );
}
