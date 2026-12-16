import type { APIContext } from "astro";
import { createStorefrontRoutes } from "@wocart/storefront/astro";

/**
 * The SDK's same-origin routes, bound to the request's own client. Every
 * browser mutation goes through these; the API key stays on the server.
 */
export const routes = createStorefrontRoutes<APIContext>({
  client: (context) => context.locals.store.client,
});
