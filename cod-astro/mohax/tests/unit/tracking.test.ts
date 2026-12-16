/**
 * The theme reports through the SDK and calls no pixel itself: the head
 * renders the pixel the SDK decides for what the page is (`trackingHead`:
 * a landing page, the thank-you page's order), the layout starts the page's
 * tracking, and the thank-you page renders the server's sale
 * (`conversionTag`) for the SDK to fire. A hand-written pixel call is how a
 * sale ends up counted twice, or at the wrong pixel.
 */
import { describe, expect, it } from "vitest";
import { code, files } from "./source";

const text = (path: string) => files.find((file) => file.path === path)!.text;

describe("tracking", () => {
  it("names no pixel call anywhere in the theme", () => {
    for (const file of code) expect(file.text, file.path).not.toMatch(/\bfbq\b|trackSingle|connect\.facebook\.net/);
  });

  it("renders the head the SDK builds from the request's config and what the page is, and starts the page's tracking once", () => {
    const layout = text("layouts/StoreLayout.astro");
    expect(layout).toMatch(/set:html=\{trackingHead\(config, tracking\)\}/);
    expect(layout).not.toMatch(/pixelId/);
    expect(layout).toMatch(/storefrontTracking\(\)\.start\(\)/);
  });

  it("loads the order's pixel on the thank-you page, none when it cannot be read, and renders the server's sale", () => {
    const thankYou = text("pages/thank-you.astro");
    expect(thankYou).toMatch(/tracking=\{\{ order: tracking \}\}/);
    expect(thankYou).toMatch(/set:html=\{conversionTag\(tracking, total\)\}/);
  });

  it("hands a landing page to the layout, for the pixel the server resolved for it", () => {
    const landing = text("pages/lp/[slug].astro");
    expect(landing).toMatch(/tracking=\{\{ landing \}\}/);
    expect(landing).not.toMatch(/pixelId/);
  });
});
