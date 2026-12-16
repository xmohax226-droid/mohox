/**
 * A product on the page: its photos, the options, the offer tiles or the
 * quantity, and a variant for each piece of a multi-piece offer. The choice
 * is written into the fields the order form and the basket read, and the
 * prices follow the chosen variant. The phone's sticky bar shows what the
 * choice costs — the server's quote once the form has it.
 */
import {
  formatMoney,
  getOfferTierView,
  initialVariant,
  optionStates,
  pickOption,
  variantFor,
  type OptionSelection,
  storefrontTracking,
} from "@wocart/storefront";
import type { BrowserProduct } from "@/lib/products";
import { ORDER_QUOTE_EVENT, PRODUCT_CHANGE_EVENT } from "./events";
import { bindEach } from "@wocart/theme/lifecycle";
import { readPublicConfig, translate } from "./public-config";

const config = readPublicConfig();
const tr = (key: string, values?: Record<string, string | number>) => translate(config, key, values);
const money = (amount: number) => formatMoney(Math.round(amount), { symbol: config.symbol, locale: config.localeTag, decimals: 0 });
const labelOf = (variations: Readonly<Record<string, string>> | undefined) => Object.values(variations ?? {}).filter((value) => value !== "Default Title").join(" · ");

bindEach<HTMLElement>("[data-product]", (root) => {
  const dataNode = root.querySelector<HTMLScriptElement>("[data-product-data]");
  if (!dataNode?.textContent) return;
  const product = JSON.parse(dataNode.textContent) as BrowserProduct;
  const catalog = { variants: product.variants, trackInventory: product.trackInventory, variantOptions: product.variantOptions };
  let variant = initialVariant(catalog);
  let selection: OptionSelection = { ...(variant?.variations ?? {}) };

  const all = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector));
  const optionButtons = all<HTMLButtonElement>("[data-option]");
  const tiles = all<HTMLLabelElement>("[data-tile]");
  const units = root.querySelector<HTMLElement>("[data-offer-units]");
  const unitRows = root.querySelector<HTMLElement>("[data-offer-unit-rows]");
  const unitTemplate = root.querySelector<HTMLTemplateElement>("[data-offer-unit-template]");
  const qtyInput = root.querySelector<HTMLInputElement>("[data-qty-input]");
  const mobileBar = root.querySelector<HTMLElement>("[data-mobile-buy]");
  const mobileTotal = root.querySelector<HTMLElement>("[data-mobile-total]");
  /** The variant each piece of the chosen tile is ordered in, by its options. */
  let pieces: OptionSelection[] = [];
  /** Pieces the shopper set by hand keep their choice when the main options change. */
  const touched = new Set<number>();

  const price = () => variant?.price ?? product.price;
  const compare = () => variant?.compareAtPrice ?? product.compareAtPrice ?? null;
  const chosenTile = () => tiles.find((tile) => tile.querySelector<HTMLInputElement>("input")?.checked && !tile.hidden) ?? null;
  const quantity = () => {
    const tile = chosenTile();
    if (tile) return Number(tile.dataset.quantity) || 1;
    return Math.max(1, Math.min(Number(qtyInput?.max) || 100, Number(qtyInput?.value) || 1));
  };
  const setField = (name: string, value: string) => all<HTMLInputElement>(`input[type="hidden"][name="${name}"]`).forEach((input) => (input.value = value));
  const stockOf = (candidate = variant) => (candidate ? candidate.inventory : product.inventory);
  const soldOut = () => product.trackInventory && stockOf() <= 0;

  function paintOptions() {
    const states = optionStates(catalog, selection);
    for (const button of optionButtons) {
      const name = button.dataset.option ?? "";
      const value = button.dataset.value ?? "";
      const state = states[name]?.[value] ?? "unavailable";
      button.dataset.state = state;
      button.disabled = state === "unavailable";
      button.setAttribute("aria-pressed", selection[name] === value ? "true" : "false");
    }
    all<HTMLElement>("[data-option-chosen]").forEach((node) => (node.textContent = selection[node.dataset.optionChosen ?? ""] ?? ""));
  }

  function paintPrice() {
    const now = price();
    const before = compare();
    const discounted = before !== null && before > now;
    all<HTMLElement>("[data-product-price]").forEach((node) => (node.textContent = money(now)));
    all<HTMLElement>("[data-product-compare]").forEach((node) => {
      node.textContent = discounted ? money(before) : "";
      node.hidden = !discounted;
    });
    const percent = discounted ? Math.round((1 - now / before) * 100) : 0;
    all<HTMLElement>("[data-product-save]").forEach((node) => {
      node.textContent = discounted ? tr("product.save", { percent }) : "";
      node.hidden = !discounted;
    });
    all<HTMLElement>("[data-gallery-sticker]").forEach((node) => {
      node.textContent = `−${percent}%`;
      node.hidden = !discounted;
    });
  }

  function paintStock() {
    const stock = root.querySelector<HTMLElement>("[data-stock]");
    const out = soldOut();
    if (stock) {
      const low = !out && product.trackInventory && stock.dataset.lowAlert === "true" && stockOf() <= Math.max(product.lowStockThreshold, 1);
      stock.dataset.out = out ? "true" : "false";
      stock.dataset.low = low ? "true" : "false";
      const text = stock.querySelector<HTMLElement>("[data-stock-text]");
      if (text) text.textContent = out ? tr("product.soldOut") : low ? tr("product.lowStock", { count: stockOf() }) : tr("common.inStock");
    }
    all<HTMLButtonElement>("[data-add-to-cart], [data-checkout-submit]").forEach((button) => {
      button.disabled = out;
    });
    if (qtyInput && product.trackInventory) qtyInput.max = String(Math.max(1, Math.min(100, stockOf())));
  }

  /** Tiles tied to another variant hide; a hidden choice falls back to the first tile shown. */
  function showTiles() {
    for (const tile of tiles) tile.hidden = Boolean(tile.dataset.variant) && tile.dataset.variant !== variant?.id;
    if (tiles.length > 0 && !chosenTile()) {
      const first = tiles.find((tile) => !tile.hidden)?.querySelector<HTMLInputElement>("input");
      if (first) first.checked = true;
    }
    tiles.forEach((tile) => tile.classList.toggle("is-chosen", tile === chosenTile()));
  }

  /** What the chosen pieces cost at their own variants' prices; null until each piece is one that exists. */
  function piecesPrice(): number | null {
    if (pieces.length === 0) return null;
    const matched = pieces.map((piece) => variantFor(product.variants, piece));
    return matched.every(Boolean) ? matched.reduce((sum, match) => sum + match!.price, 0) : null;
  }

  /** Each tile's price at the chosen variant; the chosen tile at the variant of each of its pieces. */
  function priceTiles() {
    for (const tile of tiles) {
      const offer = product.offers.find((candidate) => candidate.id === tile.dataset.offer);
      if (tile.dataset.fixed === "true") continue;
      const view = offer ? getOfferTierView(offer, price(), compare()) : null;
      const ownPieces = tile === chosenTile() ? piecesPrice() : null;
      const amount = ownPieces ?? (view ? view.price : price() * (Number(tile.dataset.quantity) || 1));
      const crossed = view ? view.comparePrice : compare();
      tile.querySelector<HTMLElement>("[data-tile-price]")!.textContent = money(amount);
      const was = tile.querySelector<HTMLElement>("[data-tile-compare]");
      if (was) {
        was.hidden = !(crossed !== null && crossed > amount);
        was.textContent = was.hidden ? "" : money(crossed!);
      }
      const save = tile.querySelector<HTMLElement>("[data-tile-save]");
      if (save && view) {
        save.hidden = view.savingsAmount <= 0;
        save.textContent = save.hidden ? "" : tr("offer.saving", { amount: money(view.savingsAmount) });
      }
    }
  }

  /** A multi-piece tile on a product with options: one row of options per piece. */
  function paintPieces() {
    const tile = chosenTile();
    const count = quantity();
    const perPiece = Boolean(units && unitRows && unitTemplate && tile && count > 1 && !tile.dataset.variant);
    if (units) units.hidden = !perPiece;
    if (!perPiece || !unitRows || !unitTemplate) {
      pieces = [];
      touched.clear();
      unitRows?.replaceChildren();
      return;
    }
    pieces = Array.from({ length: count }, (_, index) => (touched.has(index) && pieces[index] ? pieces[index]! : { ...selection }));
    unitRows.replaceChildren(
      ...pieces.map((piece, index) => {
        const row = unitTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
        row.querySelector<HTMLElement>("[data-offer-unit-label]")!.textContent = tr("offer.piece", { n: index + 1 });
        const states = optionStates(catalog, piece);
        row.querySelectorAll<HTMLButtonElement>("[data-unit-option]").forEach((button) => {
          const name = button.dataset.unitOption ?? "";
          const value = button.dataset.value ?? "";
          const state = states[name]?.[value] ?? "unavailable";
          button.dataset.state = state;
          button.disabled = state === "unavailable";
          button.setAttribute("aria-pressed", piece[name] === value ? "true" : "false");
          button.addEventListener("click", () => {
            const picked = pickOption(catalog, piece, name, value);
            if (!picked.variant) return;
            pieces[index] = picked.selection;
            touched.add(index);
            update();
          });
        });
        return row;
      }),
    );
  }

  function writeFields() {
    const tile = chosenTile();
    setField("variantId", variant?.id ?? "");
    setField("variantLabel", labelOf(variant?.variations));
    setField("pricePerUnit", String(price()));
    setField("quantity", String(quantity()));
    setField("offerId", tile?.dataset.offer ?? "");
    const selections = pieces
      .map((piece) => variantFor(product.variants, piece))
      .filter((match): match is NonNullable<typeof match> => match !== null)
      .map((match) => ({ variantId: match.id, variantLabel: labelOf(match.variations) }));
    setField("variantSelections", JSON.stringify(selections.length === pieces.length ? selections : []));
  }

  /** What the choice costs before the server answers: a tier's own price, else the unit price times the pieces. */
  function estimate(): number {
    const tile = chosenTile();
    if (tile?.dataset.fixed === "true") return Number(tile.dataset.price) || price() * quantity();
    const own = piecesPrice();
    if (own !== null) return own;
    const offer = product.offers.find((candidate) => candidate.id === tile?.dataset.offer);
    return offer ? getOfferTierView(offer, price(), compare()).price : price() * quantity();
  }

  function update() {
    paintOptions();
    paintPrice();
    showTiles();
    paintPieces();
    priceTiles();
    paintStock();
    writeFields();
    if (mobileTotal) mobileTotal.textContent = money(estimate());
    root.dispatchEvent(new CustomEvent(PRODUCT_CHANGE_EVENT, { bubbles: true }));
  }

  optionButtons.forEach((button) =>
    button.addEventListener("click", () => {
      const picked = pickOption(catalog, selection, button.dataset.option ?? "", button.dataset.value ?? "");
      if (!picked.variant) return;
      selection = { ...picked.selection };
      variant = picked.variant;
      if (variant.imageId) showImageId(variant.imageId);
      update();
    }),
  );
  tiles.forEach((tile) => tile.querySelector("input")?.addEventListener("change", () => {
    touched.clear();
    update();
  }));
  const step = (by: number) => {
    if (!qtyInput) return;
    qtyInput.value = String(Math.max(1, Math.min(Number(qtyInput.max) || 100, (Number(qtyInput.value) || 1) + by)));
    update();
  };
  root.querySelector("[data-qty-minus]")?.addEventListener("click", () => step(-1));
  root.querySelector("[data-qty-plus]")?.addEventListener("click", () => step(1));
  qtyInput?.addEventListener("change", () => step(0));

  root.addEventListener(ORDER_QUOTE_EVENT, (event) => {
    const subtotal = (event as CustomEvent<{ subtotal: number }>).detail?.subtotal;
    if (mobileTotal && Number.isFinite(subtotal)) mobileTotal.textContent = money(subtotal);
  });

  // ── Photos ──────────────────────────────────────────────────────────────
  const track = root.querySelector<HTMLElement>("[data-gallery-track]");
  const slides = all<HTMLElement>(".gallery__slide");
  const thumbs = all<HTMLButtonElement>("[data-gallery-index]");
  const counter = root.querySelector<HTMLElement>("[data-gallery-current]");
  let current = 0;
  const mark = (index: number) => {
    current = index;
    thumbs.forEach((thumb, at) => thumb.setAttribute("aria-current", at === index ? "true" : "false"));
    if (counter) counter.textContent = String(index + 1);
  };
  const show = (index: number) => {
    const slide = slides[(index + slides.length) % slides.length];
    if (!slide) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    slide.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "center" });
    mark(slides.indexOf(slide));
  };
  function showImageId(imageId: string) {
    const index = slides.findIndex((slide) => slide.dataset.imageId === imageId);
    if (index >= 0) show(index);
  }
  if (track && slides.length > 1 && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) mark(slides.indexOf(entry.target as HTMLElement));
      },
      { root: track, threshold: 0.6 },
    );
    slides.forEach((slide) => seen.observe(slide));
  }
  thumbs.forEach((thumb) => thumb.addEventListener("click", () => show(Number(thumb.dataset.galleryIndex) || 0)));
  root.querySelector("[data-gallery-prev]")?.addEventListener("click", () => show(current - 1));
  root.querySelector("[data-gallery-next]")?.addEventListener("click", () => show(current + 1));
  track?.addEventListener("keydown", (event) => {
    const rtl = getComputedStyle(track).direction === "rtl";
    if (event.key === "ArrowRight") show(current + (rtl ? -1 : 1));
    else if (event.key === "ArrowLeft") show(current + (rtl ? 1 : -1));
    else return;
    event.preventDefault();
  });

  // ── The phone's sticky bar: away while any of the order form is on screen or above it ──
  const form = root.querySelector<HTMLElement>("[data-order-scope]");
  if (mobileBar && form && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry) return;
      mobileBar.dataset.visible = entry.isIntersecting || entry.boundingClientRect.top < 0 ? "false" : "true";
    }).observe(form);
  }

  update();
  if (root.dataset.viewContent === "true") storefrontTracking().productViewed({ productId: product.id, price: price() });
});
