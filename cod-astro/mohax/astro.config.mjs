import { defineConfig, envField, passthroughImageService } from "astro/config";
import { PAGES_CACHE_TAG } from "@wocart/storefront/server";

// Where the store runs: DEPLOY_TARGET names the host (Cloudflare Workers when
// unset), and the platform sets it when it builds. Images are plain <img> on
// the SDK's media-domain URLs (resized by Cloudflare on the media domain
// whatever the host), so every build passes images through and none ships an
// image library.
const TARGETS = {
  cloudflare: async () => ({
    adapter: (await import("@astrojs/cloudflare")).default({ imageService: "passthrough" }),
    cache: (await import("@astrojs/cloudflare/cache")).cacheCloudflare(),
  }),
  vercel: async () => ({
    adapter: (await import("@astrojs/vercel")).default(),
    cache: (await import("@astrojs/vercel/cache")).cacheVercel(),
  }),
};
const deployTarget = process.env.DEPLOY_TARGET || "cloudflare";
if (!Object.hasOwn(TARGETS, deployTarget)) throw new Error(`DEPLOY_TARGET "${deployTarget}" is not one of: ${Object.keys(TARGETS).join(", ")}`);
const { adapter, cache: cacheProvider } = await TARGETS[deployTarget]();

// `astro dev` keeps its own dependency cache: `astro check` and `astro build`
// scan the same project and would rewrite a shared one under a running dev
// server, leaving open pages importing deleted files.
const devServer = process.argv.includes("dev");

export default defineConfig({
  output: "server",
  compressHTML: true,
  session: false,
  adapter,
  image: {
    service: passthroughImageService(),
  },
  cache: {
    provider: cacheProvider,
  },
  // Every cached page carries PAGES_CACHE_TAG: a publish (pages, settings or
  // text) changes them all, and src/pages/wocart-revalidate.ts drops that tag.
  routeRules: {
    "/": { maxAge: 60, swr: 3600, tags: ["home", PAGES_CACHE_TAG] },
    "/products": { maxAge: 60, swr: 3600, tags: ["products", PAGES_CACHE_TAG] },
    "/products/[handle]": { maxAge: 60, swr: 86400, tags: ["products", PAGES_CACHE_TAG] },
    "/collections/[handle]": { maxAge: 60, swr: 86400, tags: ["collections", PAGES_CACHE_TAG] },
    "/category/[slug]": { maxAge: 60, swr: 86400, tags: ["categories", PAGES_CACHE_TAG] },
    "/lp/[slug]": { maxAge: 60, swr: 86400, tags: ["landing-pages", PAGES_CACHE_TAG] },
    "/pages/[slug]": { maxAge: 3600, swr: 604800, tags: ["legal-pages", PAGES_CACHE_TAG] },
    "/api/communes/[wilayaId]": { maxAge: 31536000, swr: 31536000, tags: ["communes"] },
  },
  security: {
    // A theme is deployed on merchant-controlled domains that are not known at
    // build time. Actions and proxy routes still compare Origin with the request.
    allowedDomains: [{}],
    actionBodySizeLimit: 4_000_000,
  },
  env: {
    schema: {
      COD_SERVER_URL: envField.string({ context: "server", access: "secret", optional: true }),
      STORE_API_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      // An Ed25519 public key (JWK). Unset: the editor's preview and the
      // revalidation route answer 404; a storefront verifies tokens, never makes them.
      WOCART_PREVIEW_KEY: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
  // Links prefetch only when they opt in with data-astro-prefetch.
  prefetch: { prefetchAll: false },
  build: {
    inlineStylesheets: "auto",
  },
  devToolbar: { enabled: false },
  vite: {
    cacheDir: devServer ? "node_modules/.vite-dev" : undefined,
    server: { allowedHosts: true },
    environments: {
      ssr: {
        optimizeDeps: {
          // A dependency found after boot re-bundles and races the workerd
          // reload (withastro/astro#16933): load late finds unbundled instead.
          noDiscovery: true,
          exclude: ["astro/assets/services/noop", "@astrojs/cloudflare/entrypoints/server"],
        },
      },
    },
  },
});
