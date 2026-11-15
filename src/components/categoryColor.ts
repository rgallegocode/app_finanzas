import type { CSSProperties } from 'react';
import { CATEGORY_COLORS } from '../data/defaults';

/** Paleta anterior: los datos ya guardados con estos colores se reparten en orden por la nueva. */
const LEGACY_PALETTE = [
  '#16a34a',
  '#2563eb',
  '#a16207',
  '#ea580c',
  '#db2777',
  '#7c3aed',
  '#0891b2',
  '#4d7c0f',
  '#dc2626',
  '#64748b',
  '#0d9488',
  '#9333ea',
  '#0f766e',
];

/** Token CSS del color guardado (`var(--cat-n)`). Cualquier otro valor cae de forma estable en la paleta. */
export function categoryColor(stored: string): string {
  const hex = stored.trim().toLowerCase();
  let i = CATEGORY_COLORS.indexOf(hex);
  if (i < 0) {
    const legacy = LEGACY_PALETTE.indexOf(hex);
    i = legacy >= 0 ? legacy : [...hex].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  }
  return `var(--cat-${(i % CATEGORY_COLORS.length) + 1})`;
}

/** Estilo en línea que fija --cat para el elemento y sus hijos. */
export const catVar = (stored: string, extra?: CSSProperties): CSSProperties =>
  ({ '--cat': categoryColor(stored), ...extra }) as CSSProperties;
