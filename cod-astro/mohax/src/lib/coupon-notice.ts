import { couponRefusalTone, type COUPON_REFUSAL_REASONS, type CouponOutcome, type CouponRefusal } from "@wocart/storefront";
import type { ContentKey } from "@/theme/content";

/**
 * What the shopper reads about the code they typed — for the live quote in the
 * browser and for an order the server refused for its code. The answer is the
 * platform's; this only words it. A reason this theme does not know yet reads
 * the general refusal.
 */
interface CouponNotice {
  /** `hint`: the code is good, but this basket does not meet it yet. */
  tone: "applied" | "refused" | "hint";
  text: string;
}

type Translate = (key: ContentKey, values?: Record<string, string | number>) => string;

/** The words for every reason the platform names; a newer reason reads the general refusal. */
export const REASON_KEY: Record<(typeof COUPON_REFUSAL_REASONS)[number], ContentKey> = {
  not_found: "coupon.notFound",
  not_started: "coupon.notStarted",
  expired: "coupon.expired",
  used_up: "coupon.usedUp",
  identify_first: "coupon.identifyFirst",
  not_eligible: "coupon.notEligible",
  already_used: "coupon.alreadyUsed",
  no_eligible_products: "coupon.noEligibleProducts",
  offer_applied: "coupon.offerApplied",
  below_minimum_subtotal: "coupon.belowSubtotal",
  below_minimum_quantity: "coupon.belowQuantity",
  delivery_already_free: "coupon.deliveryAlreadyFree",
};

export function couponNotice(
  answer: CouponOutcome | ({ applied: false } & CouponRefusal),
  t: Translate,
  money: (amount: number) => string,
): CouponNotice {
  if (answer.applied) {
    return { tone: "applied", text: answer.freeShipping ? t("coupon.appliedFreeShipping") : t("coupon.applied", { amount: money(answer.discount) }) };
  }
  const key = (REASON_KEY as Record<string, ContentKey>)[answer.reason] ?? "coupon.refused";
  return {
    tone: couponRefusalTone(answer.reason),
    text: t(key, { amount: money(answer.shortBy ?? 0) }),
  };
}
