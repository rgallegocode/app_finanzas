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
    kind: 'expense',
    color: '#16a34a',
    order: 0,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'vivienda',
    name: 'Vivienda',
    icon: 'house',
    kind: 'expense',
    color: '#2563eb',
    order: 1,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'cafes',
    name: 'Cafés',
    icon: 'coffee',
    kind: 'expense',
    color: '#a16207',
    order: 2,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'restaurantes',
    name: 'Restaurantes',
    icon: 'utensils',
    kind: 'expense',
    color: '#ea580c',
    order: 3,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'ocio',
    name: 'Ocio y salidas',
    icon: 'party',
    kind: 'expense',
    color: '#db2777',
    order: 4,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'compras-online',
    name: 'Compras online',
    icon: 'package',
    kind: 'expense',
    color: '#7c3aed',
    order: 5,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'suscripciones',
    name: 'Suscripciones',
    icon: 'repeat',
    kind: 'expense',
    color: '#0891b2',
    order: 6,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'transporte',
    name: 'Transporte',
    icon: 'bus',
    kind: 'expense',
    color: '#4d7c0f',
    order: 7,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'salud',
    name: 'Salud',
    icon: 'pill',
    kind: 'expense',
    color: '#dc2626',
    order: 8,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'otros',
    name: 'Otros',
    icon: 'help',
    kind: 'expense',
    color: '#64748b',
    order: 9,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
];

/**
 * Categorías de ingreso iniciales. Ids fijos: todos los dispositivos crean las mismas filas y,
 * con updatedAt = BASELINE_TIMESTAMP, cualquier cambio del usuario gana siempre.
 */
export const DEFAULT_INCOME_CATEGORIES: Category[] = [
  ['ingreso-nomina', 'Nómina', 'briefcase', '#4f6b4a'],
  ['ingreso-extra', 'Trabajos extra', 'laptop', '#2b64a0'],
  ['ingreso-devoluciones', 'Devoluciones', 'receipt', '#8a6532'],
  ['ingreso-regalos', 'Regalos', 'gift', '#a3385e'],
  ['ingreso-otros', 'Otros ingresos', 'piggy-bank', '#5c5853'],
].map(([id, name, icon, color], order) => ({
  id: id!,
  name: name!,
  kind: 'income',
  icon: icon!,
  color: color!,
  order,
  updatedAt: BASELINE_TIMESTAMP,
  deleted: false,
}));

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
  'ingreso-nomina': 'Salary',
  'ingreso-extra': 'Side jobs',
  'ingreso-devoluciones': 'Refunds',
  'ingreso-regalos': 'Gifts',
  'ingreso-otros': 'Other income',
};

/**
 * Categorías iniciales en el idioma de la interfaz. Son datos del usuario: se crean una vez en la
 * hoja y después se pueden renombrar, así que cambiar de idioma no las traduce.
 */
export function defaultCategories(lang: Language = currentLanguage): Category[] {
  return translated(DEFAULT_CATEGORIES, lang);
}

/** Categorías de ingreso iniciales en el idioma de la interfaz. */
export function defaultIncomeCategories(lang: Language = currentLanguage): Category[] {
  return translated(DEFAULT_INCOME_CATEGORIES, lang);
}

function translated(categories: Category[], lang: Language): Category[] {
  if (lang === 'es') return categories;
  return categories.map((c) => ({ ...c, name: CATEGORY_NAMES_EN[c.id] ?? c.name }));
}

const CATEGORY_NAMES_ES: Record<string, string> = Object.fromEntries(
  [...DEFAULT_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].map((c) => [c.id, c.name]),
);

/**
 * Nombre de una categoría inicial en el idioma de la interfaz mientras nadie la haya tocado
 * (updatedAt = BASELINE_TIMESTAMP). Las iniciales se crean en el idioma del primer arranque
 * (inglés por defecto), así que sin esto quien cambia a español las seguiría viendo en inglés, y
 * en cada dispositivo se ven en su idioma. En cuanto el usuario la edita, se guarda lo que ve y
 * desde ahí se respeta su nombre. Solo afecta a cómo se muestra: no escribe nada.
 */
export function localizedCategory(c: Category, lang: Language = currentLanguage): Category {
  if (c.updatedAt !== BASELINE_TIMESTAMP) return c;
  const name = (lang === 'es' ? CATEGORY_NAMES_ES : CATEGORY_NAMES_EN)[c.id];
  return name && name !== c.name ? { ...c, name } : c;
}

/**
 * Paleta «Libreta de cuentas» para categorías e inversiones nuevas: ocre, salvia, teja, ciruela,
 * pizarra, oliva, arcilla, petróleo, frambuesa, carbón, cobalto, violeta, hierba, índigo,
 * calabaza y magenta. Se guarda el valor claro; al pintar se usa su token CSS (--cat-1…16), que
 * cambia en modo oscuro (ver components/categoryColor.ts). Los 8 últimos se añadieron después:
 * no cambies el orden, porque la posición es lo que se guarda en los datos antiguos.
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
  '#a3385e',
  '#5c5853',
  '#2b64a0',
  '#7a4aa0',
  '#4d7a24',
  '#4b5394',
  '#b0601a',
  '#a03c92',
];

export const UNKNOWN_CATEGORY: Category = {
  id: '',
  name: '',
  kind: 'expense',
  icon: 'help',
  color: '#94a3b8',
  order: 999,
  updatedAt: BASELINE_TIMESTAMP,
  deleted: false,
};
