/**
 * The theme, as the platform and the editor see it: its pages (surfaces), the
 * header and footer (areas), its sections, settings, words and spacing scale.
 * Definitions are code; each page's default layout is a JSON document in
 * `documents/`. The build turns this into `/wocart-theme.json`, the manifest
 * the editor reads.
 */
import { defineTheme, type PageData, type RequiredBlock } from "@wocart/theme";
import { THEME_KEY, THEME_VERSION } from "./key";
import { LOCALES } from "./locales";
import { content } from "./content";
import { SURFACE } from "./labels";
import { THEME_SETTINGS } from "./settings";
import { components } from "./sections";
import homeDocument from "./documents/home.json";
import productDocument from "./documents/product.json";
import collectionDocument from "./documents/collection.json";
import categoryDocument from "./documents/category.json";
import catalogDocument from "./documents/catalog.json";
import pageDocument from "./documents/page.json";
import thankYouDocument from "./documents/thank-you.json";
import landingDocument from "./documents/landing.json";
import searchDocument from "./documents/search.json";
import trackOrderDocument from "./documents/track-order.json";
import checkoutDocument from "./documents/checkout.json";
import contactDocument from "./documents/contact.json";
import headerDocument from "./documents/header.area.json";
import footerDocument from "./documents/footer.area.json";

const doc = (value: unknown) => value as PageData;
/** The one section a page cannot lose: the editor keeps it, and a saved page missing it gets it back. */
const main = (type: string): RequiredBlock[] => [{ type, min: 1, max: 1 }];

export const theme = defineTheme({
  key: THEME_KEY,
  version: THEME_VERSION,
  preview: true,
  locales: LOCALES,
  content,
  /** The steps a section's spacing and width are picked from (pixels). */
  style: {
    spacing: { s0: 0, s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, s7: 40, s8: 56, s9: 72, s10: 88, s11: 104, s12: 128 },
    widths: { wide: 1280, content: 960, narrow: 680 },
  },
  settings: THEME_SETTINGS,
  areas: [
    { key: "header", label: SURFACE.header, document: doc(headerDocument), required: main("header"), max: 4 },
    { key: "footer", label: SURFACE.footer, document: doc(footerDocument), required: main("footer"), max: 4 },
  ],
  surfaces: [
    { key: "home", label: SURFACE.home, pageType: "home", document: doc(homeDocument), max: 20 },
    { key: "product", label: SURFACE.product, pageType: "product", document: doc(productDocument), required: main("product-main"), max: 12 },
    { key: "collection", label: SURFACE.collection, pageType: "collection", document: doc(collectionDocument), required: main("listing-main"), max: 12 },
    { key: "category", label: SURFACE.category, pageType: "category", document: doc(categoryDocument), required: main("listing-main"), max: 12 },
    { key: "catalog", label: SURFACE.catalog, pageType: "catalog", document: doc(catalogDocument), required: main("listing-main"), max: 12 },
    { key: "page", label: SURFACE.page, pageType: "page", document: doc(pageDocument), required: main("page-main"), max: 8 },
    { key: "thank-you", label: SURFACE.thankYou, pageType: "thankYou", document: doc(thankYouDocument), required: main("thank-you-main"), max: 6 },
    { key: "landing", label: SURFACE.landing, pageType: "landing", document: doc(landingDocument), required: main("landing-order"), max: 16, hideableAreas: ["header", "footer"] },
    { key: "search", label: SURFACE.search, pageType: "search", document: doc(searchDocument), required: main("search-main"), max: 6 },
    { key: "track-order", label: SURFACE.trackOrder, pageType: "trackOrder", document: doc(trackOrderDocument), required: main("track-order-main"), max: 6 },
    { key: "checkout", label: SURFACE.checkout, pageType: "checkout", document: doc(checkoutDocument), required: main("checkout-main"), max: 4 },
    { key: "contact", label: SURFACE.contact, pageType: "contact", document: doc(contactDocument), required: main("contact-main"), max: 8 },
  ],
  components,
});
