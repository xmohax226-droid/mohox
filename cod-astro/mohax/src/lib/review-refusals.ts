import type { ReviewRefusalCode } from "@wocart/storefront";
import type { ContentKey } from "@/theme/content";

/** The step of the review form a refusal came from: the same code can mean another thing at another step. */
export type ReviewStep = "find" | "upload" | "submit";

/** The words for every refusal code the platform names. */
const WORDS: Record<ReviewRefusalCode, ContentKey> = {
  VALIDATION_FAILED: "reviews.errorOrderFormat",
  ORDER_NOT_FOUND: "reviews.errorOrder",
  REVIEWS_DISABLED: "reviews.errorDisabled",
  REVIEW_ORDER_NOT_DELIVERED: "reviews.errorNotDelivered",
  REVIEW_RATE_LIMITED: "reviews.errorRateLimited",
  ORDER_ALREADY_REVIEWED: "reviews.errorDuplicate",
  PRODUCT_NOT_IN_ORDER: "reviews.errorProduct",
  REVIEW_UPLOAD_GRANT_INVALID: "reviews.errorGrant",
  REVIEW_UPLOAD_NOT_FOUND: "reviews.errorUploadMissing",
  REVIEW_MEDIA_LIMIT: "reviews.errorMediaLimit",
  INVALID_FILE_TYPE: "reviews.errorFileType",
  FILE_TOO_LARGE: "reviews.errorFileSize",
};

/**
 * What a refusal says to the shopper. A malformed review is refused as
 * `VALIDATION_FAILED` at submit, where it means the text is too short; a code
 * this theme does not know, or no answer at all, reads the general sentence.
 */
export function reviewRefusalWords(code: string | null, step: ReviewStep): ContentKey {
  if (code === "VALIDATION_FAILED" && step === "submit") return "reviews.tooShort";
  return code !== null && Object.hasOwn(WORDS, code) ? WORDS[code as ReviewRefusalCode] : "reviews.errorGeneric";
}
