import { describe, expect, it } from "vitest";
import { code } from "./source";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { ActionError } from "astro:actions";
import { COUPON_REFUSAL_REASONS, WILAYAS, type OrderPlacement, type StoreConfig } from "@wocart/storefront";
import { createReadCache } from "@wocart/theme/astro";
import Sections from "../../src/components/surface/Sections.astro";
import { theme } from "../../src/theme/theme";
import { couponNotice } from "../../src/lib/coupon-notice";
import { otpMessage } from "../../src/lib/otp-message";
import { readThankYou, thankYouHref } from "@wocart/storefront";
import { readPlaceOrderOutcome } from "../../src/lib/order-outcome";
import { buildStoreContext } from "../../src/lib/context";
import { createTranslator } from "../../src/lib/i18n";
import { content } from "../../src/theme/content";
import { storeContext, storeDouble, testConfig } from "./fixtures";
import { PARAMS } from "./render";
import type { StoreClient } from "@wocart/storefront/server";

/** Every reason the platform names: a new one fails here until the theme words it. */
const REASONS = COUPON_REFUSAL_REASONS;
const money = (amount: number) => `${amount} DA`;

describe("coupon notice", () => {
  for (const locale of ["ar", "fr", "en"] as const) {
    const t = createTranslator(content[locale], locale);

    it(`words every refusal the platform sends, in ${locale}`, () => {
      const texts = REASONS.map((reason) => couponNotice({ applied: false, code: "X", reason, shortBy: 600 }, t, money).text);
      for (const text of texts) {
        expect(text).not.toMatch(/^coupon\./);
        expect(text.length).toBeGreaterThan(0);
      }
      // Each reason reads as its own sentence, not one generic refusal.
      expect(new Set(texts).size).toBe(REASONS.length);
    });

    it(`puts the missing amount in the minimum-subtotal hint, in ${locale}`, () => {
      expect(couponNotice({ applied: false, code: "X", reason: "below_minimum_subtotal", shortBy: 600 }, t, money).text).toContain("600 DA");
    });
  }

  const t = createTranslator(content.en, "en");

  it("tells a code that is wrong from a basket that does not qualify yet", () => {
    expect(couponNotice({ applied: false, code: "X", reason: "expired" }, t, money).tone).toBe("refused");
    expect(couponNotice({ applied: false, code: "X", reason: "below_minimum_quantity", shortBy: 2 }, t, money).tone).toBe("hint");
    expect(couponNotice({ applied: false, code: "X", reason: "identify_first" }, t, money).tone).toBe("hint");
  });

  it("reads an unknown reason as the general refusal", () => {
    const notice = couponNotice({ applied: false, code: "X", reason: "something_new" }, t, money);
    expect(notice).toEqual({ tone: "refused", text: content.en["coupon.refused"] });
  });

  it("shows what an applied code took off, or that delivery is free", () => {
    expect(couponNotice({ applied: true, code: "X", discount: 240, freeShipping: false }, t, money).text).toContain("240 DA");
    expect(couponNotice({ applied: true, code: "X", discount: 0, freeShipping: true }, t, money).text).toBe(content.en["coupon.appliedFreeShipping"]);
  });
});

