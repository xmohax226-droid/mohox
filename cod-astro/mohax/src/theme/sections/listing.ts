/**
 * The listing pages — all products, a category, a collection — share one
 * section, and the text pages have theirs. Each route names its own kind
 * (`surface`) and resource, so a collection or category that does not exist
 * shows nothing, never every product in its place.
 */
import { defineComponent } from "@wocart/theme";
import { storefrontPath, type ProductPage, type StorePagePublic } from "@wocart/storefront";
import { alignField, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import ListingMain, { type ListingView } from "@/components/listing/ListingMain.astro";
import PageMain from "@/components/listing/PageMain.astro";
import { LISTING_PAGE_SIZE, requestedPage, requestedSort } from "@/lib/listing-query";

export const listingMain = defineComponent({
  type: "listing-main",
  component: ListingMain,
  label: SECTION.listingMain,
  group: GROUP.listing,
  placement: "section",
  capabilities: { surfaces: ["collection", "category", "catalog"], insertable: false },
  fields: [
    alignField,
    { key: "showBreadcrumbs", kind: "boolean", label: FIELD.showBreadcrumbs, default: true },
    { key: "showDescription", kind: "boolean", label: FIELD.showDescription, default: true },
    { key: "showCount", kind: "boolean", label: FIELD.showCount, default: true },
    { key: "showSort", kind: "boolean", label: FIELD.showSort, default: true },
    { key: "showCategoryNav", kind: "boolean", label: FIELD.showCategoryNav, default: true },
    { key: "columns", kind: "number", label: FIELD.columns, min: 2, max: 5, step: 1, default: 4, display: "slider" },
    schemeField(),
    styleField(sectionStyle("tight")),
  ],
  load: async ({ storefront, reads, context }): Promise<{ view: ListingView | null }> => {
    const params = context.params ?? {};
    const page = requestedPage(params.page);
    const sort = requestedSort(params.sort);
    const window = { limit: LISTING_PAGE_SIZE, offset: (page - 1) * LISTING_PAGE_SIZE, sort };
    const categories = await reads.get("categories", () => storefront.categories.list());
    const view = (result: ProductPage, rest: Omit<ListingView, "products" | "hasNext" | "total" | "page" | "sort" | "categories">): ListingView => ({
      ...rest,
      products: result.items,
      hasNext: result.hasNext,
      total: result.total,
      page,
      sort,
      categories,
    });
    if (params.surface === "collection") {
      const handle = params.handle ?? "";
      const collection = handle ? await reads.get(`collection:${handle}`, () => storefront.collections.get(handle)) : null;
      if (!collection) return { view: null };
      const result = await storefront.products.page({ collection: handle, ...window });
      return { view: view(result, { kind: "collection", title: collection.title, description: collection.description, path: storefrontPath("collection", { handle }), active: null }) };
    }
    if (params.surface === "category") {
      const category = categories.find((candidate) => candidate.slug === params.slug);
      if (!category) return { view: null };
      const result = await storefront.products.page({ categoryId: category.id, ...window });
      return { view: view(result, { kind: "category", title: category.name, description: category.description, path: storefrontPath("category", { slug: category.slug }), active: category.slug }) };
    }
    if (params.surface !== "catalog") return { view: null };
    const result = await storefront.products.page(window);
    return { view: view(result, { kind: "catalog", title: context.content["nav.shop"] ?? "", description: context.content["collection.subtitle"] ?? null, path: storefrontPath("catalog"), active: null }) };
  },
});

export const pageMain = defineComponent({
  type: "page-main",
  component: PageMain,
  label: SECTION.pageMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["page"], insertable: false },
  fields: [
    { key: "showBreadcrumbs", kind: "boolean", label: FIELD.showBreadcrumbs, default: true },
    { key: "showHelp", kind: "boolean", label: FIELD.showHelp, default: true },
    schemeField(),
    styleField(sectionStyle("normal", "content")),
  ],
  load: async ({ storefront, reads, context }): Promise<{ page: StorePagePublic | null }> => {
    const slug = context.params?.slug ?? "";
    return { page: slug ? await reads.get(`page:${slug}`, () => storefront.pages.get(slug)) : null };
  },
});
