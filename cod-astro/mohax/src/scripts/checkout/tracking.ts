/**
 * That checking out began (`storefrontTracking`, once per page): a product's
 * form when the shopper first reaches it, the basket's with each fresh quote.
 * What the shopper leaves unfinished is recorded by the SDK's door
 * (`bindCheckoutForm`), not here.
 */
import { storefrontTracking, type CartValidation } from "@wocart/storefront";
import type { CheckoutForm, Cleanup } from "./form";

export interface Tracking {
  /** A fresh quote: a basket's InitiateCheckout carries its subtotal. */
  quoted(quote: CartValidation): void;
  stop: Cleanup;
}

export function bindTracking({ form, mode, basket, read }: CheckoutForm): Tracking {
  function productInitiate() {
    if (mode !== "direct" || !read("productId")) return;
    const price = Number(read("pricePerUnit")) || 0;
    storefrontTracking().checkoutStarted({ lines: [{ productId: read("productId"), quantity: 1, unitPrice: price }], value: price });
  }

  form.addEventListener("input", productInitiate);
  form.addEventListener("focusin", productInitiate);

  return {
    quoted(quote) {
      if (mode !== "basket" || !basket) return;
      storefrontTracking().checkoutStarted({ lines: basket.getLines(), value: quote.subtotal });
    },
    stop() {
      form.removeEventListener("input", productInitiate);
      form.removeEventListener("focusin", productInitiate);
    },
  };
}
