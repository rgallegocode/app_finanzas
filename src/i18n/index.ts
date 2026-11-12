import { es, type MessageKey, type Messages } from './es';

/** Idiomas disponibles. Para añadir uno: importa su archivo y añádelo aquí. */
const catalogs: Record<string, Messages> = { es };

export type { MessageKey };

export function getMessages(locale: string): Messages {
  const lang = locale.split('-')[0] ?? 'es';
  return catalogs[lang] ?? es;
}

export function translate(
  messages: Messages,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const text = messages[key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
