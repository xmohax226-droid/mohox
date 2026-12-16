/**
 * The offer tiles the shopper chooses between: what the SDK prices, laid out
 * in the order and with the flags the product page shows.
 */
import { describe, expect, it } from "vitest";
import type { Offer, QuantityPricing } from "@wocart/storefront";
import { offerTiles } from "../../src/lib/offer-tiles";

const offer = (over: Partial<Offer>): Offer => ({
  id: "o1",
  name: "Offer",
  discountType: "free",
  triggerQuantity: 2,
  triggerVariantId: null,
  rewardQuantity: 1,
  rewardProductId: "p-gift",
  rewardProductName: "Bib",
  rewardVariantId: null,
  rewardVariantLabel: null,
  rewardUnitPrice: 1200,
  ...over,
});
const pricing = (tiers: QuantityPricing["tiers"], over: Partial<QuantityPricing> = {}): QuantityPricing => ({ offerId: "qp", name: "Quantity", triggerVariantId: null, tiers, ...over });

describe("offer tiles", () => {
  it("are none for a product without offers: the page shows a quantity stepper", () => {
    expect(offerTiles({ offers: [], quantityPricing: null }, 2400, null)).toEqual([]);
  });

  it("start with one piece at the catalog price, then each offer by its quantity", () => {
    const tiles = offerTiles({ offers: [offer({ id: "ship", discountType: "free_shipping", triggerQuantity: 3, rewardQuantity: 0, rewardProductId: null }), offer({ id: "gift" })], quantityPricing: null }, 2400, 2900);
    expect(tiles.map((tile) => [tile.kind, tile.quantity, tile.offerId])).toEqual([
      ["single", 1, ""],
      ["free", 2, "gift"],
      ["free_shipping", 3, "ship"],
    ]);
    expect(tiles[0]).toMatchObject({ price: 2400, compare: 2900, saving: 0 });
  });

  it("price a gift offer by the SDK: the pieces paid, the gift's worth saved, the gift named", () => {
    const [, gift] = offerTiles({ offers: [offer({})], quantityPricing: null }, 2400, null);
    expect(gift).toMatchObject({ price: 4800, saving: 1200, freeShipping: false, reward: { quantity: 1, productName: "Bib", variantLabel: null } });
  });

  it("mark free delivery, which saves nothing on the pieces", () => {
    const [, ship] = offerTiles({ offers: [offer({ discountType: "free_shipping", rewardQuantity: 0, rewardProductId: null })], quantityPricing: null }, 2400, null);
    expect(ship).toMatchObject({ freeShipping: true, saving: 0, reward: null });
  });

  it("show quantity pricing as fixed-price tiles, with the price of one piece and what each saves", () => {
    const tiles = offerTiles({ offers: [], quantityPricing: pricing([{ quantity: 3, price: 2100, freeShipping: true }, { quantity: 2, price: 1600, freeShipping: false }]) }, 900, null);
    expect(tiles.map((tile) => [tile.kind, tile.quantity, tile.price, tile.perUnit, tile.saving, tile.fixedPrice, tile.offerId])).toEqual([
      ["single", 1, 900, null, 0, false, ""],
      ["tier", 2, 1600, 800, 200, true, "qp"],
      ["tier", 3, 2100, 700, 600, true, "qp"],
    ]);
    expect(tiles[2]).toMatchObject({ freeShipping: true, compare: 2700 });
  });

  it("let a tier for one piece stand in for the catalog price", () => {
    const tiles = offerTiles({ offers: [], quantityPricing: pricing([{ quantity: 1, price: 850, freeShipping: false }, { quantity: 2, price: 1500, freeShipping: false }]) }, 900, null);
    expect(tiles.map((tile) => tile.kind)).toEqual(["tier", "tier"]);
  });

  it("flag one tile only, the one that saves the most money", () => {
    const tiles = offerTiles({ offers: [offer({ id: "a" }), offer({ id: "b", triggerQuantity: 3, rewardQuantity: 2 })], quantityPricing: null }, 2400, null);
    expect(tiles.filter((tile) => tile.best).map((tile) => tile.offerId)).toEqual(["b"]);
    expect(offerTiles({ offers: [offer({ discountType: "free_shipping", rewardQuantity: 0, rewardProductId: null })], quantityPricing: null }, 2400, null).some((tile) => tile.best)).toBe(false);
  });

  it("keep the variant an offer is tied to, so the page shows it only for that variant", () => {
    const [, tied] = offerTiles({ offers: [offer({ triggerVariantId: "v-blue" })], quantityPricing: null }, 2400, null);
    expect(tied?.variantId).toBe("v-blue");
  });
});
