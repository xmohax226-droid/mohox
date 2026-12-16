/**
 * Every part of the theme is editable in Wocart Studio, and the definitions
 * follow the SDK's own rules. The checks read the installed `@wocart/theme`
 * validators (nothing invented here): the catalog, the manifest, every page
 * document and the settings. On top of them, the rules an editor depends on:
 * each field reaches the component that renders it, every select says what
 * its options mean, every number and list has its bounds, every label and
 * help text is in each language, every section has a preset to start from,
 * and every preset is a valid section in every language.
 */
import { describe, expect, it } from "vitest";
import { componentsOf, checkThemeSettings, themeManifest, validatePageData, validateThemeDefinition, validateThemeManifest, isInsertableOn, type ComponentDefinition, type FieldDefinition, type PageData, type ComponentInstance } from "@wocart/theme";
import { theme } from "../../src/theme/theme";
import { content } from "../../src/theme/content";
import { files } from "./source";
import { render } from "./render";

const LANGS = ["ar", "fr", "en"] as const;
const components = componentsOf(theme);
const byType = new Map(components.map((component) => [component.type, component]));
const isLocalized = (value: unknown): value is Record<string, string> => typeof value === "object" && value !== null;

/** Every field of a component, list items included. */
function allFields(fields: readonly FieldDefinition[] | undefined): FieldDefinition[] {
  return (fields ?? []).flatMap((field) => [field, ...(field.kind === "list" ? allFields(field.fields) : [])]);
}

describe("the SDK's own checks", () => {
  it("accepts the catalog, its manifest, every page document and the settings", () => {
    expect(validateThemeDefinition(theme, { contentKeys: Object.keys(content.en) })).toEqual([]);
    expect(validateThemeManifest(JSON.parse(JSON.stringify(themeManifest(theme)))).issues).toEqual([]);
    for (const surface of theme.surfaces ?? []) expect(validatePageData(theme, surface.document as PageData).issues, surface.key).toEqual([]);
    for (const area of theme.areas ?? []) expect(validatePageData(theme, area.document as PageData).issues, `area ${area.key}`).toEqual([]);
    expect(checkThemeSettings(theme, {})).toEqual([]);
  });
});

