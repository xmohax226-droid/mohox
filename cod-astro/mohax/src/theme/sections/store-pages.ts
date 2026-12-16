/**
 * The store's own pages — search, order tracking, checkout, contact — each
 * with its one required section, which the editor composes like any page.
 * The routes hand them what their address carries: a search's words, page
 * and order.
 */
import { defineComponent } from "@wocart/theme";
import type { ProductPage, ProductSort } from "@wocart/storefront";
import { schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, HELP, SECTION } from "../labels";
import { LISTING_PAGE_SIZE, requestedPage, requestedSort } from "@/lib/listing-query";
import SearchMain from "@/components/store/SearchMain.astro";
import TrackOrderMain from "@/components/store/TrackOrderMain.astro";
import CheckoutMain from "@/components/checkout/CheckoutMain.astro";
import ContactMain from "@/components/store/ContactMain.astro";

/** What a search shows: the words asked, and the page of products they find. */
export interface SearchView {
  query: string;
  page: number;
  sort: ProductSort | undefined;
  result: ProductPage;
}

export const searchMain = defineComponent({
  type: "search-main",
  component: SearchMain,
  label: SECTION.searchMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["search"], insertable: false },
  fields: [
    { key: "showBreadcrumbs", kind: "boolean", label: FIELD.showBreadcrumbs, default: true },
    { key: "showSort", kind: "boolean", label: FIELD.showSort, default: true },
    schemeField(),
    styleField(sectionStyle("tight")),
  ],
  load: async ({ storefront, context }): Promise<{ view: SearchView }> => {
    const params = context.params ?? {};
    const query = (params.q ?? "").trim();
    const page = requestedPage(params.page);
    const sort = requestedSort(params.sort);
    const result = query ? await storefront.products.search(query, { limit: LISTING_PAGE_SIZE, offset: (page - 1) * LISTING_PAGE_SIZE, sort }) : { items: [], hasNext: false, total: 0 };
    return { view: { query, page, sort, result } };
  },
});

export const trackOrderMain = defineComponent({
  type: "track-order-main",
  component: TrackOrderMain,
  label: SECTION.trackOrderMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["track-order"], insertable: false },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "track.title" },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle, contentKey: "track.subtitle" },
    { key: "showBreadcrumbs", kind: "boolean", label: FIELD.showBreadcrumbs, default: true },
    schemeField(),
    styleField(sectionStyle("normal", "narrow")),
  ],
});

export const checkoutMain = defineComponent({
  type: "checkout-main",
  component: CheckoutMain,
  label: SECTION.checkoutMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["checkout"], insertable: false },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "checkout.title" },
    schemeField(),
    styleField(sectionStyle("normal", "narrow")),
  ],
});

/**
 * How a shopper reaches the store: its WhatsApp (the App's), its phone, email
 * and address (the store's own details), each once the merchant has set it.
 * Opening hours and a note are the merchant's, in each language, and show
 * only once written: the theme never claims hours a store does not keep.
 */
export const contactMain = defineComponent({
  type: "contact-main",
  component: ContactMain,
  label: SECTION.contactMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["contact"], insertable: false },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "contact.title" },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle, contentKey: "contact.body" },
    { key: "hours", kind: "text", label: FIELD.hours, description: HELP.hours },
    { key: "note", kind: "textarea", label: FIELD.contactNote },
    { key: "showPages", kind: "boolean", label: FIELD.showPages, default: true },
    { key: "showBreadcrumbs", kind: "boolean", label: FIELD.showBreadcrumbs, default: true },
    schemeField(),
    styleField(sectionStyle("normal")),
  ],
});
