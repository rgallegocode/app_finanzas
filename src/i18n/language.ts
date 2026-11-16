/**
 * Idioma de la interfaz. Se elige en Ajustes (o en la pantalla de bienvenida) y se guarda en
 * localStorage. Si no hay elección guardada: VITE_DEFAULT_LANG y, si no, el idioma del navegador
 * (español si empieza por «es», inglés en cualquier otro caso).
 */
export type Language = 'es' | 'en';

export const LANGUAGES: readonly { code: Language; label: string; locale: string }[] = [
  { code: 'es', label: 'Español', locale: 'es-ES' },
  // en-GB: fechas día/mes/año y moneda «€1,234.56», lo más natural para un usuario en euros.
  { code: 'en', label: 'English', locale: 'en-GB' },
];

export const LANGUAGE_KEY = 'finanzas.lang';

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((l) => l.code === value);
}

export function detectLanguage(): Language {
  // Fuera del navegador (tests en Node) no se toca localStorage: Node avisa si no está configurado.
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(LANGUAGE_KEY);
      if (isLanguage(stored)) return stored;
    } catch {
      /* almacenamiento bloqueado */
    }
  }
  const forced: unknown = import.meta.env.VITE_DEFAULT_LANG;
  if (isLanguage(forced)) return forced;
  const nav =
    typeof navigator === 'undefined' ? '' : (navigator.languages?.[0] ?? navigator.language);
  return nav?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    /* noop: el cambio dura hasta recargar */
  }
}

export function localeFor(lang: Language): string {
  return LANGUAGES.find((l) => l.code === lang)?.locale ?? 'es-ES';
}

/** Idioma activo durante esta carga de la página. Cambiarlo recarga la app. */
export const currentLanguage: Language = detectLanguage();
