/**
 * The thank-you page is a surface the merchant edits like any other: the
 * order's confirmation shows the order the link names, in the merchant's
 * words, with the ways on they keep, and other sections can follow it.
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { createReadCache } from "@wocart/theme/astro";
import Sections from "../../src/components/surface/Sections.astro";
import { ORDER_EXAMPLE } from "../../src/lib/order-outcome";
import { content } from "../../src/theme/content";
import { storeContext } from "./fixtures";

async function render(document: unknown, params: Record<string, string>, preview = false) {
  const container = await AstroContainer.create();
  return container.renderToString(Sections, {
    props: { surface: "thank-you", document, params, reads: createReadCache(), preview },
    locals: { store: storeContext("ar") } as unknown as App.Locals,
  });
}

const page = (props: Record<string, unknown>, more: unknown[] = []) => ({
  version: 1,
  surface: "thank-you",
  sections: [{ id: "thank-you-main", type: "thank-you-main", props }, ...more],
});

describe("the thank-you page", () => {
  it("confirms the order its link names, with the theme's words until the merchant edits them", async () => {
    const html = await render(null, { orderNumber: "ORD-20261031-0007", total: "4800" });
    expect(html).toContain("ORD-20261031-0007");
    expect(html).toContain("4.800");
    expect(html).toContain(content.ar["thankYou.title"]);
    expect(html).toMatch(/href="\/track-order\?order=ORD-20261031-0007"/);
  });

  it("says what the merchant wrote, and shows only the ways on they keep", async () => {
    const html = await render(page({ title: { ar: "وصلنا طلبك يا غالي" }, showTrack: false, showContinue: false }), { orderNumber: "ORD-20261031-0007", total: "" });
    expect(html).toContain("وصلنا طلبك يا غالي");
    expect(html).not.toContain("/track-order");
    expect(html).not.toContain(content.ar["thankYou.continue"]);
  });

  it("takes other sections after the confirmation", async () => {
    const html = await render(page({}, [{ id: "note", type: "rich-text", props: { title: { ar: "هدية مع طلبك القادم" } } }]), { orderNumber: "ORD-20261031-0007", total: "" });
    expect(html.indexOf("ORD-20261031-0007")).toBeLessThan(html.indexOf("هدية مع طلبك القادم"));
  });

  it("shows an example order in the editor's preview, where none was placed", async () => {
    expect(await render(null, {}, true)).toContain(ORDER_EXAMPLE);
  });
});
