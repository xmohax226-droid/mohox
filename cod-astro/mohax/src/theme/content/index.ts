/**
 * The theme's own words, in every language it speaks. Each key lives in one
 * area file with all its translations side by side, so a text is changed in
 * one place. A merchant can edit any of them in the editor; a key a section
 * field names (`contentKey`) is where that field's text starts.
 *
 * Business data — prices, product names, fees, the store's answers — never
 * lives here; it comes from the store.
 */
import { LOCALES, type Locale } from "../locales";
import * as shell from "./shell";
import * as catalog from "./catalog";
import * as checkout from "./checkout";
import * as reviews from "./reviews";
import * as editor from "./editor";
import * as customize from "./customize";

const messages = {
  ...shell.messages,
  ...catalog.messages,
  ...checkout.messages,
  ...reviews.messages,
  ...editor.messages,
  ...customize.messages,
};
const plurals = {
  ...shell.plurals,
  ...catalog.plurals,
  ...checkout.plurals,
  ...reviews.plurals,
  ...editor.plurals,
  ...customize.plurals,
};

/** Every key a component may read. A plural is read by its key; its forms are found by the count. */
export type ContentKey = keyof typeof messages | keyof typeof plurals;

/** One language's pack as the platform stores it: flat keys, a plural's forms as `key_form`. */
function pack(locale: Locale): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [key, text] of Object.entries(messages)) flat[key] = text[locale];
  for (const [key, forms] of Object.entries(plurals)) {
    for (const [form, text] of Object.entries(forms[locale])) flat[`${key}_${form}`] = text;
  }
  return flat;
}

export const content = Object.fromEntries(LOCALES.map((locale) => [locale, pack(locale)])) as Record<Locale, Record<string, string>>;
