import {
  addedLines,
  basketLineKey,
  createBasketStore,
  createQuoter,
  formatMoney,
  MAX_BASKET_LINE_QUANTITY,
  STOREFRONT_API_PATHS,
  type BasketLine,
  type CartValidation,
  type CreateOrderVariantSelection,
  storefrontTracking,
} from "@wocart/storefront";
import { escapeHtml, readPublicConfig, translate } from "./public-config";
import { motionMs } from "@/lib/motion";

const config = readPublicConfig();
const basket = createBasketStore();
const quoter = createQuoter({ endpoint: STOREFRONT_API_PATHS.cartValidate });
const tr = (key: string, values?: Record<string, string | number>) => translate(config, key, values);
const money = (amount: number | null | undefined) =>
  amount === null || amount === undefined || !Number.isFinite(amount)
    ? "—"
    : formatMoney(Math.round(amount), { symbol: config.symbol, locale: config.localeTag, decimals: 0 });

let validation: CartValidation | null = null;
let validationFailed = false;
let refreshTimer = 0;
let lastFocus: HTMLElement | null = null;

// Looked up when used: the editor's preview may swap the page under this script.
const findDrawer = () => document.querySelector<HTMLElement>("[data-cart-drawer]");
let toastTimer = 0;

function lineLookup(productId: string, variantId: string | null) {
  return validation?.lines.find((line) => line.productId === productId && (line.variantId ?? null) === (variantId ?? null)) ?? null;
}

function lineTotal(line: BasketLine): number {
  const server = lineLookup(line.productId, line.variantId);
  return server ? server.lineTotal : line.unitPrice * line.quantity;
}

function lineBlocked(line: BasketLine): boolean {
  return Boolean(lineLookup(line.productId, line.variantId)?.blocker);
}

function blockedLabel(line: BasketLine): string {
  const blocker = lineLookup(line.productId, line.variantId)?.blocker;
  if (blocker === "out_of_stock") return tr("cart.blockedOut");
  if (blocker === "unlisted") return tr("cart.blockedUnlisted");
  if (blocker === "missing") return tr("cart.blockedMissing");
  return "";
}

function renderBadges() {
  const count = basket.getCount();
  document.querySelectorAll<HTMLElement>("[data-cart-count]").forEach((badge) => {
    badge.textContent = String(count);
    badge.dataset.empty = count === 0 ? "true" : "false";
  });
  document.querySelectorAll<HTMLElement>("[data-cart-count-label]").forEach((label) => {
    const lines = basket.getLines().length;
    label.textContent = lines > 0 ? `· ${tr("cart.count", { count })}` : "";
  });
}

function renderLines() {
  const lines = basket.getLines();
  document.querySelectorAll<HTMLElement>("[data-cart-lines]").forEach((container) => {
    if (lines.length === 0) {
      container.innerHTML = "";
      return;
    }
    container.innerHTML = lines
      .map((line) => {
        const server = lineLookup(line.productId, line.variantId);
        const blocked = Boolean(server?.blocker);
        const max = Math.min(server?.maxQuantity ?? MAX_BASKET_LINE_QUANTITY, MAX_BASKET_LINE_QUANTITY);
        const image = line.image ? `<img src="${escapeHtml(line.image)}" alt="" width="82" height="82" loading="lazy" />` : "";
        const href = line.href || config.routes.catalog;
        const serverTotal = lineTotal(line);
        const compare = server && server.unitPrice * line.quantity > serverTotal ? `<small>${money(server.unitPrice * line.quantity)}</small>` : "";
        return `
          <div class="cart-line" data-cart-line data-product-id="${escapeHtml(line.productId)}" data-variant-id="${escapeHtml(line.variantId ?? "")}" data-blocked="${blocked}">
            <a class="cart-line__image" href="${escapeHtml(href)}" aria-hidden="true" tabindex="-1">${image}</a>
            <div class="cart-line__body">
              <a class="cart-line__title" href="${escapeHtml(href)}">${escapeHtml(line.productName)}</a>
              ${line.variantLabel && line.variantLabel !== "Default Title" ? `<p class="cart-line__variant" dir="auto">${escapeHtml(line.variantLabel)}</p>` : ""}
              ${blocked ? `<p class="cart-line__blocked">${escapeHtml(blockedLabel(line))}</p>` : ""}
              <div class="cart-line__footer">
                <label class="stepper" aria-label="${escapeHtml(tr("cart.quantity"))}">
                  <button type="button" data-cart-step="-1" aria-label="${escapeHtml(tr("cart.decrease"))}">−</button>
                  <input type="number" value="${line.quantity}" min="1" max="${max}" inputmode="numeric" data-cart-qty aria-label="${escapeHtml(tr("cart.quantity"))}" />
                  <button type="button" data-cart-step="1" aria-label="${escapeHtml(tr("cart.increase"))}">+</button>
                </label>
                <span class="cart-line__price">${compare}${money(lineTotal(line))}</span>
                <button class="cart-line__remove" type="button" data-cart-remove aria-label="${escapeHtml(tr("cart.remove"))}">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v7M14 10v7"/></svg>
                </button>
              </div>
              ${server?.offerName ? `<p class="cart-line__variant">${escapeHtml(server.offerName)}</p>` : ""}
            </div>
          </div>`;
      })
      .join("");
  });

  document.querySelectorAll<HTMLElement>("[data-cart-empty]").forEach((empty) => {
    empty.hidden = lines.length > 0;
  });
}

