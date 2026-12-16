import type { LocaleRouting, StoreMenu, StoreMenuItem } from "@wocart/storefront";
import { localizeHref, storefrontPath } from "@wocart/storefront";
import type { TFunction } from "./i18n";

/** A menu link in the page's language; external links, fragments, `mailto:` and `tel:` pass unchanged. */
export function menuHref(item: StoreMenuItem, locale: string, routing: LocaleRouting): string {
  return localizeHref(item.href, locale, routing);
}

/** Whether `href` is the page shown, or a page above it (`/products` while on a product). Both are localized paths. */
export function isActivePath(href: string, here: string): boolean {
  const clean = href.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/";
  const path = here.replace(/\/+$/, "") || "/";
  if (clean === "/" || /^\/[a-z]{2}$/.test(clean)) return path === clean;
  return path === clean || path.startsWith(`${clean}/`);
}

/** What the header shows until the merchant gives it a menu of their own. */
export function fallbackMenu(t: TFunction, locale: string, routing: LocaleRouting): StoreMenu {
  const item = (label: string, path: string, type: string): StoreMenuItem => ({ label, href: localizeHref(path, locale, routing), type, children: [] });
  return {
    handle: "main-menu",
    title: t("nav.menu"),
    items: [item(t("nav.home"), storefrontPath("home"), "home"), item(t("nav.shop"), storefrontPath("catalog"), "catalog"), item(t("nav.contact"), storefrontPath("contact"), "contact")],
  };
}
