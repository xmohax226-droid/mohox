/**
 * What Wocart Studio needs from this theme, checked with real Ed25519 keys
 * the way Studio signs them: the manifest it reads, the preview it frames and
 * the revalidation a publish sends. A token for another store, another theme
 * or the other use is refused; a deployment without the key answers 404.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { APIContext, MiddlewareNext } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { THEME_KEY, THEME_VERSION } from "../../src/theme/key";
import { storeContext, testConfig } from "./fixtures";

const env = vi.hoisted(() => ({ WOCART_PREVIEW_KEY: undefined as string | undefined }));
vi.mock("astro:env/server", () => ({
  COD_SERVER_URL: "http://localhost:8787",
  STORE_API_KEY: "test-key",
  get WOCART_PREVIEW_KEY() {
    return env.WOCART_PREVIEW_KEY;
  },
}));

const revalidate = await import("../../src/pages/wocart-revalidate");
const manifestRoute = await import("../../src/pages/wocart-theme.json");
const { onRequest } = await import("../../src/middleware");
const { default: PreviewPage } = await import("../../src/pages/wocart-preview.astro");

const STORE = "https://boutique.test";
const EDITOR = "https://studio.example.test";
let privateKey: CryptoKey;

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encodeJson = (value: unknown) => b64url(new TextEncoder().encode(JSON.stringify(value)));
async function sign(payload: Record<string, unknown>) {
  const head = encodeJson({ alg: "EdDSA", typ: "JWT" });
  const body = encodeJson(payload);
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, privateKey, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(signature)}`;
}
const now = () => Math.floor(Date.now() / 1000);
const previewPass = (over: Record<string, unknown> = {}) => ({ aud: STORE, theme: THEME_KEY, editor: EDITOR, iat: now(), exp: now() + 600, ...over });
const revalidation = (over: Record<string, unknown> = {}) => ({ aud: STORE, theme: THEME_KEY, use: "revalidate", iat: now(), exp: now() + 120, ...over });

async function withoutKey<T>(run: () => Promise<T>): Promise<T> {
  const key = env.WOCART_PREVIEW_KEY;
  env.WOCART_PREVIEW_KEY = undefined;
  try {
    return await run();
  } finally {
    env.WOCART_PREVIEW_KEY = key;
  }
}

async function publish(authorization?: string) {
  const invalidate = vi.fn(async () => {});
  const request = new Request(`${STORE}/wocart-revalidate`, { method: "POST", headers: authorization ? { Authorization: authorization } : {} });
  const response = await revalidate.POST({ request, cache: { invalidate } } as unknown as APIContext);
  return { response, invalidate };
}

/** How Studio frames a preview: `GET /wocart-preview?token=…&surface=…`. */
const previewRequest = (token?: string) => new Request(`${STORE}/wocart-preview?surface=home${token ? `&token=${token}` : ""}`);

/** The preview as the theme's middleware opens it, against a store that answers its config. */
async function openPreview(token?: string) {
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ data: testConfig("ar") }));
  try {
    const request = previewRequest(token);
    const locals: Partial<App.Locals> = {};
    const next = vi.fn(async () => new Response("page"));
    const context = { isPrerendered: false, url: new URL(request.url), request, locals, redirect: () => new Response(null, { status: 302 }) };
    const response = await onRequest(context as unknown as APIContext, next as unknown as MiddlewareNext);
    return { response: response as Response, next, preview: locals.preview };
  } finally {
    fetchSpy.mockRestore();
  }
}

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  privateKey = pair.privateKey;
  env.WOCART_PREVIEW_KEY = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.publicKey));
});

describe("the manifest Studio reads", () => {
  it("names this theme and version, and is built once, at build time", async () => {
    const response = (manifestRoute.GET as () => Response)();
    const manifest = await response.json();
    expect(manifest).toMatchObject({ key: THEME_KEY, version: THEME_VERSION, preview: true });
    expect(manifestRoute.prerender).toBe(true);
  });

  it("carries the version package.json carries, so a release names one thing", () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, "../../package.json"), "utf8"));
    expect(THEME_VERSION).toBe(pkg.version);
  });
});