describe("order outcome", () => {
  const store = buildStoreContext(testConfig("fr"), "fr", "/", {} as StoreClient);
  const t = createTranslator(store.content, store.locale);
  const order = { orderId: "o-1", orderNumber: "ORD-1", price: 2400, deliveryFee: 500, total: 2900, couponDiscount: 0 };

  it("sends a placed order to the thank-you page with only its number, total and id", () => {
    const outcome = readPlaceOrderOutcome({ data: { status: "placed", order } }, store, t);
    expect(outcome.redirect).toBe("/fr/thank-you?order=ORD-1&total=2900&oid=o-1");
    expect(readThankYou(new URL(`https://shop.dz${outcome.redirect}`))).toEqual({ orderNumber: "ORD-1", orderId: "o-1", total: 2900 });
  });

  it("keeps the shopper's details out of the thank-you link", () => {
    const href = thankYouHref(order, store);
    expect(href).not.toMatch(/phone|name|wilaya|address/i);
  });

  it("is quiet when the form was not posted", () => {
    expect(readPlaceOrderOutcome(undefined, store, t)).toEqual({ redirect: null, fieldErrors: {}, notice: "", couponRefusal: null });
  });

  it("returns a refused code to the code box, not to the thank-you page", () => {
    const outcome = readPlaceOrderOutcome({ data: { status: "coupon-refused", couponRefusal: { reason: "expired" } } }, store, t);
    expect(outcome).toEqual({ redirect: null, fieldErrors: {}, notice: "", couponRefusal: { reason: "expired" } });
  });

  it("answers refused fields with the store's sentences, never the server's", () => {
    // The shape a refused field reaches the page in, after the action's round trip.
    const error = {
      type: "AstroActionInputError",
      issues: [{ path: ["phone"], message: "Invalid phone format (server)" }, { path: ["wilayaId"], message: "Expected number (server)" }],
      fields: { phone: ["Invalid phone format (server)"], wilayaId: ["Expected number (server)"] },
    };
    const outcome = readPlaceOrderOutcome({ error }, store, t);
    expect(outcome.fieldErrors).toEqual({ phone: content.fr["checkout.invalidField"], wilayaId: content.fr["checkout.required"] });
    expect(outcome.notice).toBe(content.fr["checkout.fixFields"]);
    expect(JSON.stringify(outcome)).not.toContain("(server)");
  });

  it("puts a field the server refused on that field", () => {
    const outcome = readPlaceOrderOutcome({ data: { status: "invalid-fields", fields: { communeId: "choose", address: "invalid" } } }, store, t);
    expect(outcome.fieldErrors).toEqual({ communeId: content.fr["checkout.required"], address: content.fr["checkout.invalidField"] });
  });

  it("names the product that ran out or can no longer be ordered", () => {
    expect(readPlaceOrderOutcome({ data: { status: "out-of-stock", productName: "Robe" } }, store, t).notice).toBe("« Robe » n'est pas disponible dans la quantité demandée. Réduisez la quantité ou choisissez une autre option.");
    expect(readPlaceOrderOutcome({ data: { status: "out-of-stock", productName: null } }, store, t).notice).toBe(content.fr["checkout.outOfStock"]);
    expect(readPlaceOrderOutcome({ data: { status: "product-unavailable", productName: "Sac" } }, store, t).notice).toBe("« Sac » n'est plus disponible à la commande.");
  });

  it("gives the reference to quote when the order could not be sent", () => {
    expect(readPlaceOrderOutcome({ data: { status: "failed", reference: "req-42" } }, store, t).notice).toContain("req-42");
    expect(readPlaceOrderOutcome({ error: new ActionError({ code: "INTERNAL_SERVER_ERROR", message: "SKU 42 out of stock" }) }, store, t)).toEqual({ redirect: null, fieldErrors: {}, notice: content.fr["checkout.failed"], couponRefusal: null });
  });

  /** Every refusal the SDK names: each its own sentence in every language, never a key or the server's words. */
  const refusals = [
    { status: "out-of-stock", productName: null },
    { status: "out-of-stock", productName: "Robe" },
    { status: "product-unavailable", productName: null },
    { status: "product-unavailable", productName: "Robe" },
    { status: "delivery-unavailable" },
    { status: "bot-check-failed" },
    { status: "phone-not-verified" },
    { status: "invalid-fields", fields: { phone: "invalid" } },
    { status: "failed", reference: null },
    { status: "failed", reference: "req-42" },
  ] as const satisfies readonly Exclude<OrderPlacement, { status: "placed" | "coupon-refused" }>[];

  for (const locale of ["ar", "fr", "en"] as const) {
    it(`words every refused order in its own sentence, in ${locale}`, () => {
      const local = buildStoreContext(testConfig(locale), locale, "/", {} as StoreClient);
      const say = createTranslator(local.content, locale);
      const notices = refusals.map((data) => readPlaceOrderOutcome({ data }, local, say).notice);
      for (const notice of notices) expect(notice).toMatch(/^(?!checkout\.)[^{}]+$/);
      expect(new Set(notices).size).toBe(refusals.length);
    });
  }

});

describe("a refused order", () => {
  const outcome = { redirect: null, fieldErrors: { phone: "PHONE-WORDS" }, notice: "NOTICE-WORDS", couponRefusal: null };

  for (const surface of ["product", "landing", "checkout"]) {
    it(`is said on the ${surface} page's order form, with the field to fix`, async () => {
      const document = theme.surfaces!.find((entry) => entry.key === surface)!.document;
      const container = await AstroContainer.create();
      const html = await container.renderToString(Sections, {
        props: { surface, document, params: PARAMS[surface] ?? { surface }, reads: createReadCache() },
        locals: { store: storeContext("fr", storeDouble()), placeOrderOutcome: outcome } as unknown as App.Locals,
      });
      const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
      expect(form).toMatch(/role="alert"[^]*NOTICE-WORDS/);
      expect(form).toMatch(/name="phone"[^>]*aria-invalid="true"[^]*PHONE-WORDS/);
    });
  }
});

