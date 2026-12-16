/**
 * The order's price, always the server's: the quote for the lines, the
 * destination and the code, and the summary drawn from it. Nothing here
 * computes a price; before the first answer the summary shows the listed
 * price and "—" for delivery.
 */
import { STOREFRONT_API_PATHS, createQuoter, normalizeAlgerianPhone, type CartValidation, type CreateOrderVariantSelection, type ProductQuoteInput } from "@wocart/storefront";
import { ORDER_QUOTE_EVENT } from "../events";
import { escapeHtml } from "../public-config";
import { money, tr, type CheckoutForm, type Cleanup } from "./form";
import type { Delivery } from "./delivery";

const quoter = createQuoter({ endpoint: STOREFRONT_API_PATHS.cartValidate });
const keyOf = (productId: string, variantId: string | null | undefined) => `${productId}\u0000${variantId ?? ""}`;

export interface Quote {
  /** The latest answer, null before the first or after a failure. */
  current(): CartValidation | null;
  refresh(): Promise<void>;
  /** A refresh after the shopper stops typing. */
  schedule(delay?: number): void;
  render(): void;
  /** The order's lines as the form posts them. */
  items(): ReturnType<NonNullable<CheckoutForm["basket"]>["toOrderItems"]>;
  stop: Cleanup;
}

interface QuoteOptions {
  delivery: Delivery;
  couponCode(): string;
  isSubmitting(): boolean;
  /** After each draw of the summary: the parts that read the quote redraw too. */
  onRender(quote: CartValidation | null): void;
  /** Each fresh answer. */
  onQuote(quote: CartValidation): void;
}

