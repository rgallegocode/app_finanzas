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

/** Posición (0…15) en la paleta del color guardado. Cualquier otro valor cae de forma estable en ella. */
export function categoryColorIndex(stored: string): number {
  const hex = stored.trim().toLowerCase();
  let i = CATEGORY_COLORS.indexOf(hex);
  if (i < 0) {
    const legacy = LEGACY_PALETTE.indexOf(hex);
    i = legacy >= 0 ? legacy : [...hex].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  }
  return i % CATEGORY_COLORS.length;
}

/** Token CSS de la posición `i` de la paleta. */
export const paletteColor = (i: number): string => `var(--cat-${i + 1})`;

/** Token CSS del color guardado (`var(--cat-n)`). */
export function categoryColor(stored: string): string {
  return paletteColor(categoryColorIndex(stored));
}

/** Estilo en línea que fija --cat para el elemento y sus hijos. */
export const catVar = (stored: string, extra?: CSSProperties): CSSProperties =>
  ({ '--cat': categoryColor(stored), ...extra }) as CSSProperties;
