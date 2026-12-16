/** Products of one collection, as a grid or a row that scrolls. */
import { defineComponent } from "@wocart/theme";
import type { ProductList } from "@wocart/storefront";
import ProductGrid from "@/components/sections/ProductGrid.astro";
import { alignField, headingFields, schemeField, styleField } from "../fields";
import { FIELD, GROUP, OPTION, SECTION, HELP } from "../labels";
import { ANYWHERE, columnsField, l } from "./shared";

export const productGrid = defineComponent({
  type: "product-grid",
  component: ProductGrid,
  label: SECTION.productGrid,
  group: GROUP.products,
  placement: "section",
  capabilities: ANYWHERE,
  fields: [
    ...headingFields("home.products"),
    alignField,
    { key: "collection", kind: "collection", label: FIELD.collection, default: "best-sellers" },
    { key: "limit", kind: "number", label: FIELD.limit, description: HELP.productsShown, default: 8, min: 2, max: 24, step: 1, display: "slider" },
    columnsField,
    {
      key: "layout",
      kind: "select",
      label: FIELD.layout, description: HELP.gridLayout,
      options: ["grid", "carousel"],
      optionLabels: { grid: OPTION.grid, carousel: OPTION.carousel },
      default: "grid",
      display: "segmented",
    },
    { key: "showViewAll", kind: "boolean", label: FIELD.showViewAll, default: true },
    schemeField(),
    styleField(),
  ],
  load: async ({ storefront, props, reads }): Promise<{ products: ProductList[] }> => ({
    products: await reads.get(`products:${props.collection}:${props.limit}`, () => storefront.products.list({ collection: props.collection, limit: props.limit })),
  }),
  presets: [
    { key: "new-arrivals", label: l("وصل حديثًا", "Nouveautés", "New arrivals"), props: { collection: "new-arrivals", layout: "carousel", title: { ar: "وصل", fr: "Nouveautés", en: "New" }, accent: { ar: "حديثًا", fr: "du moment", en: "arrivals" } } },
    { key: "featured", label: l("منتجات مختارة", "Sélection", "Featured picks"), props: { collection: "featured", limit: 4 } },
  ],
});
