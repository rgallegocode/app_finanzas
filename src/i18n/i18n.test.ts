import { describe, expect, it } from 'vitest';
import { defaultCategories, DEFAULT_CATEGORIES } from '../data/defaults';
import { en } from './en';
import { es } from './es';
import { getMessages, getPrivacy, translate } from './index';
import { isLanguage, LANGUAGES, localeFor } from './language';

const vars = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('catálogos de idioma', () => {
  it('el inglés tiene exactamente las mismas claves que el español', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });

  it('cada traducción usa las mismas {variables} que el original', () => {
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      expect(vars(en[key]), key).toEqual(vars(es[key]));
    }
  });

  it('no hay textos vacíos', () => {
    for (const [key, text] of Object.entries(en)) expect(text.trim(), key).not.toBe('');
  });

  it('elige catálogo, locale y política de privacidad por idioma', () => {
    expect(translate(getMessages('en'), 'home.dayTotal', { amount: '€5.00' })).toBe(
      'Day total: €5.00',
    );
    expect(getMessages('es')['nav.home']).toBe('Inicio');
    expect(localeFor('en')).toBe('en-GB');
    expect(localeFor('es')).toBe('es-ES');
    expect(getPrivacy('en').sections).toHaveLength(getPrivacy('es').sections.length);
    expect(LANGUAGES.map((l) => l.code)).toEqual(['es', 'en']);
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
  });
});

describe('categorías iniciales', () => {
  it('se traducen al inglés sin cambiar ids, iconos ni colores', () => {
    const enCats = defaultCategories('en');
    expect(enCats.map((c) => c.name)).toContain('Groceries');
    expect(enCats.every((c, i) => c.name !== DEFAULT_CATEGORIES[i]!.name)).toBe(true);
    expect(enCats.map(({ name: _n, ...rest }) => rest)).toEqual(
      DEFAULT_CATEGORIES.map(({ name: _n, ...rest }) => rest),
    );
    expect(defaultCategories('es')).toBe(DEFAULT_CATEGORIES);
  });
});
