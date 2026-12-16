/** The store's own best reviews, newest first: never invented quotes. */
import { defineComponent } from "@wocart/theme";
import { localeRouting, localizeHref, storefrontPath, type Review } from "@wocart/storefront";
import Testimonials from "@/components/sections/Testimonials.astro";
import { alignField, headingFields, schemeField, styleField } from "../fields";
import { FIELD, GROUP, SECTION, HELP } from "../labels";
import { WITH_LANDING } from "./shared";

/** A shopper's review on a page, with the product it is about. */
export interface TestimonialReview {
  review: Review;
  product: { name: string; href: string };
}

export const testimonials = defineComponent({
  type: "testimonials",
  component: Testimonials,
  label: SECTION.testimonials,
  group: GROUP.content,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    ...headingFields("home.testimonials"),
    alignField,
    { key: "limit", kind: "number", label: FIELD.reviewsShown, description: HELP.reviewsShown, default: 6, min: 3, max: 9, step: 1, display: "slider" },
    { key: "minRating", kind: "number", label: FIELD.minRating, description: HELP.minRating, default: 4, min: 1, max: 5, step: 1, display: "slider" },
    schemeField(),
    styleField(),
  ],
  presets: [
    {
      key: "top-rated",
      label: { ar: "الأعلى تقييماً", fr: "Les mieux notés", en: "Top rated" },
      props: {
        title: { ar: "الأعلى", fr: "Les mieux", en: "Top" },
        accent: { ar: "تقييماً", fr: "notés", en: "rated" },
        minRating: 5,
        limit: 3,
      },
    },
  ],
  load: async ({ storefront, context, props, reads }): Promise<{ reviews: TestimonialReview[] }> => {
    if (!context.store.reviewsEnabled) return { reviews: [] };
    const limit = props.limit ?? 6;
    const minRating = props.minRating ?? 4;
    const products = await reads.get("products:all", () => storefront.products.list());
    const reviewed = products
      .filter((product) => (product.reviewStats?.reviewCount ?? 0) > 0)
      .sort((a, b) => (b.reviewStats?.reviewCount ?? 0) - (a.reviewStats?.reviewCount ?? 0))
      .slice(0, limit);
    const pages = await Promise.all(reviewed.map((product) => reads.get(`reviews:${product.id}:3`, () => storefront.products.reviews.list(product.id, { limit: 3 }))));
    const routing = localeRouting(context.store);
    const reviews = pages
      .flatMap((page, index) => page.rows.map((review) => ({ review, product: reviewed[index]! })))
      .filter(({ review }) => review.rating >= minRating && review.body.trim().length > 0)
      .sort((a, b) => b.review.createdAt.localeCompare(a.review.createdAt))
      .slice(0, limit)
      .map(({ review, product }) => ({ review, product: { name: product.name, href: localizeHref(storefrontPath("product", { handle: product.handle }), context.locale, routing) } }));
    return { reviews };
  },
});
