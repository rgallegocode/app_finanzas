import { ArrowLeft } from 'lucide-react';
import { fmt, privacyText, REPO_URL, t } from '../app/config';
import { back, ROUTES } from '../app/router';

export function Privacy() {
  return (
    <main className="screen prose" id="main">
      <button type="button" className="btn btn-ghost" onClick={() => back(ROUTES.home)}>
        <ArrowLeft size={18} aria-hidden /> {t('privacy.back')}
      </button>
      <h1>{t('privacy.title')}</h1>
      <p className="muted">{t('privacy.updated', { date: fmt.date(privacyText.updated) })}</p>
      <p>{privacyText.intro}</p>
      {privacyText.sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
      <p>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          {REPO_URL}
        </a>
      </p>
    </main>
  );
}
