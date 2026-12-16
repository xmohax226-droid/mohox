/**
 * Rules the theme keeps because a store showed them broken: a person's name
 * keeps its own direction; the add-to-cart confirmation never covers the open
 * drawer; a phone rule names its token `-narrow`; a row of cards fills its
 * row instead of leaving empty columns beside the last card.
 */
import { describe, expect, it } from "vitest";
import { code, files } from "./source";

const sheet = (path: string) => files.find((file) => file.path === path)!.text;

/** Every block that styles the selector: the base rule and each media query. */
function ruleBodies(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(^|\\s)${escaped}\\s*\\{([^}]*)\\}`, "gm");
  return [...css.matchAll(pattern)].map((match) => match[2]).join("\n");
}

describe("rules a store showed broken", () => {
  it("gives every reviewer name its own direction, so a Latin name's full stop stays after it", () => {
    const offenders: string[] = [];
    for (const file of code.filter((item) => item.path.endsWith(".astro"))) {
      file.text.split("\n").forEach((line, index) => {
        if (/\{[a-zA-Z?.]*customerName\}/.test(line) && !/dir="auto"/.test(line)) offenders.push(`${file.path}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("shows the add-to-cart confirmation only when no drawer opens over it", () => {
    const cart = code.find((file) => file.path === "scripts/cart.ts")!.text;
    expect(cart).toMatch(/if \(findDrawer\(\)\) openDrawer\(\);\s*else showToast\(tr\("cart\.added"/);
  });

  it("names every phone-width design token -narrow", () => {
    const tokens = sheet("styles/tokens.css");
    expect(tokens.match(/--[a-z0-9-]+-phone:/g) ?? []).toEqual([]);
  });

  it("never ends a token name in a number: a second value for a role gets a role name", () => {
    const tokens = sheet("styles/tokens.css");
    expect(tokens.match(/--[a-z0-9-]*-\d+:/g) ?? []).toEqual([]);
  });

  it("fills a row of testimonials and reviews instead of leaving empty columns beside it", () => {
    expect(ruleBodies(sheet("styles/sections.css"), ".testimonials")).toMatch(/repeat\(auto-fit,/);
    expect(ruleBodies(sheet("styles/reviews.css"), ".reviews-grid")).toMatch(/repeat\(auto-fit,/);
  });
});

describe("the phone gallery", () => {
  it("shows its thumbnails on a phone, beside or under the photo, and hides only its arrows", () => {
    const sheet = files.find((file) => file.path === "styles/product.css")!.text;
    const phone = /@media \(max-width: 899px\) \{([\s\S]*?)\n\}\n/.exec(sheet)?.[1] ?? "";
    expect(phone).not.toMatch(/\.gallery__thumbs[^{]*\{\s*display: none/);
    expect(phone).toMatch(/\.gallery--side \.gallery__thumbs/);
    expect(phone).toMatch(/\.gallery--below \.gallery__thumbs/);
  });
});
