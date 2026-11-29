import { DEFAULT_LOCALE, dictionaries, type Locale, type TranslationKey } from "./dictionary";

export type { Locale, TranslationKey };
export { DEFAULT_LOCALE };

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "sw";
}

/** Translate a key; falls back to English, then to the key itself. Supports {name} params. */
export function t(
  key: TranslationKey,
  locale: Locale = DEFAULT_LOCALE,
  params?: Record<string, string | number>,
): string {
  const text = dictionaries[locale]?.[key] ?? dictionaries.en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in params ? String(params[name]) : m,
  );
}