function renderRewards() {
  const rewards = validation?.rewards ?? [];
  document.querySelectorAll<HTMLElement>("[data-cart-rewards]").forEach((container) => {
    container.innerHTML = rewards
      .map(
        (reward) => `<div class="cart-line" data-cart-reward>
          <div class="cart-line__body">
            <p class="cart-line__title">${escapeHtml(reward.productName ?? tr("cart.gift"))}${reward.variantLabel ? ` — <bdi>${escapeHtml(reward.variantLabel)}</bdi>` : ""}</p>
            <p class="cart-line__variant">${escapeHtml(reward.offerName ?? tr("checkout.gift"))} · ${reward.quantity}</p>
          </div>
          <span class="cart-line__price">${escapeHtml(tr("checkout.free"))}</span>
        </div>`,
      )
      .join("");
  });
}

function renderSummary() {
  const lines = basket.getLines();
  const subtotal = validation?.subtotal ?? basket.getSubtotal();
  const blocked = lines.some((line) => lineBlocked(line));
  const count = basket.getCount();
  document.querySelectorAll<HTMLElement>("[data-cart-subtotal]").forEach((node) => (node.textContent = money(subtotal)));
  document.querySelectorAll<HTMLElement>("[data-cart-total]").forEach((node) => (node.textContent = money(subtotal)));
  document.querySelectorAll<HTMLElement>("[data-cart-delivery]").forEach((node) => (node.textContent = "—"));
  document.querySelectorAll<HTMLElement>("[data-cart-count-label]").forEach((label) => {
    label.textContent = lines.length > 0 ? `· ${tr("cart.count", { count })}` : "";
  });

  const canCheckout = lines.length > 0 && !blocked;
  document.querySelectorAll<HTMLAnchorElement>("[data-cart-checkout]").forEach((link) => {
    link.setAttribute("aria-disabled", canCheckout ? "false" : "true");
    if (canCheckout) link.removeAttribute("tabindex");
    else link.setAttribute("tabindex", "-1");
  });

  document.querySelectorAll<HTMLElement>("[data-cart-validate-error]").forEach((node) => {
    node.hidden = !validationFailed;
    if (validationFailed) node.textContent = tr("cart.validateFailed");
  });

  renderFreeShipping(subtotal, lines.length > 0);
}

function renderFreeShipping(subtotal: number, hasLines: boolean) {
  const free = validation?.freeDelivery;
  const threshold = free?.threshold ?? config.freeShippingThreshold;
  const offerFree = Boolean(free?.fromOffer && free.qualified);
  document.querySelectorAll<HTMLElement>("[data-free-ship]").forEach((root) => {
    if (!hasLines || (!offerFree && (!threshold || threshold <= 0))) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    const qualified = offerFree || free?.qualified || (threshold ? subtotal >= threshold : false);
    const remaining = free?.remaining ?? (threshold ? Math.max(threshold - subtotal, 0) : 0);
    root.dataset.qualified = qualified ? "true" : "false";
    const text = qualified ? tr("cart.freeQualified") : tr("cart.freeProgress", { amount: money(remaining) });
    const textNode = root.querySelector<HTMLElement>("[data-free-ship-text]");
    if (textNode) textNode.textContent = text;
    const bar = root.querySelector<HTMLElement>("[data-free-ship-bar]");
    if (bar) bar.style.width = `${qualified ? 100 : threshold ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 0}%`;
  });
}

function renderAll() {
  renderBadges();
  renderLines();
  renderRewards();
  renderSummary();
}

async function refreshValidation() {
  const items = basket.toOrderItems();
  if (items.length === 0 || !config.cartEnabled) {
    validation = null;
    validationFailed = false;
    renderAll();
    return;
  }
  const answer = await quoter.quote({ items });
  // A slower, earlier answer never replaces a newer one.
  if (answer.status === "stale") return;
  validation = answer.status === "fresh" ? answer.quote : null;
  validationFailed = answer.status === "failed";
  renderAll();
}

function scheduleRefresh() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => void refreshValidation(), 250);
}

function openDrawer() {
  const drawer = findDrawer();
  if (!drawer) return;
  lastFocus = document.activeElement as HTMLElement | null;
  drawer.dataset.open = "true";
  drawer.setAttribute("aria-hidden", "false");
  drawer.inert = false;
  document.body.classList.add("has-drawer-open");
  window.setTimeout(() => drawer.querySelector<HTMLElement>("button[data-cart-close]")?.focus(), motionMs("--motion-drawer-focus-delay"));
  void refreshValidation();
}

