/**
 * A landing page lives in the store's primary language only: it offers no
 * other language, in its menu or its alternate links. Every other page keeps
 * the store's languages. (The SDK sends `/fr/lp/…` to `/lp/…`; the
 * middleware test proves the theme is wired to it.)
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { buildStoreContext, pageLanguages } from "../../src/lib/context";
import { localeRouting } from "@wocart/storefront";
import { storeDouble, testConfig } from "./fixtures";

const config = testConfig("ar");
const routing = localeRouting(config);

describe("single-language pages", () => {
  it("offer no other language; every other page offers each published one", () => {
    expect(pageLanguages(config, routing, "/lp/summer-offer")).toEqual([]);
    expect(pageLanguages(config, routing, "/products/linen-shirt").map((language) => language.href)).toEqual(["/products/linen-shirt", "/fr/products/linen-shirt", "/en/products/linen-shirt"]);
    expect(pageLanguages({ ...config, locales: [config.locales[0]!] }, localeRouting({ ...config, locales: [config.locales[0]!] }), "/products/linen-shirt")).toEqual([]);
  });
});

describe("the layout", () => {
  async function render(pathname: string) {
    const container = await AstroContainer.create();
    const { default: StoreLayout } = await import("../../src/layouts/StoreLayout.astro");
    return container.renderToString(StoreLayout, {
      locals: { store: buildStoreContext(config, "ar", pathname, storeDouble()) } as unknown as App.Locals,
      request: new Request(`https://boutique.test${pathname}`),
    });
  }

  it("shows no language menu and no alternate languages on a landing page", async () => {
    const landing = await render("/lp/lp-shirt");
    expect(landing).not.toContain("data-locale-menu");
    expect(landing).not.toContain('hreflang="fr"');
    const product = await render("/products/linen-shirt");
    expect(product).toContain("data-locale-menu");
    expect(product).toContain('hreflang="fr"');
  });
});
