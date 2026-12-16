/**
 * A landing page is composed like any page, each with its own document
 * (`lp:<id>`): the page's images in their saved order with the saved gap —
 * all, or ranges with sections between them — and its one order form, never
 * the product page. It may leave out the header and footer, and holds the
 * sections that help a shopper decide.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { isAreaShown, landingSurface, resolveSurfaceDocument } from "@wocart/theme";
import type { LandingPage, Review } from "@wocart/storefront";
import type { StoreClient } from "@wocart/storefront/server";
import { createReadCache } from "@wocart/theme/astro";
import Sections from "../../src/components/surface/Sections.astro";
import { theme } from "../../src/theme/theme";
import { shirt, storeContext, storeDouble } from "./fixtures";

const image = (id: string, position: number) => ({ id, key: `landing/${id}.webp`, url: `https://media.example.test/landing/${id}.webp`, width: 1080, height: 1350, altText: `alt ${id}`, position });

const landing = (overrides: Partial<LandingPage> = {}): LandingPage => ({
  id: "7f3a",
  slug: "lp-shirt",
  name: "Shirt ad",
  status: "published",
  imageGap: 24,
  metaTitle: null,
  metaDescription: null,
  publishedAt: "2026-10-01T00:00:00.000Z",
  images: [image("third", 3), image("first", 1), image("second", 2), image("fourth", 4)],
  product: shirt,
  document: null,
  tracking: { pixelId: null },
  ...overrides,
});

const own = (sections: unknown[], extra: Record<string, unknown> = {}) => ({ version: 1, surface: "lp:7f3a", sections, ...extra });

function client(page: LandingPage, reviews: Review[] = []): StoreClient {
  const double = storeDouble();
  return {
    ...double,
    pages: { ...(double as unknown as { pages: object }).pages, landing: async (slug: string) => (slug === page.slug ? page : null) },
    products: { ...double.products, reviews: { list: async () => ({ rows: reviews, total: reviews.length }) } },
  } as unknown as StoreClient;
}

async function render(page: LandingPage, options: { locale?: string; preview?: boolean; reviews?: Review[] } = {}) {
  const container = await AstroContainer.create();
  return container.renderToString(Sections, {
    props: { surface: landingSurface(page.id), document: page.document, params: { slug: page.slug, surface: "landing" }, reads: createReadCache(), preview: options.preview ?? false },
    locals: { store: storeContext(options.locale ?? "ar", client(page, options.reviews)) } as unknown as App.Locals,
  });
}

const PRODUCT_PAGE = {
  gallery: /class="gallery[\s_"]/,
  description: /class="(prose|accordion)/,
  related: /class="product-grid/,
  addToCart: /data-add-to-cart/,
};
const at = (html: string, id: string) => html.indexOf(`/landing/${id}.webp`);

describe("a landing page with no layout of its own", () => {
  for (const locale of ["ar", "fr", "en"]) {
    it(`is its images, then its order form, and none of the product page (${locale})`, async () => {
      const html = await render(landing(), { locale });
      for (const [part, marker] of Object.entries(PRODUCT_PAGE)) expect(html, part).not.toMatch(marker);
      expect(html.match(/<form[^>]*data-order-form/g)).toHaveLength(1);
      expect(html).toMatch(/name="landingPageSlug" value="lp-shirt"/);
      const order = ["first", "second", "third", "fourth"].map((id) => at(html, id));
      expect(order.every((index) => index > 0)).toBe(true);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(order[3]).toBeLessThan(html.indexOf("data-order-form"));
    });
  }

  it("puts the page's saved gap between its images, whatever it is", async () => {
    for (const gap of [0, 17, 64]) expect(await render(landing({ imageGap: gap }))).toContain(`--landing-gap:${gap}px`);
  });

  it("shows the header and footer, until a page leaves them out", () => {
    const start = resolveSurfaceDocument(theme, "lp:7f3a", null).page;
    expect(["header", "footer"].map((key) => isAreaShown(theme, start, key))).toEqual([true, true]);
    const bare = resolveSurfaceDocument(theme, "lp:7f3a", own([{ id: "order", type: "landing-order" }], { hiddenAreas: ["header", "footer"] })).page;
    expect(["header", "footer"].map((key) => isAreaShown(theme, bare, key))).toEqual([false, false]);
  });
});

describe("a landing page's own layout", () => {
  it("splits the images into ranges with sections between them", async () => {
    const html = await render(
      landing({
        document: own([
          { id: "top", type: "landing-images", props: { first: 1, count: 2 } },
          { id: "steps", type: "steps" },
          { id: "rest", type: "landing-images", props: { first: 3 } },
          { id: "order", type: "landing-order" },
        ]),
      }),
    );
    const steps = html.indexOf('class="steps"');
    expect(at(html, "second")).toBeLessThan(steps);
    expect(steps).toBeLessThan(at(html, "third"));
    expect(html.match(/landing\/first\.webp/g)?.length).toBe(html.match(/landing\/fourth\.webp/g)?.length);
    expect(at(html, "fourth")).toBeLessThan(html.indexOf("data-order-form"));
  });

  it("always keeps its order form, even when its document lost it", async () => {
    const html = await render(landing({ document: own([{ id: "faq", type: "faq", props: { items: [{ id: "q", props: { question: { ar: "سؤال؟" } } }] } }]) }));
    expect(html.match(/<form[^>]*data-order-form/g)).toHaveLength(1);
  });

  it("shows the reviews of the product it sells, without the write button when the merchant hides it", async () => {
    const review: Review = { id: "r1", customerName: "أمينة", rating: 5, title: null, body: "قماش ناعم ومقاس مضبوط.", createdAt: "2026-10-20T10:00:00.000Z", verified: true, media: [] };
    const html = await render(landing({ document: own([{ id: "reviews", type: "product-reviews", props: { showForm: false } }, { id: "order", type: "landing-order" }]) }), { reviews: [review] });
    expect(html).toContain("قماش ناعم ومقاس مضبوط.");
    expect(html).not.toContain("data-review-open");
  });

  it("counts the offer down to the merchant's end, left to right, and shows nothing once it ended", async () => {
    const ahead = await render(landing({ document: own([{ id: "cd", type: "countdown", props: { mode: "date", endsOn: "2099-01-01" } }, { id: "order", type: "landing-order" }]) }));
    expect(ahead).toMatch(/data-countdown="2099-01-01"/);
    expect(ahead).toMatch(/class="countdown__clock" dir="ltr"/);
    const ended = landing({ document: own([{ id: "cd", type: "countdown", props: { mode: "date", endsOn: "2020-01-01" } }, { id: "order", type: "landing-order" }]) });
    expect(await render(ended)).not.toContain("data-countdown");
    expect(await render(ended, { preview: true })).toContain("editor-placeholder");
  });

  it("names its product and price for a page whose images do not", async () => {
    const html = await render(landing({ document: own([{ id: "name", type: "landing-product" }, { id: "order", type: "landing-order" }]) }));
    expect(html).toMatch(/<h1 class="landing-product__name">قميص كتان<\/h1>/);
  });
});

describe("the landing route", () => {
  const route = readFileSync(new URL("../../src/pages/lp/[slug].astro", import.meta.url), "utf8");

  it("renders the page's own document by its id, never the product template", () => {
    expect(route).toMatch(/landingSurface\(landing\.id\)/);
    expect(route).toMatch(/resolveSurfaceDocument\(theme, surface, landing\.document/);
    expect(route).not.toMatch(/pageData\.get|surface="product"/);
  });

  it("shares its first picture, names its own pixel, and leaves out the areas the page hides", () => {
    expect(route).toMatch(/ogImage=\{imageUrl\(cover\?\.url/);
    expect(route).toMatch(/tracking=\{\{ landing \}\}/);
    expect(route).toMatch(/header=\{isAreaShown\(theme, page, "header"\)\}/);
    expect(route).toMatch(/footer=\{isAreaShown\(theme, page, "footer"\)\}/);
  });
});
