import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { t } from '../app/config';
import { useCategories } from '../app/data';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { CATEGORY_ICON_KEYS } from '../components/categoryIcons';
import { CategoryIcon, CategorySvg } from '../components/CategoryIcon';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { catVar } from '../components/categoryColor';
import { CATEGORY_COLORS } from '../data/defaults';
import { deleteCategory, moveCategory, saveCategory } from '../data/repo';
import type { Category, CategoryKind } from '../domain/types';

/** Ajustes › Categorías: ordenar, editar, crear y borrar categorías de gastos y de ingresos. */
export function Categories() {
  const db = useDb();
  const toast = useToast();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const categories = useCategories(kind) ?? [];
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  return (
    <>
      <TopBar title={t('settings.categories')} showBack />
      <main className="screen" id="main">
        <div className="segmented" role="radiogroup" aria-label={t('settings.categoryKind')}>
          {(['expense', 'income'] as const).map((k) => (
            <label key={k} className={kind === k ? 'selected' : undefined}>
              <input
                type="radio"
                name="category-kind"
                checked={kind === k}
                onChange={() => setKind(k)}
              />
              {k === 'income' ? t('settings.categoriesIncome') : t('settings.categoriesExpense')}
            </label>
          ))}
        </div>
        <section>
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
      </main>

      <Sheet
        title={editing === 'new' ? t('settings.addCategory') : t('settings.editCategory')}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <CategoryForm
            initial={editing === 'new' ? null : editing}
            kind={kind}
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
  kind,
  onDone,
}: {
  initial: Category | null;
  kind: CategoryKind;
  onDone: (msg: string) => void;
}) {
  const db = useDb();
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'shopping-bag');
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0]!);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t('settings.categoryInvalid'));
    await saveCategory(db, {
      id: initial?.id,
      name: name.trim(),
      icon,
      color,
      kind: initial?.kind ?? kind,
    });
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
            <label key={c} className={`swatch${c === color ? ' selected' : ''}`} style={catVar(c)}>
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
                style={key === icon ? catVar(color) : undefined}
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
