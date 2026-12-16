/// <reference types="astro/client" />

declare global {
  namespace App {
    interface Locals {
      /** Everything a page knows about its store, built once per request by the middleware. */
      store: import("./lib/context").StoreContext;
      /**
       * The placeOrder result for the page's order form. The product template
       * renders through InstanceView, so the page passes it on the request.
       */
      placeOrderOutcome?: import("./lib/order-outcome").PlaceOrderOutcome;
      /** Set on the editor's preview route only, from a verified token. */
      preview?: {
        claims: import("@wocart/storefront/server").PreviewClaims;
        draft: import("@wocart/storefront/server").PreviewDraft;
        token: string;
      };
    }
  }
}

export {};
