import { storefrontPath, type CheckoutFormPolicy } from "@wocart/storefront";
import { formatMessage } from "@wocart/theme/messages";

interface PublicStoreConfig {
  locale: string;
  localeTag: string;
  isRTL: boolean;
  storeName: string;
  currency: string;
  symbol: string;
  cartEnabled: boolean;
  freeShippingThreshold: number | null;
  otpEnabled: boolean;
  turnstileEnabled: boolean;
  turnstileSiteKey: string | null;
  checkoutForm: CheckoutFormPolicy;
  reviewsEnabled: boolean;
  routes: {
    checkout: string;
    catalog: string;
    search: string;
    thankYou: string;
  };
  content: Record<string, string>;
}

let cached: PublicStoreConfig | null = null;

export function readPublicConfig(): PublicStoreConfig {
  if (cached) return cached;
  const element = document.getElementById("wocart-public");
  cached = element?.textContent ? (JSON.parse(element.textContent) as PublicStoreConfig) : fallback();
  return cached;
}

function fallback(): PublicStoreConfig {
  return {
    locale: "en",
    localeTag: "en-DZ",
    isRTL: false,
    storeName: "Store",
    currency: "DZD",
    symbol: "DZD",
    cartEnabled: false,
    freeShippingThreshold: null,
    otpEnabled: false,
    turnstileEnabled: false,
    turnstileSiteKey: null,
    reviewsEnabled: false,
    checkoutForm: {
      address: "required",
      notes: "optional",
      email: "hidden",
      deliveryOptions: { home: true, stopDesk: true },
      customFields: [],
    },
    routes: {
      checkout: storefrontPath("checkout"),
      catalog: storefrontPath("catalog"),
      search: storefrontPath("search"),
      thankYou: storefrontPath("thankYou"),
    },
    content: {},
  };
}

/** A message from the copy the page embeds, its plural form chosen by `count` and its numbers written for the language. */
export function translate(config: PublicStoreConfig, key: string, values?: Record<string, string | number>): string {
  return formatMessage(config.content, key, values, { locale: config.localeTag });
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
