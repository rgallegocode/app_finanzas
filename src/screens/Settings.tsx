import {
  ArrowDown,
  ArrowUp,
  Code,
  Download,
  ExternalLink,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { APP_VERSION, REPO_URL, settings, t } from '../app/config';
import { useCategories, useMeta, useSyncState } from '../app/data';
import { href, navigate, ROUTES } from '../app/router';
import { useDb, useSession } from '../app/session';
import { useToast } from '../app/toast';
import { CATEGORY_ICON_KEYS } from '../components/categoryIcons';
import { CategoryIcon, CategorySvg } from '../components/CategoryIcon';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { CATEGORY_COLORS } from '../data/defaults';
import { allLiveExpenses, deleteCategory, moveCategory, saveCategory } from '../data/repo';
import type { Category } from '../domain/types';
import { expensesToCsv, incomesToCsv, investmentOpsToCsv } from '../lib/csv';
import { todayISO } from '../lib/dates';
import { feedbackEnabled, setFeedbackEnabled, successFeedback } from '../lib/feedback';

export function Settings() {
  const db = useDb();
  const session = useSession();
  const sync = useSyncState(session.engine);
  const toast = useToast();
  const categories = useCategories() ?? [];
  const spreadsheetId = useMeta<string>('spreadsheetId');
  const email = useMeta<string>('accountEmail');
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [feedback, setFeedback] = useState(feedbackEnabled);

  const exportCsv = async () => {
    const all = await db.categories.toArray();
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
        { date: t('csv.date'), amount: t('csv.amount'), note: t('csv.note') },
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
        <section aria-labelledby="cats">
          <h2 id="cats" className="section-title">
            {t('settings.categories')}
          </h2>
          <ul className="card settings-list">
            {categories.map((c, i) => (
              <li key={c.id} className="settings-cat">
                <CategoryIcon category={c} size={36} />
                <span className="grow">{c.name}</span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('settings.moveUp', { name: c.name })}
                  disabled={i === 0}
                  onClick={() => void moveCategory(db, categories, c.id, -1)}
                >
                  <ArrowUp aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('settings.moveDown', { name: c.name })}
                  disabled={i === categories.length - 1}
                  onClick={() => void moveCategory(db, categories, c.id, 1)}
                >
                  <ArrowDown aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${t('common.edit')} ${c.name}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-secondary full"
            onClick={() => setEditing('new')}
          >
            <Plus size={18} aria-hidden /> {t('settings.addCategory')}
          </button>
        </section>

        <section aria-labelledby="prefs">
          <h2 id="prefs" className="section-title">
            {t('settings.preferences')}
          </h2>
          <div className="card settings-list">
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
        title={editing === 'new' ? t('settings.addCategory') : t('settings.editCategory')}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <CategoryForm
            initial={editing === 'new' ? null : editing}
            onDone={(msg) => {
              setEditing(null);
              toast(msg);
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function CategoryForm({
  initial,
  onDone,
}: {
  initial: Category | null;
  onDone: (msg: string) => void;
}) {
  const db = useDb();
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'shopping-bag');
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[10]!);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t('settings.categoryInvalid'));
    await saveCategory(db, { id: initial?.id, name: name.trim(), icon, color });
    onDone(t('settings.categorySaved'));
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="category-preview">
        <CategoryIcon category={{ icon, color }} size={56} />
        <label className="field grow">
          <span>{t('settings.categoryName')}</span>
          <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} required />
        </label>
      </div>
      <fieldset className="field">
        <legend>{t('settings.categoryColor')}</legend>
        <div className="swatches">
          {CATEGORY_COLORS.map((c, i) => (
            <label
              key={c}
              className={`swatch${c === color ? ' selected' : ''}`}
              style={{ background: c }}
            >
              <input
                type="radio"
                name="color"
                value={c}
                checked={c === color}
                onChange={() => setColor(c)}
                aria-label={t('settings.colorOption', { n: i + 1 })}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>{t('settings.categoryIcon')}</legend>
        <div className="icon-grid">
          {CATEGORY_ICON_KEYS.map((key) => {
            return (
              <label
                key={key}
                className={`icon-option${key === icon ? ' selected' : ''}`}
                style={key === icon ? { background: color } : undefined}
              >
                <input
                  type="radio"
                  name="icon"
                  value={key}
                  checked={key === icon}
                  onChange={() => setIcon(key)}
                  aria-label={t('settings.iconOption', { name: key })}
                />
                <CategorySvg name={key} size={22} />
              </label>
            );
          })}
        </div>
      </fieldset>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {initial && (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={async () => {
              if (!window.confirm(t('settings.deleteCategoryConfirm', { name: initial.name })))
                return;
              await deleteCategory(db, initial);
              onDone(t('settings.categoryDeleted'));
            }}
          >
            <Trash2 size={18} aria-hidden /> {t('common.delete')}
          </button>
        )}
        <button type="submit" className="btn btn-primary grow">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}
