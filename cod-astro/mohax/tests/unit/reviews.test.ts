import { describe, expect, it } from "vitest";
import { REVIEW_REFUSAL_CODES } from "@wocart/storefront";
import { REVIEW_FORM_COPY } from "../../src/lib/browser-copy";
import { reviewRefusalWords } from "../../src/lib/review-refusals";
import { content } from "../../src/theme/content";

describe("what a review refusal says", () => {
  it("words every code the platform names, in every language, each its own way, and embeds the words in the form", () => {
    const keys = REVIEW_REFUSAL_CODES.map((code) => reviewRefusalWords(code, "find"));
    expect(keys).not.toContain("reviews.errorGeneric");
    expect(new Set(keys).size).toBe(REVIEW_REFUSAL_CODES.length);
    for (const key of keys) {
      expect(REVIEW_FORM_COPY).toContain(key);
      for (const locale of ["ar", "fr", "en"] as const) expect(content[locale][key], `${locale} ${key}`).toBeTruthy();
    }
  });

  it("reads a malformed review at submit as text too short, and anything unknown or unanswered as the general sentence", () => {
    expect(reviewRefusalWords("VALIDATION_FAILED", "submit")).toBe("reviews.tooShort");
    expect(reviewRefusalWords("VALIDATION_FAILED", "find")).toBe("reviews.errorOrderFormat");
    expect(reviewRefusalWords("A_CODE_FROM_A_NEWER_SERVER", "upload")).toBe("reviews.errorGeneric");
    expect(reviewRefusalWords(null, "submit")).toBe("reviews.errorGeneric");
    expect(reviewRefusalWords("hasOwnProperty", "find")).toBe("reviews.errorGeneric");
  });
});