describe("the preview Studio frames", () => {
  it("opens for a pass Studio signed for this store and theme", async () => {
    const { next, preview } = await openPreview(await sign(previewPass()));
    expect(next).toHaveBeenCalledWith();
    expect(preview?.claims.editor).toBe(EDITOR);
    expect(preview?.draft.surface).toBe("home");
  });

  it("refuses a pass for another theme, a revalidation token, or none", async () => {
    for (const token of [await sign(previewPass({ theme: "another-theme" })), await sign(revalidation()), undefined]) {
      const { response, next, preview } = await openPreview(token);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(next).not.toHaveBeenCalled();
      expect(preview).toBeUndefined();
    }
  });

  it("renders the draft with every section marked and the editor's bridge, never cached", async () => {
    const token = await sign(previewPass());
    const { preview } = await openPreview(token);
    if (!preview) throw new Error("the pass was refused");
    const container = await AstroContainer.create();
    const response = await container.renderToResponse(PreviewPage, {
      request: previewRequest(token),
      locals: { store: storeContext("ar"), preview } as unknown as App.Locals,
    });
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toMatch(/no-store/);
    expect(html.match(/<!--wocart:start id=/g)?.length ?? 0).toBeGreaterThan(3);
    expect(html).toContain(EDITOR);
  });

  it("is a 404 on a deployment without the key", async () => {
    const { response, preview } = await withoutKey(async () => openPreview(await sign(previewPass())));
    expect(response.status).toBe(404);
    expect(preview).toBeUndefined();
  });
});

describe("the revalidation a publish sends", () => {
  it("drops every cached page for the platform's revalidation token", async () => {
    const { response, invalidate } = await publish(`Bearer ${await sign(revalidation())}`);
    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(invalidate).toHaveBeenCalledWith({ tags: ["pages"] });
  });

  it("drops nothing for a preview pass, another store's or theme's token, or none", async () => {
    for (const token of [await sign(previewPass()), await sign(revalidation({ aud: "https://other.test" })), await sign(revalidation({ theme: "another-theme" }))]) {
      const { response, invalidate } = await publish(`Bearer ${token}`);
      expect(response.status).toBe(403);
      expect(invalidate).not.toHaveBeenCalled();
    }
    const { response, invalidate } = await publish();
    expect(response.status).toBe(401);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("is a 404 on a deployment without the key", async () => {
    const { response, invalidate } = await withoutKey(async () => publish(`Bearer ${await sign(revalidation())}`));
    expect(response.status).toBe(404);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("answers only POST, and is never prerendered", async () => {
    const response = (revalidate.ALL as () => Response)();
    expect(response.status).toBe(405);
    expect(revalidate.prerender).toBe(false);
  });

  it("reaches every cached page: each page route rule carries the SDK's pages tag, never its spelling", () => {
    const config = readFileSync(resolve(__dirname, "../../astro.config.mjs"), "utf8");
    const rules = config.slice(config.indexOf("routeRules: {"), config.indexOf("\n  },", config.indexOf("routeRules: {")));
    const routes = [...rules.matchAll(/"([^"]+)":\s*\{[^}]*tags:\s*\[([^\]]*)\]/g)].map((match) => ({ route: match[1]!, tags: match[2]! }));
    expect(routes.length).toBeGreaterThan(5);
    expect(routes.filter((rule) => !rule.route.startsWith("/api/") && !rule.tags.includes("PAGES_CACHE_TAG")).map((rule) => rule.route)).toEqual([]);
    expect(rules).not.toContain('"pages"');
    expect(config).toMatch(/import \{ PAGES_CACHE_TAG \} from "@wocart\/storefront\/server";/);
  });
});

describe("what a publish reaches", () => {
  /** Routes a shopper's own request decides — a search, a basket, an order — and the contact page the siblings leave uncached too. */
  const UNCACHED = ["/search", "/checkout", "/thank-you", "/track-order", "/contact"];
  const config = readFileSync(resolve(__dirname, "../../astro.config.mjs"), "utf8");
  const rules = new Map([...config.matchAll(/"(\/[^"]*)":\s*\{[^}]*tags:\s*\[([^\]]*)\]/g)].map((match) => [match[1]!, match[2]!]));
  const pagesDir = resolve(__dirname, "../../src/pages");
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]));
  /** Every route that renders a composed surface, as routeRules names it. */
  const composed = walk(pagesDir)
    .filter((file) => file.endsWith(".astro") && !file.endsWith("wocart-preview.astro") && readFileSync(file, "utf8").includes("<Sections"))
    .map((file) => `/${relative(pagesDir, file).split(sep).join("/").replace(/\.astro$/, "").replace(/(^|\/)index$/, "")}`);

  it("finds the composed routes, so the check means something", () => {
    expect(composed.length).toBeGreaterThanOrEqual(12);
  });

  it("caches every composed route under the pages tag, unless a shopper's own request decides the page", () => {
    expect(composed.filter((route) => !UNCACHED.includes(route) && !rules.get(route)?.includes("PAGES_CACHE_TAG"))).toEqual([]);
    expect(UNCACHED.filter((route) => !composed.includes(route) || rules.has(route))).toEqual([]);
  });
});
