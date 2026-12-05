/**
 * Languages: English, Spanish and French (decided by the author: every text and every question in all three).
 *
 * Every text on screen is written in English in the code and passed through t(), for example
 * t("{name}'s turn {turn}", { name, turn }). The English text is the key: src/i18n/es.json and fr.json give the
 * Spanish and French text for each key, with the same {placeholders}. A text without a translation is shown in
 * English. tests/i18n.test.ts checks that every t("...") in the code has a Spanish and a French translation.
 * Long texts (help, the guide, About) are written out for each language in src/web/help.ts instead.
 */

import es from "../i18n/es.json";
import fr from "../i18n/fr.json";

export const LANGUAGES = ["en", "es", "fr"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language's name in its own language, for the language menu. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", es: "Español", fr: "Français" };

const DICTIONARIES: Record<Exclude<Language, "en">, Record<string, string>> = { es, fr };

let current: Language = "en";

export function isLanguage(value: unknown): value is Language {
  return (LANGUAGES as readonly unknown[]).includes(value);
}

/** The language texts are shown in. */
export function language(): Language {
  return current;
}

export function setLanguage(next: Language): void {
  current = next;
}

/** The translation of `key` in the current language, with {placeholders} filled in from `vars`. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const template = current === "en" ? key : (DICTIONARIES[current][key] ?? key);
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** The dictionary of a language (for the checks in the tests). */
export function dictionary(lang: Exclude<Language, "en">): Readonly<Record<string, string>> {
  return DICTIONARIES[lang];
}
