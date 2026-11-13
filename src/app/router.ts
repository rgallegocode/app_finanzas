import { useSyncExternalStore } from 'react';

/**
 * Router mínimo sobre la History API, relativo a la base de Vite (p. ej. /app_finanzas/).
 * GitHub Pages sirve 404.html (copia de index.html) para cualquier ruta, así que las URLs
 * profundas funcionan al recargar.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function currentPath(): string {
  const path = window.location.pathname;
  const rel = path.startsWith(BASE) ? path.slice(BASE.length) : path;
  return (rel || '/').replace(/\/+$/, '') || '/';
}

const listeners = new Set<() => void>();
window.addEventListener('popstate', () => listeners.forEach((fn) => fn()));

export function navigate(to: string, { replace = false } = {}): void {
  const url = `${BASE}${to}`;
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn());
}

export function back(fallback = '/'): void {
  if (history.state !== null || history.length > 1) history.back();
  else navigate(fallback, { replace: true });
}

export function usePath(): string {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, currentPath);
}

export const href = (to: string) => `${BASE}${to}`;

export const ROUTES = {
  home: '/',
  add: '/nuevo',
  edit: (id: string) => `/gasto/${id}`,
  budget: '/presupuesto',
  recurring: '/recurrentes',
  investments: '/inversiones',
  holding: (id: string) => `/inversiones/${id}`,
  settings: '/ajustes',
  privacy: '/privacidad',
} as const;
