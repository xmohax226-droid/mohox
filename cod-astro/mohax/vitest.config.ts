import { getViteConfig } from "astro/config";

process.env.COD_SERVER_URL ||= "http://localhost:8787";
process.env.STORE_API_KEY ||= "test-store-key";

export default getViteConfig({
  // Vitest extends the Vite config with its `test` block; Astro's helper is
  // typed as a plain Vite UserConfig, so the extension is asserted here.
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
} as Parameters<typeof getViteConfig>[0]);
