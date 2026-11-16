import { useState } from 'react';
import { language, t } from '../app/config';
import { useSession } from '../app/session';
import { LANGUAGES } from '../i18n/language';

/**
 * Selector de idioma (Español / English). Cada idioma se escribe en su propio idioma para que se
 * reconozca aunque no entiendas el actual. Cambiarlo recarga la app.
 */
export function LanguageSwitch({ labelledBy }: { labelledBy?: string }) {
  const { changeLanguage } = useSession();
  const [busy, setBusy] = useState(false);

  return (
    <div
      className="segmented lang-switch"
      role="radiogroup"
      {...(labelledBy
        ? { 'aria-labelledby': labelledBy }
        : { 'aria-label': t('settings.language') })}
    >
      {LANGUAGES.map((l) => (
        <label key={l.code} lang={l.code} className={l.code === language ? 'selected' : undefined}>
          <input
            type="radio"
            name="language"
            value={l.code}
            checked={l.code === language}
            disabled={busy}
            onChange={() => {
              setBusy(true);
              void changeLanguage(l.code).catch(() => setBusy(false));
            }}
          />
          {l.label}
        </label>
      ))}
    </div>
  );
}
