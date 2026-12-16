/**
 * Placing the order: the fields checked in place, the hidden fields filled
 * (basket lines, custom answers, the bot check, the phone proof), then the
 * form posted to the `placeOrder` action as a normal submit, so it works the
 * same with or without scripts. The checkout key, Meta's cookies, the visit's
 * landing page and the checkout's session are stamped on it by the SDK's door
 * (`bindCheckoutForm`, in `order-form.ts`).
 */
import { normalizeAlgerianPhone, toLocalAlgerianMobile } from "@wocart/storefront";
import { clearError, setError, tr, type CheckoutForm } from "./form";
import type { Coupon } from "./coupon";
import type { Otp } from "./otp";
import type { Quote } from "./quote";

export interface Submitter {
  isSubmitting(): boolean;
  /** Fills the hidden fields and posts the form, once. */
  send(): void;
}

export function createSubmitter({ form, field }: CheckoutForm, parts: { quote: () => Quote; otp: () => Otp }): Submitter {
  const button = field<HTMLButtonElement>("[data-checkout-submit]");
  const label = button?.querySelector<HTMLElement>("[data-submit-label]");
  let submitting = false;

  function syncHiddenFields() {
    const items = field<HTMLInputElement>("[data-orders-items]");
    if (items) items.value = JSON.stringify(parts.quote().items());
    const custom = field<HTMLInputElement>("[data-custom-responses]");
    if (custom) {
      const answers = Array.from(form.querySelectorAll<HTMLElement>("[data-custom-field]")).map((row) => ({
        id: row.dataset.customField ?? "",
        value: row.querySelector<HTMLInputElement>("input, select, textarea")?.value ?? "",
      }));
      custom.value = JSON.stringify(answers.filter((answer) => answer.id && answer.value));
    }
    const turnstile = field<HTMLInputElement>("[data-turnstile-token]");
    if (turnstile) turnstile.value = document.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]')?.value ?? "";
    const otpToken = field<HTMLInputElement>("[data-otp-token]");
    if (otpToken) otpToken.value = parts.otp().token();
  }

  return {
    isSubmitting: () => submitting,
    send() {
      if (submitting) return;
      submitting = true;
      syncHiddenFields();
      if (button) {
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        if (label) label.textContent = tr("checkout.placing");
      }
      HTMLFormElement.prototype.submit.call(form);
    },
  };
}

/** Every required field filled, the phone an Algerian mobile, the email well formed, delivery available. */
function validate({ form, field }: CheckoutForm, quote: Quote): boolean {
  let valid = true;
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[required]").forEach((input) => {
    if (input.value.trim()) return clearError(input);
    valid = false;
    setError(input, tr("checkout.required"));
  });
  const phone = field<HTMLInputElement>("[name=phone]");
  if (phone?.value.trim()) {
    const local = toLocalAlgerianMobile(phone.value);
    if (!normalizeAlgerianPhone(phone.value) || !local) {
      valid = false;
      setError(phone, tr("checkout.invalidPhone"));
    } else {
      phone.value = local;
    }
  }
  const email = field<HTMLInputElement>("[name=email]");
  if (email?.value.trim() && !email.checkValidity()) {
    valid = false;
    setError(email, tr("checkout.invalidEmail"));
  }
  if (quote.current()?.delivery?.available === false) valid = false;
  return valid;
}

/** The form's submit: check, settle the code, check the phone when the store asks, then post. */
export function bindSubmit(checkout: CheckoutForm, parts: { submitter: Submitter; quote: Quote; coupon: Coupon; otp: Otp; otpRequired: boolean }) {
  const { form } = checkout;
  form.addEventListener("submit", async (event) => {
    if (parts.submitter.isSubmitting()) return;
    event.preventDefault();
    if (!validate(checkout, parts.quote)) {
      form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    if (!(await parts.coupon.ready(parts.quote.current, parts.quote.refresh))) return;
    if (parts.otpRequired && !parts.otp.token()) {
      await parts.otp.start();
      return;
    }
    parts.submitter.send();
  });
  form.addEventListener("input", (event) => {
    const target = event.target as HTMLElement;
    if (target.matches("input, select, textarea") && target.getAttribute("aria-invalid") === "true" && (target as HTMLInputElement).value.trim()) clearError(target);
  });
}
