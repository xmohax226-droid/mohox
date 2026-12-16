/**
 * The store's own pages — contact, search, order tracking, checkout — are
 * surfaces the merchant edits like any other. Contact shows only what the
 * store has: its WhatsApp from the App, its phone, email and address from its
 * own details, the merchant's hours and note in the page's language. Every
 * WhatsApp link carries the page's message, in the theme's words until the
 * merchant writes theirs.
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { createReadCache } from "@wocart/theme/astro";
import { schemeClass } from "@wocart/theme";
import type { StoreConfig, StoreWhatsAppWidget } from "@wocart/storefront";
import Sections from "../../src/components/surface/Sections.astro";
import { content } from "../../src/theme/content";
import { landingPage, storeContext, storeDouble } from "./fixtures";

const WIDGET: StoreWhatsAppWidget = {
  href: "https://wa.me/213551234567",
  agentName: null,
  caption: null,
  avatarUrl: null,
  welcomeMessage: null,
  launcherLabel: null,
  ctaLabel: null,
  prefillGeneral: null,
  prefillProduct: null,
  thankYouButtonLabel: null,
  prefillThankYou: null,
  accent: "whatsapp",
  position: "right",
  attention: false,
  surfaces: { home: true, catalog: true, product: true, pages: true, thankYou: true, checkout: true, landing: true },
};

async function render(surface: string, options: { locale?: string; document?: unknown; params?: Record<string, string>; config?: Partial<StoreConfig>; search?: (text: string) => unknown } = {}) {
  const client = storeDouble();
  const searched: string[] = [];
  (client.products as unknown as { search: unknown }).search = async (text: string) => {
    searched.push(text);
    return options.search?.(text) ?? { items: [], hasNext: false, total: 0 };
  };
  const container = await AstroContainer.create();
  const html = await container.renderToString(Sections, {
    props: { surface, document: options.document ?? null, params: { surface, ...options.params }, reads: createReadCache() },
    locals: { store: storeContext(options.locale ?? "fr", client, options.config) } as unknown as App.Locals,
    request: new Request(`https://boutique.test/${options.locale ?? "fr"}/${surface}`),
  });
  return { html, searched };
}

const contact = (props: Record<string, unknown>) => ({ version: 1, surface: "contact", sections: [{ id: "contact-main", type: "contact-main", props }] });
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]!.replaceAll("&amp;", "&"));

describe("the contact page", () => {
  it("shows each way to reach the store it has, from the store's own details", async () => {
    const { html } = await render("contact", { config: { whatsapp: WIDGET, contact: { phone: "0551 23 45 67", email: "bonjour@boutique.dz", address: "Bab Ezzouar, Alger" } } });
    const whatsapp = hrefs(html).find((href) => href.startsWith(WIDGET.href))!;
    expect(new URL(whatsapp).searchParams.get("text")).toBe(content.fr["whatsapp.general"]);
    expect(hrefs(html)).toEqual(expect.arrayContaining(["tel:0551234567", "mailto:bonjour@boutique.dz"]));
    expect(html).toContain("Bab Ezzouar, Alger");
    expect(html).not.toContain('class="contact-none"');
  });

  it("claims no hours the merchant did not write, and says when the store set no way at all", async () => {
    const { html } = await render("contact");
    expect(html).not.toContain(content.fr["contact.hoursTitle"]);
    expect(html).toContain('class="contact-none"');
  });

  it("shows the merchant's hours and note in the page's language", async () => {
    const { html } = await render("contact", { document: contact({ hours: { ar: "من السبت إلى الخميس", fr: "Du samedi au jeudi, 9 h – 18 h" }, note: { fr: "Fermé les jours fériés." } }) });
    expect(html).toContain(content.fr["contact.hoursTitle"]);
    expect(html).toContain("Du samedi au jeudi, 9 h – 18 h");
    expect(html).toContain("Fermé les jours fériés.");
    expect(html).not.toContain("من السبت");
  });

  it("lists the store's pages beneath, unless the merchant hides them", async () => {
    expect(hrefs((await render("contact")).html)).toContain("/fr/pages/terms");
    expect(hrefs((await render("contact", { document: contact({ showPages: false }) })).html)).not.toContain("/fr/pages/terms");
  });
});

describe("the search page", () => {
  it("lists what the platform finds for the shopper's words, and asks nothing for none", async () => {
    const found = await render("search", { params: { q: "  bodies " } });
    expect(found.searched).toEqual(["bodies"]);
    expect(found.html).toContain('action="/fr/search"');
    const none = await render("search");
    expect(none.searched).toEqual([]);
    expect(none.html).toContain(content.fr["search.hint"]);
  });
});

describe("the order-tracking and checkout pages", () => {
  it("ask for the order's number and phone, with the merchant's title", async () => {
    const { html } = await render("track-order", { document: { version: 1, surface: "track-order", sections: [{ id: "track-order-main", type: "track-order-main", props: { title: { fr: "Où est ma commande ?" } } }] } });
    expect(html).toContain("Où est ma commande ?");
    expect(html).toContain('name="orderNumber"');
    expect(html).toContain('name="phone"');
  });

  it("place the basket's order form under the merchant's title", async () => {
    const { html } = await render("checkout", { document: { version: 1, surface: "checkout", sections: [{ id: "checkout-main", type: "checkout-main", props: { title: { fr: "Finaliser" } } }] } });
    expect(html).toContain("Finaliser");
    expect(html).toContain("<form");
  });
});

describe("every WhatsApp link", () => {
  it("starts the chat on the page's subject, in the merchant's words when they wrote some", async () => {
    const container = await AstroContainer.create();
    const { default: StoreLayout } = await import("../../src/layouts/StoreLayout.astro");
    const store = storeContext("fr", storeDouble(), { whatsapp: { ...WIDGET, prefillProduct: "Bonjour, {product} ?" } });
    const html = await container.renderToString(StoreLayout, {
      props: { whatsappProduct: landingPage.product!.name },
      locals: { store } as unknown as App.Locals,
      request: new Request("https://boutique.test/fr/products/shirt"),
    });
    const launcher = /<a class="wa__cta" href="([^"]+)"/.exec(html)![1]!.replaceAll("&amp;", "&");
    expect(new URL(launcher).searchParams.get("text")).toBe(`Bonjour, ${landingPage.product!.name} ?`);
    // A link elsewhere on the page is about the store, not the product.
    const footer = hrefs(html).filter((href) => href.startsWith(WIDGET.href) && href !== launcher);
    expect(footer.length).toBeGreaterThan(0);
    for (const href of footer) expect(new URL(href).searchParams.get("text")).toBe(content.fr["whatsapp.general"]);
  });
});

describe("the page's colors", () => {
  async function bodyOf(themeSettings: Record<string, unknown>) {
    const container = await AstroContainer.create();
    const { default: StoreLayout } = await import("../../src/layouts/StoreLayout.astro");
    const html = await container.renderToString(StoreLayout, {
      locals: { store: storeContext("ar", storeDouble(), { themeSettings }) } as unknown as App.Locals,
      request: new Request("https://boutique.test/"),
    });
    return /<body class="([^"]*)"/.exec(html)![1]!;
  }

  it("wear the scheme the merchant picks for the page, the light one until they do", async () => {
    expect(await bodyOf({})).toContain(schemeClass("light"));
    const dark = await bodyOf({ pageScheme: "dark" });
    expect(dark).toContain(schemeClass("dark"));
    expect(dark).not.toContain(schemeClass("light"));
  });
});
