import { Code, HardDrive, LogIn, PlayCircle, Repeat, ShieldCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import { REPO_URL, t } from '../app/config';
import { href, navigate, ROUTES } from '../app/router';
import { useSession } from '../app/session';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { isGoogleConfigured, preloadGis } from '../sync/auth';

export function Welcome() {
  const { signIn, startDemo } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const configured = isGoogleConfigured();

  return (
    <main className="screen welcome" id="main">
      <div className="welcome-lang">
        <LanguageSwitch />
      </div>
      <div className="welcome-hero">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width={88} height={88} />
        <h1>{t('welcome.title')}</h1>
      </div>
      <ul className="welcome-points">
        <li>
          <Zap aria-hidden />
          <span>{t('welcome.p1')}</span>
        </li>
        <li>
          <Repeat aria-hidden />
          <span>{t('welcome.p2')}</span>
        </li>
        <li>
          <HardDrive aria-hidden />
          <span>{t('welcome.p3')}</span>
        </li>
      </ul>

      <div className="welcome-actions">
        <button
          type="button"
          className="btn btn-primary full"
          disabled={busy}
          // Se carga al acercarse al botón (no al abrir la app) para que el popup salga del mismo clic.
          onPointerEnter={preloadGis}
          onPointerDown={preloadGis}
          onFocus={preloadGis}
          onClick={() => {
            if (!configured) return setError(t('sync.notConfigured'));
            setBusy(true);
            setError(null);
            signIn()
              .then(() => navigate(ROUTES.home, { replace: true }))
              .catch(() => setError(t('sync.signInFailed')))
              .finally(() => setBusy(false));
          }}
        >
          <LogIn size={20} aria-hidden /> {t('welcome.signIn')}
        </button>
        <button
          type="button"
          className="btn btn-secondary full"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void startDemo()
              .then(() => navigate(ROUTES.home, { replace: true }))
              .finally(() => setBusy(false));
          }}
        >
          <PlayCircle size={20} aria-hidden /> {t('welcome.demo')}
        </button>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <nav className="welcome-links" aria-label={t('settings.about')}>
        <a
          href={href(ROUTES.privacy)}
          onClick={(e) => {
            e.preventDefault();
            navigate(ROUTES.privacy);
          }}
        >
          <ShieldCheck size={18} aria-hidden /> {t('welcome.privacy')}
        </a>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          <Code size={18} aria-hidden /> {t('welcome.source')}
        </a>
      </nav>
    </main>
  );
}
