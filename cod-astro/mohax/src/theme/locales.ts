/**
 * The languages this theme speaks: its copy, its editor labels and its
 * default documents cover every one of them. Adding a language here makes
 * TypeScript point at every text that still needs a translation.
 */
export const LOCALES = ["ar", "fr", "en"] as const;

export type Locale = (typeof LOCALES)[number];

/** The language a request falls back to when the theme has no copy in the store's. */
export const DEFAULT_LOCALE: Locale = "ar";
