import { getActionContext } from "astro:actions";
import { WOCART_PREVIEW_KEY } from "astro:env/server";
import { createStorefrontMiddleware } from "@wocart/storefront/astro";
import { unavailableStoreConfig } from "@wocart/storefront";
import { THEME_PREVIEW_PATH } from "@wocart/theme";
import { createStore, serverUrl } from "@/lib/store";
import { buildStoreContext } from "@/lib/context";
import { THEME_KEY } from "@/theme/key";
import { DEFAULT_LOCALE } from "@/theme/locales";

/**
 * Framework wiring, all of it the SDK's: each request's store and language,
 * its redirects (a landing page has no `/fr/…`), the editor's preview and the
 * order form's action. The theme gives its one client factory, the store it
 * renders when the store cannot be read, and the context its pages read.
 */
export const onRequest = createStorefrontMiddleware({
  client: createStore,
  fallback: unavailableStoreConfig({ serverUrl, locale: DEFAULT_LOCALE }),
  preview: { path: THEME_PREVIEW_PATH, publicKey: () => WOCART_PREVIEW_KEY, theme: THEME_KEY },
  context: (store) => buildStoreContext(store.config, store.locale, store.pathname, store.client),
  getActionContext,
});
