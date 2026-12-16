/** One product, large, with its order button: a product page's essentials on any page. */
import { defineComponent } from "@wocart/theme";
import type { Product } from "@wocart/storefront";
import FeaturedProduct from "@/components/sections/FeaturedProduct.astro";
import { schemeField, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { ANYWHERE } from "./shared";

export const featuredProduct = defineComponent({
  type: "featured-product",
  component: FeaturedProduct,
  label: SECTION.featuredProduct,
  group: GROUP.products,
  placement: "section",
  capabilities: ANYWHERE,
  fields: [
    { key: "product", kind: "product", label: FIELD.product },
    { key: "title", kind: "text", label: FIELD.title, contentKey: "home.featured.title" },
    { key: "accent", kind: "text", label: FIELD.accent, contentKey: "home.featured.accent" },
    schemeField(),
    styleField(),
  ],
  // Without a chosen product the section shows the store's first featured
  // one, else its first product, so a new store's page is never missing it.
  presets: [
    {
      key: "spotlight",
      label: { ar: "قطعة الأسبوع", fr: "Pièce de la semaine", en: "Piece of the week" },
      props: {
        title: { ar: "قطعة", fr: "Pièce", en: "Piece" },
        accent: { ar: "الأسبوع", fr: "de la semaine", en: "of the week" },
      },
    },
  ],
  load: async ({ storefront, props, reads }): Promise<{ product: Product | null }> => {
    const handle =
      props.product ||
      (await reads.get("products:featured:1", () => storefront.products.list({ collection: "featured", limit: 1 })))[0]?.handle ||
      (await reads.get("products:any:1", () => storefront.products.list({ limit: 1 })))[0]?.handle;
    return { product: handle ? await reads.get(`product:${handle}`, () => storefront.products.get(handle)) : null };
  },
});