function closeDrawer() {
  const drawer = findDrawer();
  if (!drawer) return;
  drawer.dataset.open = "false";
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;
  document.body.classList.remove("has-drawer-open");
  lastFocus?.focus();
}

function showToast(message: string) {
  const toast = document.querySelector<HTMLElement>("[data-toast]");
  const toastText = toast?.querySelector<HTMLElement>("[data-toast-text]");
  if (!toast || !toastText) return;
  toastText.textContent = message;
  toast.dataset.visible = "true";
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.dataset.visible = "false"), motionMs("--motion-toast-visible"));
}

function addFromElement(button: HTMLElement) {
  if (!config.cartEnabled) return;
  const form = button.closest<HTMLElement>("[data-product-form]");
  const read = (name: string) => {
    if (form) {
      const input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
      if (input) return input.value;
    }
    return button.dataset[name] ?? "";
  };
  const productId = read("productId");
  const productName = read("productName");
  if (!productId || !productName) return;
  const variantId = read("variantId") || null;
  const variantLabel = read("variantLabel") || null;
  const offerId = read("offerId") || undefined;
  const price = Number(read("pricePerUnit")) || 0;
  const href = read("href") || config.routes.catalog;
  const image = read("image") || "";
  const qty = Math.max(1, Math.min(MAX_BASKET_LINE_QUANTITY, Number(read("quantity")) || 1));
  const line = { productId, productName, unitPrice: price, href, image, ...(offerId ? { offerId } : {}) };
  // A variant chosen for each piece of an offer goes in as one line per variant, all or nothing.
  let pieces: CreateOrderVariantSelection[] = [];
  try {
    const parsed: unknown = JSON.parse(read("variantSelections") || "[]");
    if (Array.isArray(parsed)) pieces = parsed as CreateOrderVariantSelection[];
  } catch {
    pieces = [];
  }
  const before = basket.getLines();
  const added = addedLines(before, pieces.length > 0 ? basket.addSelections(line, pieces) : basket.addLine({ ...line, variantId, variantLabel, quantity: qty }));
  if (added.length === 0) {
    showToast(tr("cart.full"));
    return;
  }
  // What this tap put in, never the whole basket.
  storefrontTracking().addedToCart(added);
  void refreshValidation();
  if (button.dataset.buyNow === "true") {
    window.location.assign(config.routes.checkout);
    return;
  }
  if (findDrawer()) openDrawer();
  else showToast(tr("cart.added", { product: productName }));
}

function parseLine(element: HTMLElement) {
  return {
    productId: element.dataset.productId ?? "",
    variantId: element.dataset.variantId || null,
  };
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const add = target.closest<HTMLElement>("[data-add-to-cart]");
  if (add) {
    event.preventDefault();
    addFromElement(add);
    return;
  }

  const open = target.closest<HTMLElement>("[data-cart-open]");
  if (open && findDrawer()) {
    event.preventDefault();
    event.stopPropagation();
    openDrawer();
    return;
  }

  if (target.closest("[data-cart-close]")) {
    closeDrawer();
    return;
  }

  const lineEl = target.closest<HTMLElement>("[data-cart-line]");
  if (lineEl) {
    const { productId, variantId } = parseLine(lineEl);
    const key = basketLineKey(productId, variantId);
    const qtyInput = lineEl.querySelector<HTMLInputElement>("[data-cart-qty]");
    const step = target.closest<HTMLElement>("[data-cart-step]");
    if (step && qtyInput) {
      const direction = Number(step.dataset.cartStep) || 0;
      const next = Math.max(1, Math.min(MAX_BASKET_LINE_QUANTITY, Number(qtyInput.value || 1) + direction));
      basket.setQuantity(key, next);
      return;
    }
    if (target.closest("[data-cart-remove]")) {
      basket.removeLine(key);
      return;
    }
  }

  const checkout = target.closest<HTMLAnchorElement>("[data-cart-checkout]");
  if (checkout && checkout.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }
});

document.addEventListener("change", (event) => {
  const input = (event.target as HTMLElement).closest<HTMLInputElement>("[data-cart-qty]");
  if (!input) return;
  const lineEl = input.closest<HTMLElement>("[data-cart-line]");
  if (!lineEl) return;
  const { productId, variantId } = parseLine(lineEl);
  const max = Number(input.max) || MAX_BASKET_LINE_QUANTITY;
  const next = Math.max(1, Math.min(max, Number(input.value) || 1));
  basket.setQuantity(basketLineKey(productId, variantId), next);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && findDrawer()?.dataset.open === "true") closeDrawer();
});

basket.subscribe(() => {
  renderAll();
  scheduleRefresh();
});



if (document.querySelector("[data-clear-cart]")) {
  basket.clear();
  validation = null;
}

renderAll();
if (document.querySelector("[data-cart-page]") || findDrawer()) {
  void refreshValidation();
}

window.addEventListener("focus", () => scheduleRefresh());
