import type { PluralCategory } from "@wocart/theme/messages";
import type { Locale } from "../locales";

/** One piece of text, in every language the theme speaks. */
export type Messages = Record<string, Record<Locale, string>>;

/**
 * A count, in each language's own plural forms (CLDR): Arabic uses six
 * (`zero`, `one`, `two`, `few`, `many`, `other`), French three, English two.
 * `{count}` and any other `{name}` are filled in when the text is shown.
 */
export type Plurals = Record<string, Record<Locale, Partial<Record<PluralCategory, string>>>>;
