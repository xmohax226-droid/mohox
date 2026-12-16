/**
 * The theme's one binding to the store's WhatsApp. The WhatsApp button App
 * owns the number, the texts and where the launcher shows; the SDK's
 * `whatsAppContact` resolves them for a page. This module says only what this
 * theme's words are — what each text the merchant left empty reads, in the
 * page's language — so every link to WhatsApp speaks the same way.
 */
import { canonicalUrl, whatsAppContact, type WhatsAppContact, type WhatsAppPage } from "@wocart/storefront";
import { createTranslator } from "@/lib/i18n";
import type { StoreContext } from "@/lib/context";

/**
 * The store's WhatsApp on the page being rendered (`Astro`), or null when it
 * has none.
 * The launcher always says what it does; the card carries the merchant's
 * caption and greeting, or this theme's own where the merchant left them empty.
 */
export function storeWhatsApp(store: StoreContext, astro: { url: URL; site?: URL | undefined }, page: Omit<WhatsAppPage, "url"> = { kind: "general" }): WhatsAppContact | null {
  const t = createTranslator(store.content, store.locale);
  const url = canonicalUrl((astro.site ?? astro.url).origin, store, astro.url.search);
  return whatsAppContact(store.config, { ...page, url }, {
    launcher: t("whatsapp.label"),
    caption: t("whatsapp.caption"),
    welcome: t("whatsapp.welcome"),
    cta: t("whatsapp.label"),
    orderButton: t("thankYou.whatsapp"),
    messages: { general: t("whatsapp.general"), product: t("whatsapp.product"), order: t("whatsapp.order") },
  });
}
