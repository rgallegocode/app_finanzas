import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES, defaultCategories, localizedCategory } from './defaults';

describe('localizedCategory', () => {
  const groceriesEn = defaultCategories('en')[0]!;

  it('muestra en español una categoría inicial creada en inglés y sin tocar', () => {
    expect(localizedCategory(groceriesEn, 'es').name).toBe('Supermercado');
    expect(localizedCategory(DEFAULT_CATEGORIES[0]!, 'en').name).toBe('Groceries');
  });

  it('respeta el nombre en cuanto el usuario la ha editado', () => {
    const edited = { ...groceriesEn, name: 'Mercado', updatedAt: '2026-11-19T10:00:00.000Z' };
    expect(localizedCategory(edited, 'es').name).toBe('Mercado');
  });

  it('no toca las categorías creadas por el usuario', () => {
    const own = { ...groceriesEn, id: 'mia', name: 'Gatos' };
    expect(localizedCategory(own, 'es')).toBe(own);
  });
});
