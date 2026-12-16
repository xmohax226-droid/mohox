/**
 * The theme's middleware is the SDK's, wired to this theme's store: a page's
 * notFound() rewrites to /404 and the second run keeps the store and language
 * the page already had (a shopper on /fr/… reads a French 404); and a landing
 * page, which exists in the primary language only, is never served under a
 * language prefix.
 */
import { describe, expect, it, vi } from "vitest";
import type { APIContext, MiddlewareNext } from "astro";
import { storeContext, testConfig } from "./fixtures";

vi.mock("astro:env/server", () => ({ COD_SERVER_URL: "http://store.invalid", STORE_API_KEY: "test-key", WOCART_PREVIEW_KEY: undefined }));

const { onRequest } = await import("../../src/middleware");

describe("the middleware", () => {
  it("keeps the store a rewritten request already has, so a 404 stays in the shopper's language", async () => {
    const store = storeContext("fr");
    const context = { isPrerendered: false, url: new URL("https://boutique.test/404"), request: new Request("https://boutique.test/404"), locals: { store } };
    const next = vi.fn(async () => new Response("page"));
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await onRequest(context as unknown as APIContext, next as unknown as MiddlewareNext);
    expect(next).toHaveBeenCalledWith();
    expect(context.locals.store).toBe(store);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("sends a landing page asked for in another language to the primary one, its ad query kept", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => Response.json({ data: testConfig(new URL(String(input)).searchParams.get("locale") ?? "ar") }));
    const redirect = vi.fn((location: string, status: number) => new Response(null, { status, headers: { Location: location } }));
    const visit = async (path: string, method = "GET") => {
      const url = new URL(`https://boutique.test${path}`);
      const context = { isPrerendered: false, url, request: new Request(url, { method }), locals: {}, redirect };
      const next = vi.fn(async () => new Response("page"));
      await onRequest(context as unknown as APIContext, next as unknown as MiddlewareNext);
      return { next, locals: context.locals as { store?: { locale: string } } };
    };
    try {
      await visit("/fr/lp/summer-offer?fbclid=abc");
      expect(redirect).toHaveBeenCalledWith("/lp/summer-offer?fbclid=abc", 301);
      redirect.mockClear();
      const landing = await visit("/lp/summer-offer");
      expect(redirect).not.toHaveBeenCalled();
      expect(landing.locals.store?.locale).toBe("ar");
      const product = await visit("/fr/products/linen-shirt");
      expect(redirect).not.toHaveBeenCalled();
      expect(product.locals.store?.locale).toBe("fr");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
