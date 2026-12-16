/**
 * What every part of the order form shares: the form itself, whether it
 * orders one product or the basket, its fields, and the page's words and
 * money format. One per bound form.
 */
import { createBasketStore, formatMoney, type BasketStore } from "@wocart/storefront";
import { readPublicConfig, translate } from "../public-config";

export const config = readPublicConfig();
export const tr = (key: string, values?: Record<string, string | number>) => translate(config, key, values);
export const money = (amount: number | null | undefined) =>
  amount === null || amount === undefined || !Number.isFinite(amount)
    ? "—"
    : formatMoney(Math.round(amount), { symbol: config.symbol, locale: config.localeTag, decimals: 0 });

/** Undoes what a part bound: listeners outside the form, timers, subscriptions. */
export type Cleanup = () => void;

export interface CheckoutForm {
  form: HTMLFormElement;
  /** The form and its summary: the order panel, or the form alone. */
  scope: HTMLElement;
  /** `direct`: one product, from the buy box; `basket`: the basket's lines. */
  mode: "direct" | "basket";
  basket: BasketStore | null;
  field<T extends Element>(selector: string): T | null;
  /** A named field's value, "" when the form has none. */
  read(name: string): string;
}

export function checkoutForm(form: HTMLFormElement): CheckoutForm {
  const mode = form.dataset.orderMode === "direct" ? "direct" : "basket";
  const field = <T extends Element>(selector: string) => form.querySelector<T>(selector);
  return {
    form,
    scope: form.closest<HTMLElement>("[data-order-scope]") ?? form,
    mode,
    basket: mode === "basket" ? createBasketStore() : null,
    field,
    read: (name) => field<HTMLInputElement>(`[name="${name}"]`)?.value ?? "",
  };
}

export function setError(input: HTMLElement, message: string) {
  input.setAttribute("aria-invalid", "true");
  const slot = input.closest(".field")?.querySelector<HTMLElement>(".field-error");
  if (slot) slot.textContent = message;
}

export function clearError(input: HTMLElement) {
  input.removeAttribute("aria-invalid");
  const slot = input.closest(".field")?.querySelector<HTMLElement>(".field-error");
  if (slot) slot.textContent = "";
}
