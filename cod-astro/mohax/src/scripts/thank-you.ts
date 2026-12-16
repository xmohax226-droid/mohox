/**
 * The thank-you page: the checkout this order came from is no longer
 * abandoned. The order already closed it on the platform that receives the
 * checkout's session (`bindCheckoutForm`); this call does it on an older one,
 * and changes nothing on a checkout already closed. Best-effort: it never
 * holds the page.
 */
import { STOREFRONT_API_PATHS, convertAbandonedCheckout } from "@wocart/storefront";
import { bindEach } from "@wocart/theme/lifecycle";

bindEach<HTMLElement>("[data-checkout-converted]", (element) => {
  const { orderId, orderNumber } = element.dataset;
  if (orderId && orderNumber) convertAbandonedCheckout({ endpoint: STOREFRONT_API_PATHS.abandonedConvert, orderId, orderNumber });
});
