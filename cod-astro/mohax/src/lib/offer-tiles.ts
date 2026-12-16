import { getOfferTierView, getQuantityTierViews, type Product } from "@wocart/storefront";

/**
 * The choices a product's offers give the shopper, as tiles: one piece at
 * the catalog price, each quantity-pricing tier, and each offer the merchant
 * set in the dashboard — buy X get Y free, buy X and delivery is free. The
 * SDK prices each tile; the server's quote prices the order. A tile tied to a
 * variant shows only while that variant is chosen.
 */
export interface OfferTile {
  key: string;
  kind: "single" | "tier" | "free" | "free_shipping";
  quantity: number;
  /** The offer the order names when this tile is chosen; "" for one piece at the catalog price. */
  offerId: string;
  /** The variant the tile is tied to, or null for any. */
  variantId: string | null;
  name: string;
  /** What the tile's pieces cost, at the chosen variant's price unless a tier fixes it. */
  price: number;
  /** A tier's own price stays the same whatever variant is chosen. */
  fixedPrice: boolean;
  /** The crossed-out price, when there is one. */
  compare: number | null;
  /** What one piece costs within a quantity tier; null for the other tiles. */
  perUnit: number | null;
  /** What the tile saves the shopper, gifts included; 0 for none. */
  saving: number;
  freeShipping: boolean;
  reward: { quantity: number; productName: string; variantLabel: string | null } | null;
  /** The tile that saves the most; at most one. */
  best: boolean;
}

type OfferProduct = Pick<Product, "offers" | "quantityPricing">;

export function offerTiles(product: OfferProduct, unitPrice: number, comparePrice: number | null): OfferTile[] {
  const pricing = product.quantityPricing;
  if (product.offers.length === 0 && !pricing) return [];

  const tiers: OfferTile[] = pricing
    ? getQuantityTierViews(pricing, unitPrice).map((tier) => ({
        key: `tier-${tier.quantity}`,
        kind: "tier",
        quantity: tier.quantity,
        offerId: pricing.offerId,
        variantId: pricing.triggerVariantId,
        name: pricing.name,
        price: tier.price,
        fixedPrice: true,
        perUnit: tier.perUnit,
        compare: tier.savingsAmount > 0 ? unitPrice * tier.quantity : null,
        saving: tier.savingsAmount,
        freeShipping: tier.freeShipping,
        reward: null,
        best: false,
      }))
    : [];

  const offers: OfferTile[] = product.offers.map((offer) => {
    const view = getOfferTierView(offer, unitPrice, comparePrice);
    return {
      key: `offer-${offer.id}`,
      kind: offer.discountType,
      quantity: offer.triggerQuantity,
      offerId: offer.id,
      variantId: offer.triggerVariantId,
      name: offer.name,
      price: view.price,
      fixedPrice: false,
      perUnit: null,
      compare: view.comparePrice !== null && view.comparePrice > view.price ? view.comparePrice : null,
      saving: view.savingsAmount,
      freeShipping: view.isFreeShipping,
      reward: view.isFreeShipping ? null : { quantity: offer.rewardQuantity, productName: offer.rewardProductName, variantLabel: offer.rewardVariantLabel },
      best: false,
    };
  });

  const single: OfferTile[] = tiers.some((tier) => tier.quantity === 1)
    ? []
    : [
        {
          key: "single",
          kind: "single",
          quantity: 1,
          offerId: "",
          variantId: null,
          name: "",
          price: unitPrice,
          fixedPrice: false,
          perUnit: null,
          compare: comparePrice !== null && comparePrice > unitPrice ? comparePrice : null,
          saving: 0,
          freeShipping: false,
          reward: null,
          best: false,
        },
      ];

  const tiles = [...single, ...[...tiers, ...offers].sort((a, b) => a.quantity - b.quantity)];
  // The flag is earned by the numbers: the tile that saves the most money.
  const best = tiles.reduce<OfferTile | null>((top, tile) => (tile.saving > (top?.saving ?? 0) ? tile : top), null);
  return tiles.map((tile) => (tile === best ? { ...tile, best: true } : tile));
}
