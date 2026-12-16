// Every page a shopper can land on, in every published language.
import type { APIRoute } from "astro";
import { catalogPaths, sitemapXml } from "@wocart/storefront/server";

export const prerender = false;

export const GET: APIRoute = async ({ locals, url }) => {
  const { client, config, routing } = locals.store;
  return new Response(sitemapXml(await catalogPaths(client, config), routing, url.origin), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
};
