/**
 * The code box: opened by its toggle or by a code in the link, checked by
 * the server's quote, and answered in the store's words. An order whose code
 * does not apply is refused whole, so the form asks before it submits.
 */
import { couponFromUrl, type CartValidation } from "@wocart/storefront";
import { couponNotice } from "@/lib/coupon-notice";
import { money, tr, type CheckoutForm } from "./form";

export interface Coupon {
  /** The code as typed, trimmed. */
  code(): string;
  render(quote: CartValidation | null): void;
  /**
   * Whether the order may go: a typed code is checked first, and one that
   * does not apply opens the box for the shopper to fix.
   */
  ready(quote: () => CartValidation | null, refresh: () => Promise<void>): Promise<boolean>;
}

export function bindCoupon({ field }: CheckoutForm, refresh: () => void): Coupon {
  const input = field<HTMLInputElement>("[data-coupon-input]");
  const toggle = field<HTMLButtonElement>("[data-coupon-toggle]");
  const box = field<HTMLElement>("[data-coupon-box]");
  const apply = field<HTMLButtonElement>("[data-coupon-apply]");
  const note = field<HTMLElement>("[data-coupon-note]");
  /** A refusal the server rendered for a submitted order stays until the shopper edits the code. */
  let serverNotice = Boolean(note && !note.hidden && note.textContent?.trim());

  const code = () => input?.value.trim() ?? "";

  function open() {
    if (box) box.hidden = false;
    toggle?.setAttribute("aria-expanded", "true");
  }

  toggle?.addEventListener("click", () => {
    if (!box) return;
    box.hidden = !box.hidden;
    toggle.setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) input?.focus();
  });
  input?.addEventListener("input", () => {
    serverNotice = false;
    if (note) {
      note.hidden = true;
      delete note.dataset.state;
    }
  });
  input?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    refresh();
  });
  apply?.addEventListener("click", refresh);

  const linkCode = couponFromUrl(new URL(window.location.href));
  if (linkCode && input && !input.value) {
    input.value = linkCode;
    open();
  }
  if (input?.value && box?.hidden === false) toggle?.setAttribute("aria-expanded", "true");

  return {
    code,
    render(quote) {
      if (!note) return;
      const typed = code();
      const outcome = typed && quote?.coupon?.code === typed ? quote.coupon : null;
      if (!outcome) {
        if (serverNotice || typed) return;
        note.hidden = true;
        note.textContent = "";
        delete note.dataset.state;
        return;
      }
      serverNotice = false;
      const notice = couponNotice(outcome, tr, money);
      note.hidden = false;
      note.textContent = notice.text;
      note.dataset.state = notice.tone;
    },
    async ready(quote, refreshNow) {
      const typed = code();
      if (!typed) return true;
      if (quote()?.coupon?.code !== typed) await refreshNow();
      const outcome = quote()?.coupon;
      if (outcome && !outcome.applied) {
        open();
        input?.focus();
        return false;
      }
      return true;
    },
  };
}
