/**
 * Renders a page document through the SDK's reference renderer, the way a
 * storefront page does, for a shopper or in the editor's preview. Shared by
 * the contract and the editability tests.
 */
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { createReadCache } from "@wocart/theme/astro";
import type { StoreClient } from "@wocart/storefront/server";
import Sections from "../../src/components/surface/Sections.astro";
import { storeContext, storeDouble } from "./fixtures";

/** The route parameters each page renders with, as its route gives them. */
export const PARAMS: Record<string, Record<string, string>> = {
  product: { handle: "linen-shirt" },
  collection: { surface: "collection", handle: "best-sellers" },
  category: { surface: "category", slug: "clothes" },
  catalog: { surface: "catalog" },
  page: { slug: "terms" },
  "thank-you": { orderNumber: "ORD-20261031-0007", total: "4800" },
  landing: { slug: "lp-shirt", surface: "landing" },
};

export async function render(surface: string, document: unknown, options: { preview?: boolean; client?: StoreClient; locale?: string } = {}) {
  const container = await AstroContainer.create();
  const store = storeContext(options.locale ?? "ar", options.client ?? storeDouble());
  const issues: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => issues.push(args.join(" "));
  try {
    const html = await container.renderToString(Sections, {
      props: { surface, document, params: PARAMS[surface], reads: createReadCache(), preview: options.preview ?? false },
      locals: { store } as unknown as App.Locals,
    });
    return { html, issues };
  } finally {
    console.warn = warn;
  }
}
