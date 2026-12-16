import { ActionError, defineAction } from "astro:actions";
import { STORE_API_KEY } from "astro:env/server";
import { z } from "zod";
import { lookupOrder, orderLookupInput, placeOrder, placeOrderInput } from "@wocart/storefront/astro";
import { serverUrl } from "@/lib/store";

/**
 * Framework wiring only: the SDK owns the input whitelists, the basket-or-product
 * rule, attribution forwarding, the wire bodies and what each answer means. A
 * refused order and a refused look-up are answers the page words, not failures.
 */
export const server = {
  placeOrder: defineAction({
    accept: "form",
    input: placeOrderInput,
    handler: (input, context) => placeOrder(input, context.request, context.locals.store.client),
  }),

  /**
   * The customer's own photo for a custom frame: forwarded server-side with
   * the store key to the store's received-designs endpoint, which keeps the
   * bytes in the Media Library. The browser never sees the key.
   */
  uploadDesignImage: defineAction({
    accept: "form",
    input: z.object({ photo: z.instanceof(File) }),
    handler: async ({ photo }) => {
      const bytes = await photo.arrayBuffer();
      const res = await fetch(`${serverUrl}/store/custom-designs/uploads`, {
        method: "PUT",
        headers: { "X-Store-API-Key": STORE_API_KEY ?? "", "Content-Type": photo.type || "application/octet-stream" },
        body: bytes,
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { key: string; url: string; width: number | null; height: number | null; contentType: string; bytes: number };
      } | null;
      if (!res.ok || !json?.success || !json.data) throw new ActionError({ message: "Design photo upload failed", code: "BAD_REQUEST" });
      return { ok: true as const, ...json.data };
    },
  }),

  // What was asked comes back so a refused form keeps it.
  orderStatus: defineAction({
    accept: "form",
    input: orderLookupInput,
    handler: async (input, context) => ({ asked: input, lookup: await lookupOrder(input, context.request, context.locals.store.client) }),
  }),
};