describe("every field an editor can change", () => {
  it("is read by the component that renders it, or by the section's load", () => {
    const sectionFiles = files.filter((file) => file.path.startsWith("theme/sections/") && file.path.endsWith(".ts"));
    const componentFor = new Map<string, string>();
    for (const file of sectionFiles) {
      const imports = Object.fromEntries([...file.text.matchAll(/import (\w+)(?:, \{[^}]*\})? from "(@\/components\/[^"]+\.astro)"/g)].map((m) => [m[1]!, m[2]!]));
      for (const m of file.text.matchAll(/type: "([a-z-]+)",\s*component: (\w+)/g)) if (imports[m[2]!]) componentFor.set(m[1]!, imports[m[2]!]!);
    }
    const read = (path: string) => files.find((file) => file.path === path.replace("@/", ""))?.text ?? "";
    const reads = (path: string, seen = new Set<string>()): string => {
      if (seen.has(path)) return "";
      seen.add(path);
      let text = read(path);
      for (const m of text.matchAll(/import (\w+)(?:, \{[^}]*\})? from "(@\/components\/[^"]+\.astro)"/g)) if (!/\/(ui|shell)\//.test(m[2]!)) text += reads(m[2]!, seen);
      return text;
    };
    const missing: string[] = [];
    for (const component of components) {
      const path = componentFor.get(component.type);
      if (!path) { missing.push(`${component.type}: no component`); continue; }
      const sectionText = sectionFiles.map((file) => file.text).join("\n");
      const body = reads(path) + sectionText;
      for (const field of allFields(component.fields)) {
        if (!new RegExp(`\\b${field.key}\\b`).test(body)) missing.push(`${component.type}.${field.key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("says what each select's options mean, in every language", () => {
    const gaps = components.flatMap((component) => allFields(component.fields).filter((field) => field.kind === "select" && !field.optionLabels).map((field) => `${component.type}.${field.key}`));
    expect(gaps).toEqual([]);
  });

  it("bounds every number and every list, and titles each list item", () => {
    const gaps: string[] = [];
    for (const component of components) {
      for (const field of allFields(component.fields)) {
        if (field.kind === "number" && (field.min === undefined || field.max === undefined)) gaps.push(`${component.type}.${field.key} number bounds`);
        if (field.kind === "list" && (field.max === undefined || !field.itemLabel)) gaps.push(`${component.type}.${field.key} list bounds or itemLabel`);
      }
    }
    expect(gaps).toEqual([]);
  });

  it("has every label and every help text in each language the theme speaks", () => {
    const gaps: string[] = [];
    for (const component of components) {
      for (const field of allFields(component.fields)) {
        for (const [what, text] of [["label", field.label], ["help", field.description]] as const) {
          if (text === undefined) continue;
          if (!isLocalized(text)) { gaps.push(`${component.type}.${field.key} ${what} is not translatable`); continue; }
          for (const lang of LANGS) if (!text[lang]) gaps.push(`${component.type}.${field.key} ${what} ${lang}`);
        }
      }
    }
    expect(gaps).toEqual([]);
  });

  it("shows a field only when the field it depends on exists", () => {
    const gaps: string[] = [];
    for (const component of components) {
      const siblings = new Set(allFields(component.fields).map((field) => field.key));
      for (const field of component.fields ?? []) {
        if (!field.visibleIf) continue;
        const condition = field.visibleIf as { field?: string };
        if (!condition.field || !siblings.has(condition.field)) gaps.push(`${component.type}.${field.key} depends on ${condition.field}`);
      }
    }
    expect(gaps).toEqual([]);
  });
});

/** Sections with no preset an editor could start from, and why. A theme that has one of them lists it here. */
const NO_PRESET: Record<string, string> = {
  "logo-list": "it shows the store's own logo images, which no preset can name",
};

describe("every section starts from a preset", () => {
  const offered = (component: ComponentDefinition) => component.placement !== "block" && component.capabilities?.insertable !== false;
  it("gives each section an editor can insert at least one preset, except those NO_PRESET names", () => {
    const bare = components.filter((component) => offered(component) && (component.presets ?? []).length === 0).map((component) => component.type);
    const expected = Object.keys(NO_PRESET).filter((type) => byType.has(type));
    expect([...bare].sort()).toEqual(expected.sort());
  });

  it("makes every preset a valid section in every language", () => {
    const failures: string[] = [];
    for (const component of components) {
      for (const preset of component.presets ?? []) {
        for (const lang of LANGS) {
          const instance = { id: "p1", type: component.type, props: { ...(preset.props ?? {}) } } as ComponentInstance;
          const page = { version: 1, surface: "home", sections: [instance] } as unknown as PageData;
          const issues = validatePageData(theme, page, { content: content[lang], locales: [lang] }).issues;
          if (issues.length) failures.push(`${component.type}/${preset.key} (${lang}): ${issues[0]!.code}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

describe("the rights a component declares", () => {
  it("keeps a locked component to its own surface, and any other to the surfaces it allows", () => {
    const surfaces = [...(theme.surfaces ?? []).map((surface) => surface.key), ...(theme.areas ?? []).map((area) => `area:${area.key}`)];
    const outside: string[] = [];
    for (const surface of theme.surfaces ?? []) {
      for (const section of (surface.document as unknown as { sections?: ComponentInstance[] }).sections ?? []) {
        const component = byType.get(section.type);
        if (!component) { outside.push(`${surface.key}: unknown ${section.type}`); continue; }
        if (component.capabilities?.surfaces && !component.capabilities.surfaces.includes(surface.key) && !isInsertableOn({ ...component, capabilities: { surfaces: component.capabilities.surfaces } }, surface.key)) outside.push(`${section.type} on ${surface.key}`);
      }
    }
    expect(outside).toEqual([]);
    expect(surfaces.length).toBeGreaterThan(0);
  });
});

/** Sections that show the store's own collections or reviews: the test store has none, so a shopper sees the section hidden, which is right. The editor's preview still marks them. */
const EMPTY_WITHOUT_STORE_DATA = ["collection-cards", "testimonials"];

describe("every preset renders", () => {
  it("renders each preset for a shopper and in the editor's preview, in every language, without a warning", async () => {
    const failures: string[] = [];
    for (const component of components) {
      for (const preset of component.presets ?? []) {
        const surface = component.capabilities?.surfaces?.[0] ?? "home";
        for (const lang of LANGS) {
          const document = { version: 1, surface, sections: [{ id: "p1", type: component.type, props: { ...(preset.props ?? {}) } }] };
          for (const preview of [false, true]) {
            const { html, issues } = await render(surface, document, { locale: lang, preview });
            const label = `${component.type}/${preset.key} ${lang}${preview ? " preview" : ""}`;
            if (issues.length) failures.push(`${label}: ${issues[0]}`);
            if (html.length < 200 && !(preview === false && EMPTY_WITHOUT_STORE_DATA.includes(component.type))) failures.push(`${label}: nothing rendered`);
            if (!preview && html.includes("wocart:")) failures.push(`${label}: an editor marker leaked to the shopper`);
            if (preview && !html.includes(`id=p1 type=${component.type}`)) failures.push(`${label}: not marked for the editor`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  }, 120_000);
});
