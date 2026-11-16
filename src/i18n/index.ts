import { en } from './en';
import { es, type MessageKey, type Messages } from './es';
import type { Language } from './language';
import { privacyEn } from './privacy.en';
import { privacyEs, type PrivacyText } from './privacy.es';

/** Idiomas disponibles. Para añadir uno: crea su archivo, añádelo aquí y en language.ts. */
const catalogs: Record<Language, Messages> = { es, en };
const privacy: Record<Language, PrivacyText> = { es: privacyEs, en: privacyEn };

export type { MessageKey, Messages };

export function getMessages(lang: Language): Messages {
  return catalogs[lang] ?? es;
}

export function getPrivacy(lang: Language): PrivacyText {
  return privacy[lang] ?? privacyEs;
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
