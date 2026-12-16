/**
 * The theme's connection to its store — the only file that creates an SDK
 * client. Server-only: it reads `astro:env/server`, and the API key it holds
 * never reaches a page or a script.
 */
import { createStoreClient, type StoreClient } from "@wocart/storefront/server";
import { COD_SERVER_URL, STORE_API_KEY } from "astro:env/server";
import { THEME_KEY } from "@/theme/key";

export { REVALIDATE_PATH, previewResponseHeaders } from "@wocart/storefront/server";

/** The store's API. Unset, a local store: an unset variable never points the theme at someone else's. */
export const serverUrl = COD_SERVER_URL ?? "http://localhost:8787";

/**
 * The client for one request, in one language: `locale` is omitted for the
 * store's primary language and set for any other, so the store answers in it.
 * A fresh client per request: nothing one request starts can hold another.
 */
export function createStore(locale?: string): StoreClient {
  return createStoreClient({
    serverUrl,
    apiKey: STORE_API_KEY ?? "",
    theme: THEME_KEY,
    ...(locale ? { locale } : {}),
    onError: (error) => {
      console.warn(`[${THEME_KEY}] degraded read: ${error.operation} (${error.code})${error.requestId ? ` request ${error.requestId}` : ""}`);
    },
  });
}

