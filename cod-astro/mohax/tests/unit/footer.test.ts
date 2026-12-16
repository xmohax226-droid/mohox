/**
 * The footer and header show the store as its settings describe it: the logo
 * uploaded in Settings (resized, in its own proportions) or the store's name,
 * and the social pages the merchant added, each opening in a new tab that
 * cannot reach back to the store.
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import Footer from "../../src/components/shell/Footer.astro";
import Header from "../../src/components/shell/Header.astro";
import { storeContext, storeDouble } from "./fixtures";

const logo = { key: "brand/logo.png", url: "https://media.example.test/brand/logo.png", width: 600, height: 150 };

async function render(component: typeof Footer, overrides: Parameters<typeof storeContext>[2] = {}) {
  const container = await AstroContainer.create();
  return container.renderToString(component, { props: {}, locals: { store: storeContext("ar", storeDouble(), overrides) } as unknown as App.Locals });
}

describe("the store's logo", () => {
  for (const [place, component, height] of [["header", Header, 42], ["footer", Footer, 48]] as const) {
    it(`shows in the ${place} in its own proportions, or the store's name without one`, async () => {
      const withLogo = await render(component, { logo } as never);
      expect(withLogo).toMatch(new RegExp(`<img[^>]*alt="متجر الاختبار"[^>]*width="${height * 4}"[^>]*height="${height}"`));
      const without = await render(component, { logo: null } as never);
      expect(without).not.toMatch(/<img[^>]*alt="متجر الاختبار"/);
      expect(without).toContain(">متجر الاختبار</span>");
    });
  }
});

describe("the footer's social links", () => {
  const social = (href: string, network = "instagram", label = "") => ({ id: `s-${network}`, props: { network, href, label } });

  it("open each page the merchant added in a new tab, never leaving the store reachable", async () => {
    const html = await render(Footer, { themeSettings: { socialLinks: [social("https://instagram.com/store"), social("https://tiktok.com/@store", "tiktok", "TikTok")] } } as never);
    expect(html.match(/<a href="https:\/\/(instagram|tiktok)\.com[^"]*" target="_blank" rel="noopener noreferrer"/g)).toHaveLength(2);
  });

  it("skip a link without an address", async () => {
    const html = await render(Footer, { themeSettings: { socialLinks: [social("")] } } as never);
    expect(html).not.toContain("footer__social");
  });
});

describe("the footer's contact column", () => {
  it("shows only the ways to reach the store its settings hold, and no column without one", async () => {
    const none = await render(Footer);
    expect(none).not.toContain("footer__contact");
    const html = await render(Footer, { contact: { phone: "0555 12 34 56", email: null, address: null } } as never);
    expect(html).toContain('href="tel:0555123456"');
    expect(html).not.toContain("mailto:");
  });
});