describe("the order form's delivery fields", () => {
  const productDocument = theme.surfaces!.find((surface) => surface.key === "product")!.document;
  const checkoutForm = testConfig().checkoutForm;

  /** The product page's order form, for a store whose checkout is set as given. */
  async function orderForm(overrides: Partial<StoreConfig> = {}) {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Sections, {
      props: { surface: "product", document: productDocument, params: { handle: "linen-shirt" }, reads: createReadCache() },
      locals: { store: storeContext("fr", undefined, overrides) } as unknown as App.Locals,
    });
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(form).toContain("data-order-form");
    return form;
  }
  const deliveryTypes = (form: string) => [...form.matchAll(/name="deliveryType" value="([a-z_]+)"/g)].map((match) => match[1]);

  it("offers every wilaya, and the communes only once a wilaya is chosen", async () => {
    const form = await orderForm();
    const wilaya = form.slice(form.indexOf("data-wilaya"), form.indexOf("</select>", form.indexOf("data-wilaya")));
    expect([...wilaya.matchAll(/<option value="(\d+)"/g)].map((match) => Number(match[1]))).toEqual(WILAYAS.map((entry) => entry.id));
    expect(form).toMatch(/<select[^>]*name="communeId"[^>]*\bdisabled\b/);
  });

  it("offers only the delivery types the store opens, home first", async () => {
    expect(deliveryTypes(await orderForm())).toEqual(["home", "stop_desk"]);
    expect(deliveryTypes(await orderForm({ checkoutForm: { ...checkoutForm, deliveryOptions: { home: false, stopDesk: true } } }))).toEqual(["stop_desk"]);
    expect(deliveryTypes(await orderForm({ checkoutForm: { ...checkoutForm, deliveryOptions: { home: true, stopDesk: false } } }))).toEqual(["home"]);
  });

  it("asks for the address, email and notes as the store's checkout says", async () => {
    const hidden = await orderForm({ checkoutForm: { ...checkoutForm, address: "hidden", email: "hidden", notes: "hidden" } });
    expect(hidden).not.toMatch(/name="(address|email|notes)"/);
    const required = await orderForm({ checkoutForm: { ...checkoutForm, address: "required", email: "required" } });
    expect(required).toMatch(/name="address"[^>]*\brequired\b/);
    expect(required).toMatch(/name="email"[^>]*\brequired\b/);
  });

  it("adds the merchant's own fields, a phone check and the bot check only when the store turns them on", async () => {
    const plain = await orderForm();
    expect(plain).not.toContain("data-otp-step");
    expect(plain).not.toContain("cf-turnstile");
    expect(plain).not.toContain("data-custom-field=");
    const customFields = [{ id: "cf-size", label: "Taille", type: "select" as const, required: true, options: ["S", "M"] }];
    const full = await orderForm({ otpEnabled: true, turnstileEnabled: true, turnstileSiteKey: "0x-test-site-key", checkoutForm: { ...checkoutForm, customFields } });
    expect(full).toContain("data-otp-step");
    expect(full).toContain('data-sitekey="0x-test-site-key"');
    expect(full).toContain('name="turnstileToken"');
    expect(full).toMatch(/data-custom-field="cf-size"[\s\S]*Taille[\s\S]*<option value="M">M<\/option>/);
  });
});

describe("the phone check's words", () => {
  const t = createTranslator(content.fr, "fr");
  const state = (status: string, over: { attemptsRemaining?: number | null; isTerminal?: boolean } = {}) => ({ status, attemptsRemaining: null, isTerminal: false, ...over });

  it("says what the machine is doing, in the store's words", () => {
    expect(otpMessage(state("code_sent"), t)).toBe(content.fr["checkout.otpHint"]);
    expect(otpMessage(state("verified"), t)).toBe(content.fr["checkout.otpVerified"]);
    expect(otpMessage(state("bypassed"), t)).toBe(content.fr["checkout.otpUnavailable"]);
    expect(otpMessage(state("idle"), t)).toBe("");
  });

  it("counts the attempts left, and says when the code is spent", () => {
    expect(otpMessage(state("error", { attemptsRemaining: 2 }), t)).toBe(t("checkout.otpAttempts", { count: 2 }));
    expect(otpMessage(state("error", { attemptsRemaining: 0 }), t)).toBe(content.fr["checkout.otpError"]);
    expect(otpMessage(state("error", { isTerminal: true, attemptsRemaining: 2 }), t)).toBe(content.fr["checkout.otpExpired"]);
  });
});

describe("the phone picker", () => {
  it("offers a themed list for a long choice on a phone, leaves the placeholder out, and keeps the native select", () => {
    const picker = code.find((file) => file.path === "scripts/checkout/picker.ts");
    expect(picker, "the picker module").toBeTruthy();
    expect(picker!.text).toMatch(/pointer: coarse/);
    const form = code.find((file) => file.path === "scripts/order-form.ts")!.text;
    expect(form).toMatch(/bindPickers\(form\)/);
    const order = code.find((file) => file.path === "components/checkout/OrderForm.astro")!.text;
    expect(order).toMatch(/<option value="" data-placeholder>\{t\("checkout\.wilayaPlaceholder"\)\}<\/option>/);
    expect(order).toMatch(/<option value="" data-placeholder>\{t\("checkout\.communePlaceholder"\)\}<\/option>/);
  });
});
