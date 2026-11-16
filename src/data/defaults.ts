import { BASELINE_TIMESTAMP, type Category } from '../domain/types';
import { currentLanguage, type Language } from '../i18n/language';

/**
 * Categorías iniciales. Los colores tienen contraste ≥ 3:1 tanto sobre fondo claro como oscuro
 * para que las barras se distingan en los dos temas.
 */
export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'supermercado',
    name: 'Supermercado',
    icon: 'shopping-cart',
    color: '#16a34a',
    order: 0,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'vivienda',
    name: 'Vivienda',
    icon: 'house',
    color: '#2563eb',
    order: 1,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'cafes',
    name: 'Cafés',
    icon: 'coffee',
    color: '#a16207',
    order: 2,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'restaurantes',
    name: 'Restaurantes',
    icon: 'utensils',
    color: '#ea580c',
    order: 3,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'ocio',
    name: 'Ocio y salidas',
    icon: 'party',
    color: '#db2777',
    order: 4,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'compras-online',
    name: 'Compras online',
    icon: 'package',
    color: '#7c3aed',
    order: 5,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'suscripciones',
    name: 'Suscripciones',
    icon: 'repeat',
    color: '#0891b2',
    order: 6,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'transporte',
    name: 'Transporte',
    icon: 'bus',
    color: '#4d7c0f',
    order: 7,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'salud',
    name: 'Salud',
    icon: 'pill',
    color: '#dc2626',
    order: 8,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'otros',
    name: 'Otros',
    icon: 'help',
    color: '#64748b',
    order: 9,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
];

/** Nombres de las categorías iniciales en inglés (los ids no cambian). */
const CATEGORY_NAMES_EN: Record<string, string> = {
  supermercado: 'Groceries',
  vivienda: 'Housing',
  cafes: 'Coffee',
  restaurantes: 'Restaurants',
  ocio: 'Going out',
  'compras-online': 'Online shopping',
  suscripciones: 'Subscriptions',
  transporte: 'Transport',
  salud: 'Health',
  otros: 'Other',
};

/**
 * Categorías iniciales en el idioma de la interfaz. Son datos del usuario: se crean una vez en la
 * hoja y después se pueden renombrar, así que cambiar de idioma no las traduce.
 */
export function defaultCategories(lang: Language = currentLanguage): Category[] {
  if (lang === 'es') return DEFAULT_CATEGORIES;
  return DEFAULT_CATEGORIES.map((c) => ({ ...c, name: CATEGORY_NAMES_EN[c.id] ?? c.name }));
}

/**
 * Paleta «Libreta de cuentas» para categorías e inversiones nuevas: ocre, salvia, teja, ciruela,
 * pizarra, oliva, arcilla y petróleo. Se guarda el valor claro; al pintar se usa su token CSS
 * (--cat-1…8), que cambia en modo oscuro (ver components/categoryColor.ts).
 */
export const CATEGORY_COLORS = [
  '#8a6532',
  '#4f6b4a',
  '#9a4a32',
  '#6e4560',
  '#46607a',
  '#6b6a2e',
  '#8a5a4a',
  '#2f6670',
];

export const UNKNOWN_CATEGORY: Category = {
  id: '',
  name: '',
  icon: 'help',
  color: '#94a3b8',
  order: 999,
  updatedAt: BASELINE_TIMESTAMP,
  deleted: false,
};
