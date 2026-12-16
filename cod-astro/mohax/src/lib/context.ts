/**
 * What a page knows about its store, built once per request by the
 * middleware: the store's config, the language the page renders in, the
 * theme's words with the merchant's edits, and the theme settings. Pages,
 * layouts and components read it from `Astro.locals.store`.
 */
import type { StoreConfig } from "@wocart/storefront";
import type { StoreClient } from "@wocart/storefront/server";
import { isSingleLanguagePage, localeRouting, localizeHref, servedLanguage, type LocaleRouting } from "@wocart/storefront";
import { resolveThemeContent, resolveThemeSettings, type InferSettings, type ThemeRenderContext } from "@wocart/theme";
import { content as packs } from "@/theme/content";
import { DEFAULT_LOCALE, LOCALES } from "@/theme/locales";
import { settingsDefinition } from "@/theme/settings";

/** The store's theme settings, typed from the theme's own declaration. */
export type ThemeSettings = InferSettings<typeof settingsDefinition>;

export interface StoreContext {
  /** The SDK client for this request's language; every read of the page goes through it. */
  client: StoreClient;
  config: StoreConfig;
  /** The language this request renders in. */
  locale: string;
  isRTL: boolean;
  /** The store's languages, as links need them. */
  routing: LocaleRouting;
  /** The languages this page can be read in, for a language menu: empty on a single-language page or store. */
  languages: PageLanguage[];
  /** This page's path without its language prefix: the route it renders. */
  pathname: string;
  /** The theme's words in this language, with the merchant's edits. */
  content: Record<string, string>;
  settings: ThemeSettings;
  /** An internal link in this request's language: `href("/products")` is `/fr/products` on a French page. */
  href: (path: string) => string;
}

export interface PageLanguage {
  code: string;
  /** The language's own name: "Français", "العربية". */
  label: string;
  /** This page in that language. */
  href: string;
}

/** The languages this page can be read in, for a language menu: none when there is only one, or on a page that exists in the primary language only (a landing page). */
export function pageLanguages(config: StoreConfig, routing: LocaleRouting, pathname: string): PageLanguage[] {
  if (routing.published.length < 2 || isSingleLanguagePage(pathname)) return [];
  return routing.published.map((code) => ({
    code,
    label: config.locales.find((entry) => entry.code === code)?.nativeName ?? code,
    href: localizeHref(pathname, code, routing),
  }));
}

export function buildStoreContext(config: StoreConfig, locale: string, pathname: string, client: StoreClient): StoreContext {
  const language = servedLanguage(config, locale) ?? servedLanguage(config) ?? { code: locale, nativeName: locale, direction: "ltr" as const };
  const routing = localeRouting(config);
  // The SDK's one policy: this language's pack, then the merchant's text edits of its own keys.
  const content = resolveThemeContent({ content: packs, locales: LOCALES }, language.code, config.contentOverrides?.[language.code], { defaultLocale: DEFAULT_LOCALE });
  const { values } = resolveThemeSettings(settingsDefinition, config.themeSettings ?? {}, { locales: [language.code], content });
  return {
    client,
    config,
    locale: language.code,
    isRTL: language.direction === "rtl",
    routing,
    languages: pageLanguages(config, routing, pathname),
    pathname,
    content,
    settings: values,
    href: (path) => localizeHref(path, language.code, routing),
  };
}

/** What the SDK's renderer gives every section: the store, the words and the language chain. */
export function buildThemeRenderContext(store: StoreContext, params?: Record<string, string | undefined>): ThemeRenderContext {
  // A translated value falls back to the primary language's, never another language's.
  const fallbackLocales = store.locale === store.config.lang ? [] : [store.config.lang];
  return {
    store: store.config,
    content: store.content,
    locale: store.locale,
    fallbackLocales,
    isRTL: store.isRTL,
    url: store.pathname,
    ...(params ? { params } : {}),
  };
}
