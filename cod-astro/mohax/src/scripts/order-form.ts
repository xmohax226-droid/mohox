/**
 * The order form, product or basket: one entry that binds each form through
 * the SDK's lifecycle and wires its parts (`./checkout/`). Every part returns
 * what it must undo, so a form the editor's preview replaces leaves nothing
 * bound behind.
 */
import { bindCheckoutForm, toLocalAlgerianMobile } from "@wocart/storefront";
import { bindEach } from "@wocart/theme/lifecycle";
import { PRODUCT_CHANGE_EVENT } from "./events";
import { bindCoupon } from "./checkout/coupon";
import { bindDelivery } from "./checkout/delivery";
import { checkoutForm, config, type Cleanup } from "./checkout/form";
import { bindOtp } from "./checkout/otp";
import { bindPickers } from "./checkout/picker";
import { bindQuote } from "./checkout/quote";
import { bindSubmit, createSubmitter } from "./checkout/submit";
import { bindTracking } from "./checkout/tracking";

bindEach<HTMLFormElement>("[data-order-form]", initForm);

function initForm(form: HTMLFormElement) {
  const checkout = checkoutForm(form);
  const { mode, basket, field } = checkout;
  // One checkout, one order, credited to the visit's landing page; what the
  // shopper leaves unfinished is recorded for a callback, as the basket or as
  // the product the form names.
  const unbindCheckoutForm = bindCheckoutForm(form, basket ? { basket } : {});
  const cleanups: Cleanup[] = [unbindCheckoutForm, bindPickers(form)];

  const delivery = bindDelivery(checkout, () => void quote.refresh());
  const tracking = bindTracking(checkout);
  const submitter = createSubmitter(checkout, { quote: () => quote, otp: () => otp });
  const coupon = bindCoupon(checkout, () => void quote.refresh());
  const quote = bindQuote(checkout, {
    delivery,
    couponCode: coupon.code,
    isSubmitting: submitter.isSubmitting,
    onRender: (current) => {
      coupon.render(current);
      delivery.updateAddressRequirement();
    },
    onQuote: tracking.quoted,
  });
  const otp = bindOtp(checkout, submitter.send);
  bindSubmit(checkout, { submitter, quote, coupon, otp, otpRequired: config.otpEnabled });
  cleanups.push(tracking.stop, quote.stop);

  const phoneInput = field<HTMLInputElement>("[name=phone]");
  phoneInput?.addEventListener("change", () => {
    const local = toLocalAlgerianMobile(phoneInput.value);
    if (local) phoneInput.value = local;
    otp.phoneChanged(phoneInput.value);
    if (coupon.code()) quote.schedule(300);
  });

  if (mode === "direct") {
    // The buy box above the form owns the variant, quantity and offer; the form posts them.
    const product = form.closest<HTMLElement>("[data-product]");
    const syncProductFields = () => {
      for (const name of ["productId", "productName", "variantId", "variantLabel", "pricePerUnit", "offerId", "variantSelections", "quantity"]) {
        const source = Array.from(product?.querySelectorAll<HTMLInputElement>(`[name="${name}"]`) ?? []).find((input) => !form.contains(input));
        const target = field<HTMLInputElement>(`[name="${name}"]`);
        if (source && target) target.value = source.value;
      }
    };
    const onProductChange = () => {
      syncProductFields();
      quote.schedule();
    };
    product?.addEventListener(PRODUCT_CHANGE_EVENT, onProductChange);
    cleanups.push(() => product?.removeEventListener(PRODUCT_CHANGE_EVENT, onProductChange));
    syncProductFields();
  } else if (basket) {
    // A checkout with nothing to check out goes back to the catalog.
    if (quote.items().length === 0) {
      window.location.assign(config.routes.catalog);
      return () => cleanups.forEach((cleanup) => cleanup());
    }
    cleanups.push(
      basket.subscribe((lines) => {
        if (lines.length === 0) return window.location.assign(config.routes.catalog);
        void quote.refresh();
      }),
    );
  }

  void quote.refresh();

  if (config.turnstileEnabled && config.turnstileSiteKey && !document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }
  return () => cleanups.forEach((cleanup) => cleanup());
}
