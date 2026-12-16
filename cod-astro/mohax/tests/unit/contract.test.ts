/**
 * The theme's contract with the platform and the editor, checked the way the
 * SDK reads it: a valid catalog and manifest, every page and area document
 * valid in every language, every preset an editor offers valid, and every
 * page rendering through the SDK's renderer without a single issue — for a
 * shopper (no editor markers) and in the editor's preview (sections marked,
 * empty ones drawn as placeholders).
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import {
  areaSurface,
  componentsOf,
  instantiatePreset,
  themeManifest,
  validatePageData,
  validateThemeDefinition,
  validateThemeManifest,
  type ComponentInstance,
  type FieldDefinition,
  type PageData,
} from "@wocart/theme";
import { createReadCache } from "@wocart/theme/astro";
import Sections from "../../src/components/surface/Sections.astro";
import { theme } from "../../src/theme/theme";
import { content } from "../../src/theme/content";
import { storeContext, storeDouble } from "./fixtures";
import { render } from "./render";

const LOCALES = ["ar", "fr", "en"] as const;
const documents = [
  ...(theme.surfaces ?? []).map((surface) => ({ surface: surface.key, document: surface.document as PageData })),
  ...(theme.areas ?? []).map((area) => ({ surface: areaSurface(area.key), document: area.document as PageData })),
];


describe("the theme's contract", () => {
  it("is a valid catalog, every content key in every language", () => {
    expect(validateThemeDefinition(theme, { contentKeys: Object.keys(content.en) })).toEqual([]);
  });

  it("ships a manifest an editor accepts, with a preview, every page the platform defines and two areas", () => {
    const manifest = JSON.parse(JSON.stringify(themeManifest(theme)));
    expect(validateThemeManifest(manifest).issues).toEqual([]);
    expect(manifest.preview).toBe(true);
    expect(manifest.surfaces.map((surface: { key: string; pageType: string }) => `${surface.key}:${surface.pageType}`)).toEqual([
      "home:home",
      "product:product",
      "collection:collection",
      "category:category",
      "catalog:catalog",
      "page:page",
      "thank-you:thankYou",
      "landing:landing",
      "search:search",
      "track-order:trackOrder",
      "checkout:checkout",
      "contact:contact",
    ]);
    expect(manifest.areas.map((area: { key: string }) => area.key)).toEqual(["header", "footer"]);
  });

  it("guarantees an order form on the product page: a required block of its required section", () => {
    expect(theme.surfaces?.find((surface) => surface.key === "product")?.required).toEqual([{ type: "product-main", min: 1, max: 1 }]);
    expect(theme.components["product-order"]?.role).toBe("order-form");
    expect(theme.components["product-main"]?.slots?.[0]?.required).toEqual([{ type: "product-order", max: 1 }]);
    expect(theme.components["product-main"]?.fixed).toEqual([expect.objectContaining({ name: "gallery", type: "product-gallery" })]);
  });

  it("gives every section a colour scheme, so a merchant can recolour any of them", () => {
    const sections = componentsOf(theme).filter((definition) => definition.placement === "section");
    expect(sections.length).toBeGreaterThan(15);
    const without = sections.filter((definition) => !definition.fields?.some((field) => field.kind === "colorScheme")).map((definition) => definition.type);
    expect(without).toEqual([]);
  });

  it("lets a merchant pick photos from the store's media, never type an image URL", () => {
    const definitions = componentsOf(theme);
    const urlImages = definitions.flatMap((definition) =>
      (definition.fields ?? [])
        .flatMap((field): readonly FieldDefinition[] => [field, ...(field.kind === "list" ? field.fields : [])])
        .filter((field) => field.kind === "url" && /image|avatar|photo/i.test(field.key))
        .map((field) => `${definition.type}.${field.key}`),
    );
    expect(urlImages).toEqual([]);
  });
});

describe("the shipped documents", () => {
  it.each(documents.map(({ surface, document }) => [surface, document] as const))("%s is valid in every language", (_surface, document) => {
    for (const locale of LOCALES) {
      const result = validatePageData(theme, document, { content: content[locale], locales: [locale] });
      expect(result.issues).toEqual([]);
      expect(result.page?.sections.length).toBeGreaterThan(0);
    }
  });

  it("offers presets that each make a valid section", () => {
    let count = 0;
    const definitions = componentsOf(theme);
    for (const definition of definitions) {
      for (const preset of definition.presets ?? []) {
        let n = 0;
        const instance = instantiatePreset(theme, definition.type, preset.key, () => `p${n++}`) as ComponentInstance;
        const page = { version: 1, surface: "home", sections: [instance] };
        expect(validatePageData(theme, page, { content: content.ar, locales: ["ar"] }).issues, `${definition.type}/${preset.key}`).toEqual([]);
        count++;
      }
    }
    expect(count).toBeGreaterThanOrEqual(5);
  });
});

describe("every page, rendered through the SDK", () => {
  it.each(documents.map(({ surface, document }) => [surface, document] as const))("%s renders for a shopper without an issue or an editor marker", async (surface, document) => {
    const { html, issues } = await render(surface, document);
    expect(issues).toEqual([]);
    expect(html.length).toBeGreaterThan(200);
    expect(html).not.toContain("wocart:");
  });

  it.each(documents.map(({ surface, document }) => [surface, document] as const))("%s renders in the editor's preview without an issue, every section marked", async (surface, document) => {
    const { html, issues } = await render(surface, document, { preview: true });
    expect(issues).toEqual([]);
    for (const section of document.sections) expect(html, section.id).toContain(`id=${encodeURIComponent(section.id)} type=`);
  });

  it("renders the product page with its photos, its offers as tiles and its order form", async () => {
    const product = documents.find((entry) => entry.surface === "product")!;
    const { html } = await render("product", product.document);
    expect(html).toContain("data-order-form");
    expect(html).toContain('data-offer="fixture:offer:shirt-gift"');
    expect(html).toContain('data-offer="fixture:offer:shirt-ship"');
    expect(html.match(/\sdata-tile[\s>]/g)).toHaveLength(3);
    expect(html).toContain("offer-tile--best");
    expect(html).toContain("data-offer-unit-template");
    expect(html).toContain("<h3>لماذا ستحبه</h3>");
  });

  it("renders quantity pricing as one tile per quantity, its price per piece shown", async () => {
    const product = documents.find((entry) => entry.surface === "product")!;
    const container = await AstroContainer.create();
    const store = storeContext("fr");
    const html = await container.renderToString(Sections, {
      props: { surface: "product", document: product.document, params: { handle: "canvas-tote" }, reads: createReadCache() },
      locals: { store } as unknown as App.Locals,
    });
    expect(html.match(/data-fixed="true"/g)).toHaveLength(2);
    expect(html).toContain("la pièce");
    expect(html).toContain("2 pièces");
  });

  it("marks every section for the editor in a preview, and draws placeholders for empty ones", async () => {
    const home = documents.find((entry) => entry.surface === "home")!;
    const { html, issues } = await render("home", home.document, { preview: true, client: storeDouble({ empty: true }) });
    expect(issues).toEqual([]);
    const sectionIds = home.document.sections.map((section) => section.id);
    for (const id of sectionIds) expect(html, id).toContain(`id=${encodeURIComponent(id)} type=`);
    expect(html).toContain("editor-placeholder");
    const shopper = await render("home", home.document, { client: storeDouble({ empty: true }) });
    expect(shopper.html).not.toContain("editor-placeholder");
  });

  it("renders a listing that does not exist as nothing, never every product", async () => {
    const collection = documents.find((entry) => entry.surface === "collection")!;
    const { html } = await render("collection", collection.document, { client: storeDouble({ empty: true }) });
    expect(html).not.toContain("product-card");
  });
});
