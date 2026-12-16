import type { Product } from "@wocart/storefront";

/**
 * What the product script needs of a product, and nothing more: a page embeds
 * this, never the whole record with its description and SEO fields.
 */
export type BrowserProduct = Pick<
  Product,
  "id" | "name" | "price" | "compareAtPrice" | "trackInventory" | "inventory" | "lowStockThreshold" | "hasVariants" | "variantOptions" | "variants" | "offers" | "quantityPricing"
> & { images: { id: string; src: string }[] };

export function browserProduct(product: Product): BrowserProduct {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    trackInventory: product.trackInventory,
    inventory: product.inventory,
    lowStockThreshold: product.lowStockThreshold,
    hasVariants: product.hasVariants,
    variantOptions: product.variantOptions,
    variants: product.variants,
    offers: product.offers,
    quantityPricing: product.quantityPricing,
    images: [...product.images].sort((a, b) => a.position - b.position).map((image) => ({ id: image.id, src: image.url })),
  };
}

/** The variant's options as one line ("Blue · 6 months"), leaving out the single-option placeholder. */
export function variantLabel(variations: Readonly<Record<string, string>> | undefined): string {
  return Object.values(variations ?? {}).filter((value) => value !== "Default Title").join(" · ");
}

/** A product's options a shopper chooses between: every option with more than the placeholder value. */
export function choosableOptions(product: Pick<Product, "variantOptions">) {
  return (product.variantOptions ?? []).filter((option) => !(option.values.length === 1 && option.values[0]?.value === "Default Title"));
}
