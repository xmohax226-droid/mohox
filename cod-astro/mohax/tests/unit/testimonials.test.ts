/**
 * The testimonials section shows what shoppers wrote — real reviews read
 * through the SDK, never words a merchant types in — and is not there when
 * the store has none or turned reviews off.
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import type { Review } from "@wocart/storefront";
import type { StoreClient } from "@wocart/storefront/server";
import { createReadCache } from "@wocart/theme/astro";
import Sections from "../../src/components/surface/Sections.astro";
import { storeContext, storeDouble } from "./fixtures";

const review = (id: string, rating: number, body: string, createdAt: string): Review => ({ id, customerName: `زبون ${id}`, rating, title: null, body, createdAt, verified: true, media: [] });
const ROWS = [
  review("r1", 5, "قماش ناعم ومقاس مضبوط.", "2026-10-20T10:00:00.000Z"),
  review("r2", 3, "مقبول.", "2026-10-22T10:00:00.000Z"),
  review("r3", 4, "وصلت بسرعة.", "2026-10-25T10:00:00.000Z"),
];

function client(rows: Review[]): StoreClient {
  const double = storeDouble();
  return { ...double, products: { ...double.products, reviews: { list: async () => ({ rows, total: rows.length }) } } } as unknown as StoreClient;
}

async function render(rows: Review[], options: { reviewsEnabled?: boolean; props?: Record<string, unknown> } = {}) {
  const container = await AstroContainer.create();
  const document = { version: 1, surface: "home", sections: [{ id: "t", type: "testimonials", props: options.props ?? {} }] };
  return container.renderToString(Sections, {
    props: { surface: "home", document, params: {}, reads: createReadCache(), preview: false },
    locals: { store: storeContext("ar", client(rows), { reviewsEnabled: options.reviewsEnabled ?? true }) } as unknown as App.Locals,
  });
}

describe("the testimonials section", () => {
  it("shows the store's reviews at or above the lowest rating, newest first, each linking its product", async () => {
    const html = await render(ROWS);
    expect(html.indexOf("وصلت بسرعة.")).toBeGreaterThan(0);
    expect(html.indexOf("وصلت بسرعة.")).toBeLessThan(html.indexOf("قماش ناعم ومقاس مضبوط."));
    expect(html).not.toContain("مقبول.");
    expect(html).toMatch(/class="testimonial__product" href="\/products\/linen-shirt"/);
  });

  it("lets the merchant show lower ratings too", async () => {
    expect(await render(ROWS, { props: { minRating: 3 } })).toContain("مقبول.");
  });

  it("is not there without reviews, or with reviews turned off", async () => {
    expect(await render([])).not.toContain("testimonial");
    expect(await render(ROWS, { reviewsEnabled: false })).not.toContain("testimonial");
  });
});
