/**
 * What the store answered, as the SDK reads it: real product answers (a
 * product with sizes and two offers, one with quantity pricing) parsed by the
 * SDK's own schemas, and a store double that serves them the way the client does.
 */
import { ProductSchema, type LandingPage, type Product, type ProductList, type StoreConfig } from "@wocart/storefront";
import type { StoreClient } from "@wocart/storefront/server";
import shirtAnswer from "../fixtures/linen-shirt.json";
import toteAnswer from "../fixtures/canvas-tote.json";
import { buildStoreContext } from "../../src/lib/context";

export const shirt: Product = ProductSchema.parse(shirtAnswer);
const tote: Product = ProductSchema.parse(toteAnswer);
const asListed = ({ category: _category, variants: _variants, images: _images, quantityPricing: _pricing, offers: _offers, ...product }: Product): ProductList => ({ ...product, coverImage: null });
const catalog = [shirt, tote];

/** A published landing page selling the shirt, with two images and no layout of its own. */
export const landingPage: LandingPage = {
  id: "fixture-landing",
  slug: "lp-shirt",
  name: "بذلة قطنية — عرض",
  status: "published",
  imageGap: 12,
  metaTitle: null,
  metaDescription: null,
  publishedAt: "2026-10-01T00:00:00.000Z",
  images: [1, 2].map((position) => ({ id: `img-${position}`, key: `landing/shirt-${position}.webp`, url: `https://media.example.test/landing/shirt-${position}.webp`, width: 1080, height: 1350, altText: null, position })),
  product: shirt,
  document: null,
  tracking: { pixelId: null },
};

const pages = [{ id: "pg1", kind: "terms" as const, slug: "terms", locale: "ar", title: "الشروط", bodyHtml: "<p>نص الشروط.</p>", metaTitle: null, metaDescription: null }];

export function storeDouble(options: { empty?: boolean } = {}): StoreClient {
  const products = options.empty ? [] : catalog;
  return {
    products: {
      list: async () => products.map(asListed),
      page: async () => ({ items: products.map(asListed), hasNext: false, total: products.length }),
      get: async (handle: string) => products.find((product) => product.handle === handle) ?? null,
      reviews: { list: async () => ({ rows: [], total: 0 }) },
    },
    collections: { get: async (handle: string) => (options.empty ? null : { handle, title: "الأكثر مبيعًا", description: null }) },
    categories: { list: async () => (options.empty ? [] : [{ id: "c1", name: "ملابس", slug: "clothes", description: null, parentId: null, image: null, metaTitle: null, metaDescription: null, metaKeywords: null, position: 0, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }]) },
    menus: { get: async () => null },
    pageData: { get: async () => null },
    pages: {
      get: async (slug: string) => (options.empty ? null : (pages.find((page) => page.slug === slug) ?? null)),
      landing: async (slug: string) => (options.empty || slug !== landingPage.slug ? null : landingPage),
    },
  } as unknown as StoreClient;
}

/** A store as its server answers: Arabic first, French and English published, its basket and reviews on. */
export function testConfig(locale = "ar"): StoreConfig {
  return {
    id: "store_test",
    name: "متجر الاختبار",
    domain: null,
    logo: null,
    lang: "ar",
    locale,
    locales: [
      { code: "ar", nativeName: "العربية", direction: "rtl" },
      { code: "fr", nativeName: "Français", direction: "ltr" },
      { code: "en", nativeName: "English", direction: "ltr" },
    ],
    currency: "DZD",
    currencySymbol: "دج",
    metaTitle: null,
    metaDescription: null,
    ogImage: null,
    media: { kind: "direct", origin: "https://media.example.test" },
    reviewsEnabled: true,
    cartEnabled: true,
    freeShippingThreshold: null,
    contentOverrides: {},
    themeSettings: {},
    checkoutForm: { address: "optional", notes: "optional", email: "optional", deliveryOptions: { home: true, stopDesk: true }, customFields: [] },
    whatsapp: null,
    pixelId: null,
    pages: [{ id: "pg1", slug: "terms", title: "الشروط", kind: "terms", position: 1 }],
    contact: { phone: null, email: null, address: null },
    otpEnabled: false,
    turnstileEnabled: false,
    turnstileSiteKey: null,
  };
}

export const storeContext = (locale = "ar", client = storeDouble(), overrides: Partial<StoreConfig> = {}) => buildStoreContext({ ...testConfig(locale), ...overrides }, locale, "/", client);
