import { isInputError } from "astro:actions";
import { orderPlacementOf, thankYouHref, type CouponRefusal, type OrderPlacement } from "@wocart/storefront";
import type { StoreContext } from "./context";
import type { TFunction } from "./i18n";

export interface PlaceOrderOutcome {
  /** Where a placed order sends the shopper; null otherwise. */
  redirect: string | null;
  /** One shopper sentence per refused field, keyed by the field's name. */
  fieldErrors: Record<string, string>;
  /** Why the order was not placed, in the store's words; empty when the code box says why. */
  notice: string;
  couponRefusal: CouponRefusal | null;
}

/** How an order number looks, shown where a shopper types one. */
export const ORDER_EXAMPLE = "ORD-20261023-0042";

const NOT_POSTED: PlaceOrderOutcome = { redirect: null, fieldErrors: {}, notice: "", couponRefusal: null };

type Refusal = Exclude<OrderPlacement, { status: "placed" }>;

/** Each refusal in the store's words; the server's own text is for the merchant. */
function refusalNotice(refusal: Refusal, t: TFunction): string {
  switch (refusal.status) {
    case "coupon-refused":
      return "";
    case "out-of-stock":
      return refusal.productName ? t("checkout.outOfStockNamed", { product: refusal.productName }) : t("checkout.outOfStock");
    case "product-unavailable":
      return refusal.productName ? t("checkout.productUnavailableNamed", { product: refusal.productName }) : t("checkout.productUnavailable");
    case "delivery-unavailable":
      return t("checkout.unavailable");
    case "bot-check-failed":
      return t("checkout.botCheckFailed");
    case "phone-not-verified":
      return t("checkout.phoneNotVerified");
    case "invalid-fields":
      return t("checkout.fixFields");
    case "failed":
      return refusal.reference ? t("checkout.failedReference", { reference: refusal.reference }) : t("checkout.failed");
  }
}

/**
 * The one place the order form's last post becomes page behaviour, for the
 * product form, the landing page and the basket checkout alike.
 */
export function readPlaceOrderOutcome(
  result: { data?: unknown; error?: unknown } | undefined,
  store: StoreContext,
  t: TFunction,
): PlaceOrderOutcome {
  const placement = orderPlacementOf(result, isInputError);
  if (!placement) return NOT_POSTED;
  if (placement.status === "placed") return { ...NOT_POSTED, redirect: thankYouHref(placement.order, store) };
  return {
    redirect: null,
    fieldErrors:
      placement.status === "invalid-fields"
        ? Object.fromEntries(Object.entries(placement.fields).map(([name, problem]) => [name, t(problem === "choose" ? "checkout.required" : "checkout.invalidField")]))
        : {},
    notice: refusalNotice(placement, t),
    couponRefusal: placement.status === "coupon-refused" ? placement.couponRefusal : null,
  };
}
