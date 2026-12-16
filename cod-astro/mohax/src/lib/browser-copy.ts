import { messageForms } from "@wocart/theme/messages";
import type { ContentKey } from "@/theme/content";

/**
 * The copy the browser scripts read, and the only copy a page embeds for them:
 * everything else renders on the server. A guard test fails when a script
 * reads a key missing here.
 */
export const BROWSER_COPY_KEYS = [
  "a11y.rating",
  "cart.added", "cart.blockedMissing", "cart.blockedOut", "cart.blockedUnlisted", "cart.count", "cart.decrease", "cart.deliveryAtCheckout",
  "cart.freeProgress", "cart.freeQualified", "cart.full", "cart.gift", "cart.increase", "cart.quantity", "cart.remove", "cart.validateFailed",
  "checkout.errorBody", "checkout.free", "checkout.gift", "checkout.invalidEmail", "checkout.invalidPhone", "checkout.loadingFee",
  "checkout.otpAttempts", "checkout.otpError", "checkout.otpExpired", "checkout.otpHint", "checkout.otpResend", "checkout.otpUnavailable",
  "checkout.otpVerified", "checkout.placing", "checkout.required", "checkout.unavailable",
  "common.inStock", "common.loading",
  "coupon.alreadyUsed", "coupon.applied", "coupon.appliedFreeShipping", "coupon.belowQuantity", "coupon.belowSubtotal",
  "coupon.deliveryAlreadyFree", "coupon.expired", "coupon.identifyFirst", "coupon.noEligibleProducts", "coupon.notEligible",
  "coupon.notFound", "coupon.notStarted", "coupon.offerApplied", "coupon.refused", "coupon.usedUp",
  "offer.piece", "offer.saving",
  "product.lowStock", "product.save", "product.soldOut",
  "reviews.openPhoto",
] as const satisfies readonly ContentKey[];

/** The review form's words, embedded on the form itself: only a page with reviews carries them. */
export const REVIEW_FORM_COPY = [
  "reviews.errorOrder", "reviews.errorOrderFormat", "reviews.errorNotDelivered", "reviews.errorRateLimited", "reviews.errorDuplicate", "reviews.errorFileType",
  "reviews.errorFileSize", "reviews.errorGeneric", "reviews.nothingLeft", "reviews.orderFound", "reviews.photosLimit", "reviews.voiceLimit",
  "reviews.sending", "reviews.notSent", "reviews.tooManyPhotos", "reviews.micDenied", "reviews.ratingRequired", "reviews.tooShort",
  "reviews.waitUploads", "reviews.thanksPublished", "reviews.thanksPending",
  "reviews.errorDisabled", "reviews.errorProduct", "reviews.errorGrant", "reviews.errorUploadMissing", "reviews.errorMediaLimit",
] as const satisfies readonly ContentKey[];

/** Each key with every plural form it has, so a count reads right in the browser too. */
export function browserCopy(content: Record<string, string>, keys: readonly string[] = BROWSER_COPY_KEYS): Record<string, string> {
  return Object.assign({}, ...keys.map((key) => messageForms(content, key)));
}
