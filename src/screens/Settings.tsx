import {
  ChevronRight,
  Code,
  Download,
  ExternalLink,
  Smartphone,
  Languages,
  LogOut,
  ShieldCheck,
  Tags,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { APP_VERSION, REPO_URL, settings, t } from '../app/config';
import { useCategories, useMeta, useSyncState } from '../app/data';
import { href, navigate, ROUTES } from '../app/router';
import { useDb, useSession } from '../app/session';
import { useToast } from '../app/toast';
import { InstallSteps } from '../components/InstallApp';
import { Sheet } from '../components/Sheet';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { TopBar } from '../components/TopBar';
import { localizedCategory } from '../data/defaults';
import { allLiveExpenses } from '../data/repo';
import { expensesToCsv, incomesToCsv, investmentOpsToCsv } from '../lib/csv';
import { todayISO } from '../lib/dates';
import { feedbackEnabled, setFeedbackEnabled, successFeedback } from '../lib/feedback';
import { installTitle, promptInstall, useInstall } from '../lib/install';

export function Settings() {
  const db = useDb();
  const session = useSession();
  const sync = useSyncState(session.engine);
  const toast = useToast();
  const categories = useCategories() ?? [];
  const spreadsheetId = useMeta<string>('spreadsheetId');
  const email = useMeta<string>('accountEmail');
  const [feedback, setFeedback] = useState(feedbackEnabled);
  const install = useInstall();
  const [installOpen, setInstallOpen] = useState(false);

  const exportCsv = async () => {
    const all = (await db.categories.toArray()).map((c) => localizedCategory(c));
    const csv = expensesToCsv(
      await allLiveExpenses(db),
      all,
      {
        date: t('csv.date'),
        amount: t('csv.amount'),
        category: t('csv.category'),
        note: t('csv.note'),
        recurring: t('csv.recurring'),
        yes: t('csv.yes'),
      },
      settings.locale,
    );
    download(csv, t('csv.filename'));
  };

  const exportIncomes = async () => {
    const all = await db.incomes.toArray();
    download(
      incomesToCsv(
        all,
        {
          date: t('csv.date'),
          amount: t('csv.amount'),
          note: t('csv.note'),
          recurring: t('csv.recurring'),
          yes: t('csv.yes'),
        },
        settings.locale,
      ),
      t('csv.incomesFilename'),
    );
  };

  const exportInvestments = async () => {
    const [ops, holdings] = await Promise.all([db.investmentOps.toArray(), db.holdings.toArray()]);
    download(
      investmentOpsToCsv(
        ops,
        holdings,
        {
          date: t('csv.date'),
          product: t('csv.product'),
          isin: t('csv.isin'),
          type: t('csv.type'),
          buy: t('csv.buy'),
          sell: t('csv.sell'),
          amount: t('csv.amount'),
          units: t('csv.units'),
          note: t('csv.note'),
        },
        settings.locale,
      ),
      t('csv.investmentsFilename'),
    );
  };

  const download = (csv: string, name: string) => {
    // BOM para que Excel detecte UTF-8 (tildes y ñ).
    const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t('settings.exported'));
  };

  const wipe = async () => {
    const warning = sync.pending > 0 ? t('settings.pendingWarning', { n: sync.pending }) : '';
    if (!window.confirm(warning + t('settings.wipeConfirm'))) return;
    await session.wipeLocalData();
    navigate(ROUTES.home, { replace: true });
    toast(t('settings.wiped'));
  };

  return (
    <>
      <TopBar title={t('settings.title')} showBack />
      <main className="screen" id="main">
        <section aria-labelledby="prefs">
          <h2 id="prefs" className="section-title">
            {t('settings.preferences')}
          </h2>
          <div className="card settings-list">
            <a
              className="settings-link"
              href={href(ROUTES.categories)}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.categories);
              }}
            >
              <Tags aria-hidden />
              <span className="grow">{t('settings.categories')}</span>
              <span className="muted">{categories.length}</span>
              <ChevronRight size={18} aria-hidden />
            </a>
            <div className="settings-link settings-language">
              <Languages aria-hidden />
              <span className="grow" id="language-label">
                {t('settings.language')}
              </span>
              <LanguageSwitch labelledBy="language-label" />
            </div>
            {session.mode === 'demo' && (
              <p className="settings-note muted">{t('settings.languageDemoNote')}</p>
            )}
            <label className="settings-link settings-toggle">
              <span className="grow">{t('settings.feedback')}</span>
              <input
                type="checkbox"
                role="switch"
                checked={feedback}
                onChange={(e) => {
                  setFeedbackEnabled(e.target.checked);
                  setFeedback(e.target.checked);
                  if (e.target.checked) successFeedback();
                }}
              />
            </label>
            {install.kind && (
              <button
                type="button"
                className="settings-link"
                onClick={() =>
                  install.kind === 'prompt' ? void promptInstall() : setInstallOpen(true)
                }
              >
                <Smartphone aria-hidden /> {t('install.settings')}
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="data">
          <h2 id="data" className="section-title">
            {t('settings.data')}
          </h2>
          <div className="card settings-list">
            {session.mode === 'account' && spreadsheetId ? (
              <a
                className="settings-link"
                href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink aria-hidden /> {t('settings.openSheet')}
              </a>
            ) : (
              <p className="settings-link muted">
                <ExternalLink aria-hidden /> {t('settings.openSheetUnavailable')}
              </p>
            )}
            <button type="button" className="settings-link" onClick={() => void exportCsv()}>
              <Download aria-hidden /> {t('settings.export')}
            </button>
            <button type="button" className="settings-link" onClick={() => void exportIncomes()}>
              <Download aria-hidden /> {t('settings.exportIncomes')}
            </button>
            <button
              type="button"
              className="settings-link"
              onClick={() => void exportInvestments()}
            >
              <Download aria-hidden /> {t('settings.exportInvestments')}
            </button>
          </div>
        </section>

        <section aria-labelledby="session">
          <h2 id="session" className="section-title">
            {t('settings.session')}
          </h2>
          <div className="card settings-list">
            {email && <p className="settings-link muted">{t('sync.account', { email })}</p>}
            <button
              type="button"
              className="settings-link"
              onClick={() => {
                session.signOut();
                navigate(ROUTES.home, { replace: true });
              }}
            >
              <LogOut aria-hidden />{' '}
              {session.mode === 'demo' ? t('settings.exitDemo') : t('settings.signOut')}
            </button>
            {session.mode === 'account' && (
              <button type="button" className="settings-link danger" onClick={() => void wipe()}>
                <Trash2 aria-hidden /> {t('settings.wipe')}
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="about">
          <h2 id="about" className="section-title">
            {t('settings.about')}
          </h2>
          <div className="card settings-list">
            <a
              className="settings-link"
              href={href(ROUTES.privacy)}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.privacy);
              }}
            >
              <ShieldCheck aria-hidden /> {t('settings.privacy')}
            </a>
            <a className="settings-link" href={REPO_URL} target="_blank" rel="noreferrer">
              <Code aria-hidden /> {t('settings.source')}
            </a>
            <p className="settings-link muted">{t('settings.version', { version: APP_VERSION })}</p>
          </div>
        </section>
      </main>
      <Sheet
        title={installTitle(install.kind)}
        open={installOpen}
        onClose={() => setInstallOpen(false)}
      >
        <div className="install-card">
          <p className="hint">{t('install.whyIos')}</p>
          <InstallSteps />
        </div>
      </Sheet>
    </>
  );
}
