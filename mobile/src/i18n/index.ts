import { getLocales } from 'expo-localization';
import { en, type Strings } from './en';
import { fr } from './fr';

/** String tables by ISO 639-1 language code. */
export const tables = { en, fr } satisfies Record<string, Strings>;

/** Supported language code. */
export type Language = keyof typeof tables;

/** Language used when the device language is not supported. */
export const FALLBACK_LANGUAGE: Language = 'en';

/**
 * Resolves the app language from a device language code.
 *
 * @param code ISO 639-1 code (e.g. `fr`), or null/undefined if unknown.
 * @returns `code` if supported, otherwise `FALLBACK_LANGUAGE`.
 */
export function pickLanguage(code: string | null | undefined): Language {
  return code != null && Object.prototype.hasOwnProperty.call(tables, code)
    ? (code as Language)
    : FALLBACK_LANGUAGE;
}

/** Current language, resolved once at startup from the device locale. */
export const language: Language = pickLanguage(getLocales()[0]?.languageCode);

/** String table of the current language. */
export const strings: Strings = tables[language];

/**
 * Puts values into a string that has `{name}` placeholders.
 *
 * @param template String from a table, e.g. `{n} min ago`.
 * @param values Value of each placeholder, by name.
 * @returns The string with every known placeholder replaced.
 */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

/**
 * Picks the singular or plural form of a count and puts the count in it. French uses the
 * singular for 0 and 1 ("0 réaction"), English only for 1 ("0 reactions").
 *
 * @param n Count, a whole number from 0.
 * @param one Singular form with a `{n}` placeholder, e.g. `{n} action`.
 * @param other Plural form with a `{n}` placeholder, e.g. `{n} actions`.
 * @param lang Language whose rule applies; the app language by default.
 * @returns The chosen form with the count.
 */
export function plural(n: number, one: string, other: string, lang: Language = language): string {
  const singular = lang === 'fr' ? n < 2 : n === 1;
  return format(singular ? one : other, { n });
}
