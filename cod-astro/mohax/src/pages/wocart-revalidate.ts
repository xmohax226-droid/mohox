// After a merchant publishes, the platform posts a signed token here and every
// cached page is dropped, so the publish shows at once. Every cached page route
// carries PAGES_CACHE_TAG (astro.config.mjs).
import { WOCART_PREVIEW_KEY } from "astro:env/server";
import { revalidateEndpoint } from "@wocart/storefront/astro";
import { THEME_KEY } from "@/theme/key";

export const prerender = false;

export const { POST, ALL } = revalidateEndpoint({ publicKey: () => WOCART_PREVIEW_KEY, theme: THEME_KEY });
