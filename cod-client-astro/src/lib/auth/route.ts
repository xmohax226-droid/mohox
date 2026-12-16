import type { APIContext, APIRoute } from "astro";
import { AUTH_FORWARD_SECRET, COD_SERVER_URL } from "astro:env/server";
import { forwardSignIn } from "./forward";

/** The dashboard's one server route: sign-in and the MCP relay, forwarded to cod-server. */
export const signInRoute: APIRoute = async (context) => {
  let send: typeof fetch = fetch;
  try {
    const specifier = "cloudflare:workers";
    const workers = (await import(/* @vite-ignore */ specifier)) as { env?: { API?: { fetch: typeof fetch } } };
    const api = workers.env?.API;
    if (api) send = (input, init) => api.fetch(input, init);
  } catch {}
  return forwardSignIn(context.request, clientAddressOf(context), { serverUrl: COD_SERVER_URL, forwardSecret: AUTH_FORWARD_SECRET }, send);
};

function clientAddressOf(context: APIContext): string | undefined {
  try {
    return context.clientAddress;
  } catch {
    return undefined;
  }
}
