import { createElement } from 'react';
import type { Category } from '../domain/types';
import { categoryIcon } from './categoryIcons';

/** Dibuja un icono del catálogo por su clave. */
export function CategorySvg({ name, size }: { name: string; size: number }) {
  return createElement(categoryIcon(name), { size, strokeWidth: 2.2, 'aria-hidden': true });
}

/** Icono SVG de la categoría sobre un círculo de su color (el mismo color en toda la app). */
export function CategoryIcon({
  category,
  size = 40,
}: {
  category: Pick<Category, 'icon' | 'color'>;
  size?: number;
}) {
  return (
    <span
      className="cat-icon"
      style={{ background: category.color, width: size, height: size }}
      aria-hidden
    >
      <CategorySvg name={category.icon} size={Math.round(size * 0.5)} />
    </span>
  );
}
