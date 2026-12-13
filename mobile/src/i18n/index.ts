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