export function bindQuote(checkout: CheckoutForm, options: QuoteOptions): Quote {
  const { form, scope, mode, basket, field, read } = checkout;
  const phoneInput = field<HTMLInputElement>("[name=phone]");
  const itemsInput = field<HTMLInputElement>("[data-orders-items]");
  const submitButton = field<HTMLButtonElement>("[data-checkout-submit]");
  const linesContainer = scope.querySelector<HTMLElement>("[data-summary-lines]");
  const rewardsContainer = scope.querySelector<HTMLElement>("[data-summary-rewards]");
  const subtotalEls = scope.querySelectorAll<HTMLElement>("[data-summary-subtotal]");
  const deliveryEls = scope.querySelectorAll<HTMLElement>("[data-summary-delivery]");
  const totalEls = scope.querySelectorAll<HTMLElement>("[data-summary-total]");
  const discountRow = scope.querySelector<HTMLElement>("[data-summary-discount-row]");
  const discountEl = scope.querySelector<HTMLElement>("[data-summary-discount]");
  const deliveryNotes = scope.querySelectorAll<HTMLElement>("[data-delivery-note]");
  const errorBox = scope.querySelector<HTMLElement>("[data-checkout-client-error]");

  let quote: CartValidation | null = null;
  let failed = false;
  let quoting = false;
  let timer = 0;

  function directPayload(): ProductQuoteInput {
    const payload: ProductQuoteInput = {
      productId: read("productId"),
      productName: read("productName"),
      quantity: Math.max(1, Number(read("quantity")) || 1),
      ...(read("variantId") ? { variantId: read("variantId") } : {}),
      ...(read("variantLabel") ? { variantLabel: read("variantLabel") } : {}),
      ...(read("offerId") ? { offerId: read("offerId") } : {}),
    };
    try {
      const selections: unknown = JSON.parse(read("variantSelections") || "[]");
      if (Array.isArray(selections) && selections.length > 0) payload.variantSelections = selections as CreateOrderVariantSelection[];
    } catch {
      // An incomplete selection: the server prices what it can read.
    }
    return payload;
  }

  const items = () => basket?.toOrderItems() ?? [];
  const quantity = () => (mode === "direct" ? Number(directPayload().quantity) : items().reduce((sum, item) => sum + item.quantity, 0));

  async function refresh() {
    if (mode === "direct" ? !read("productId") : items().length === 0) return;
    const destination = options.delivery.destination();
    const code = options.couponCode();
    const phone = normalizeAlgerianPhone(phoneInput?.value ?? "") ?? undefined;
    if (itemsInput) itemsInput.value = JSON.stringify(items());
    quoting = true;
    render();
    const answer = await quoter.quote(mode === "direct" ? directPayload() : { items: items() }, {
      ...(destination ? { destination } : {}),
      ...(code ? { couponCode: code } : {}),
      ...(phone && code ? { phone } : {}),
    });
    // A slower, earlier answer never replaces a newer one.
    if (answer.status === "stale") return;
    quoting = false;
    quote = answer.status === "fresh" ? answer.quote : null;
    failed = answer.status === "failed";
    render();
    if (quote) {
      form.dispatchEvent(new CustomEvent(ORDER_QUOTE_EVENT, { bubbles: true, detail: { subtotal: quote.subtotal } }));
      options.onQuote(quote);
    }
  }

  function lineHtml(name: string, variant: string | null | undefined, qty: number, price: string, image = "") {
    return `<div class="checkout-line">
      <div class="checkout-line__img">${image ? `<img src="${escapeHtml(image)}" alt="" width="54" height="54" />` : ""}<span class="checkout-line__qty">${qty}</span></div>
      <div><p class="checkout-line__title">${escapeHtml(name)}${variant ? `<span class="checkout-line__variant" dir="auto">${escapeHtml(variant)}</span>` : ""}</p></div>
      <span class="checkout-line__price">${price}</span>
    </div>`;
  }

  function render() {
    if (linesContainer && quote) {
      const directImage = mode === "direct" ? linesContainer.querySelector("img")?.getAttribute("src") ?? "" : "";
      const images = new Map((basket?.getLines() ?? []).map((line) => [keyOf(line.productId, line.variantId), line.image ?? ""]));
      linesContainer.innerHTML = quote.lines
        .map((line) => lineHtml(line.productName, line.variantLabel, line.quantity, money(line.lineTotal + (line.discount ?? 0)), mode === "direct" ? directImage : images.get(keyOf(line.productId, line.variantId)) ?? ""))
        .join("");
    }
    if (rewardsContainer) {
      rewardsContainer.innerHTML = (quote?.rewards ?? []).map((reward) => lineHtml(reward.productName ?? tr("checkout.gift"), reward.variantLabel, reward.quantity, escapeHtml(tr("checkout.free")))).join("");
    }

    const couponDiscount = quote?.coupon?.applied ? quote.coupon.discount : 0;
    const netSubtotal = quote?.subtotal ?? (mode === "direct" ? Number(read("pricePerUnit")) * quantity() : basket?.getSubtotal() ?? 0);
    const delivery = quote?.delivery ?? null;
    subtotalEls.forEach((el) => (el.textContent = money(netSubtotal + couponDiscount)));
    if (discountRow && discountEl) {
      discountRow.hidden = couponDiscount <= 0;
      discountEl.textContent = couponDiscount > 0 ? `−${money(couponDiscount)}` : "—";
    }
    const feeText = delivery?.available ? (delivery.fee === 0 ? tr("checkout.free") : money(delivery.fee)) : "—";
    deliveryEls.forEach((el) => (el.textContent = feeText));
    totalEls.forEach((el) => (el.textContent = money(delivery?.available ? delivery.total : netSubtotal)));
    form.querySelectorAll<HTMLElement>("[data-delivery-fee]").forEach((el) => {
      el.textContent = delivery?.available && el.dataset.deliveryFee === options.delivery.type() ? feeText : "";
    });
    deliveryNotes.forEach((note) => {
      note.textContent = quoting
        ? tr("checkout.loadingFee")
        : !delivery
          ? tr("cart.deliveryAtCheckout")
          : !delivery.available
            ? tr("checkout.unavailable")
            : delivery.fee === 0
              ? tr("cart.freeQualified")
              : "";
    });
    if (errorBox) {
      const unavailable = delivery?.available === false;
      errorBox.hidden = !failed && !unavailable;
      errorBox.textContent = failed ? tr("cart.validateFailed") : unavailable ? tr("checkout.unavailable") : "";
    }
    if (submitButton && !options.isSubmitting()) submitButton.disabled = quoting || delivery?.available === false;
    options.onRender(quote);
  }

  return {
    current: () => quote,
    refresh,
    schedule(delay = 250) {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), delay);
    },
    render,
    items,
    stop: () => window.clearTimeout(timer),
  };
}
