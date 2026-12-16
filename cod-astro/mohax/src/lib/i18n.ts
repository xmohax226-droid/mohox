import { formatMessage } from "@wocart/theme";
import type { ContentKey } from "@/theme/content";

const LOCALE_TAGS: Record<string, string> = {
  ar: "ar-DZ",
  fr: "fr-DZ",
  en: "en-DZ",
};

export function localeTag(locale: string): string {
  return LOCALE_TAGS[locale] ?? locale;
}

export type TFunction = (key: ContentKey, values?: Record<string, string | number>) => string;

/**
 * A small, typed translator over the theme's own content pack. Store overrides
 * are merged into `context.content` by the request context builder.
 */
export function createTranslator(content: Record<string, string>, locale: string): TFunction {
  return (key, values) => {
    if (values) return formatMessage(content, key, values, { locale: localeTag(locale) });
    return content[key] ?? key;
  };
}

export function formatDate(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(localeTag(locale), { day: "numeric", month: "long", year: "numeric" }).format(date);
}

