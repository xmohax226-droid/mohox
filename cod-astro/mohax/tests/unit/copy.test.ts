/**
 * The theme's words: every key in every language, each count in its
 * language's CLDR forms, no key nothing reads, and the browser given exactly
 * the keys its scripts read.
 */
import { describe, expect, it } from "vitest";
import { pluralFormIssues, pluralMessageKeys } from "@wocart/theme";
import { BROWSER_COPY_KEYS, REVIEW_FORM_COPY } from "../../src/lib/browser-copy";
import { content } from "../../src/theme/content";
import { browserModuleGraph, files } from "./source";
import { storeContext } from "./fixtures";

const FORM = /_(zero|one|two|few|many|other)$/;
const plain = (locale: "ar" | "fr" | "en") => Object.keys(content[locale]).filter((key) => !FORM.test(key));
const allKeys = [...plain("en"), ...pluralMessageKeys(content.en)];
/** Where the keys are declared and listed, so neither counts as a reader. */
const declares = (path: string) => path.startsWith("theme/content/") || path === "lib/browser-copy.ts";
/** Every key a page embeds for its scripts. */
const EMBEDDED: readonly string[] = [
  ...BROWSER_COPY_KEYS,
  ...REVIEW_FORM_COPY,
];

describe("the theme's copy", () => {
  it("has every piece of copy in every language, never empty", () => {
    const empty = (["ar", "fr", "en"] as const).flatMap((locale) =>
      Object.entries(content[locale]).filter(([, text]) => !text.trim()).map(([key]) => `${locale}: ${key}`),
    );
    expect(empty).toEqual([]);
    expect(plain("ar")).toEqual(plain("en"));
    expect(plain("fr")).toEqual(plain("en"));
    expect(pluralMessageKeys(content.ar)).toEqual(pluralMessageKeys(content.en));
    expect(pluralMessageKeys(content.fr)).toEqual(pluralMessageKeys(content.en));
  });

  it("says a count in each language's own plural forms — Arabic's six, French's three", () => {
    expect(pluralMessageKeys(content.en).length).toBeGreaterThanOrEqual(8);
    for (const [locale, tag] of [["ar", "ar-DZ"], ["fr", "fr-DZ"], ["en", "en-DZ"]] as const) expect(pluralFormIssues(content[locale], tag), locale).toEqual([]);
  });

  it("carries no copy nothing reads: every key is used by the code or a field", () => {
    const source = files.filter((file) => !declares(file.path)).map((file) => file.text).join("\n");
    const prefixes = [...source.matchAll(/headingFields\("([a-z.]+)"\)/g)].flatMap((match) => [`${match[1]}.title`, `${match[1]}.accent`, `${match[1]}.subtitle`]);
    const dynamic = [...source.matchAll(/`([a-zA-Z.]+\.)\$\{/g)].map((match) => match[1]!);
    expect(allKeys.length).toBeGreaterThan(100);
    const unused = allKeys.filter((key) => !source.includes(`"${key}"`) && !prefixes.includes(key) && !dynamic.some((prefix) => key.startsWith(prefix)));
    expect(unused).toEqual([]);
  });

  it("states no fact about a store: every word the theme ships is true of any store", () => {
    // Copy, section defaults and presets, settings and page documents; the editor's own labels and help are not a shopper's words.
    const STORE_FACTS: [RegExp, string][] = [
      [/\d+\s*(?:wilayas?|ولاية)/i, "a delivery reach"],
      [/(?:every|all(?: the)?|toutes les|كل ال)\s*(?:wilayas?|ولايات)/i, "a delivery reach"],
      [/\d+(?:\s*(?:à|to|إلى|-|–)\s*\d+)?[\s-]*(?:days?|jours?|أيام|يوم)(?![\p{L}])/iu, "a delivery or exchange period"],
      [/\d+\s*%/, "a percentage"],
      [/24\s*\/\s*7|\b\d{1,2}[:h]\d{2}\b/, "opening hours"],
      [/\b(?:we|we'll|will) call\b|vous appel|nous vous appelons|نتصل بك|سنتصل|سيتصل/i, "a phone call"],
    ];
    const shipped = files.filter((file) => file.path.startsWith("theme/") && file.path !== "theme/labels.ts");
    expect(shipped.map((file) => file.path)).toEqual(expect.arrayContaining(["theme/content/checkout.ts", "theme/settings.ts", "theme/sections/shell.ts", "theme/documents/home.json"]));
    const offenders = shipped.flatMap((file) =>
      file.text
        .split("\n")
        .flatMap((line, index) => STORE_FACTS.filter(([pattern]) => pattern.test(line)).map(([, what]) => `${file.path}:${index + 1} ${what}: ${line.trim().slice(0, 100)}`)),
    );
    expect(offenders).toEqual([]);
  });
});

describe("the copy a page embeds for its scripts", () => {
  const browser = [...browserModuleGraph().values()].filter((file) => !declares(file.path)).map((file) => file.text).join("\n");
  const known = new Set(allKeys);

  it("lists only keys the theme has", () => {
    expect(EMBEDDED.filter((key) => !known.has(key))).toEqual([]);
  });

  it("lists only keys a browser script reads, so a page carries no dead words", () => {
    expect(EMBEDDED.filter((key) => !browser.includes(`"${key}"`))).toEqual([]);
  });

  it("lists every key a browser script reads", () => {
    const listed = new Set(EMBEDDED);
    const read = [...browser.matchAll(/"([a-zA-Z0-9.-]+)"/g)].map((match) => match[1]!).filter((key) => known.has(key));
    expect(read.length).toBeGreaterThan(20);
    expect([...new Set(read.filter((key) => !listed.has(key)))]).toEqual([]);
  });
});

describe("the merchant's text edits", () => {
  it("show on the page in their own language only, for the theme's own words, as text", () => {
    const store = storeContext("fr", undefined, {
      // A number is what a damaged edit could hold, not what the type allows.
      contentOverrides: { fr: { "checkout.errorBody": "Réessayez plus tard.", "not.a.key": "Stale", "checkout.required": 3 as unknown as string }, ar: { "checkout.required": "مطلوب!" } },
    });
    expect(store.content["checkout.errorBody"]).toBe("Réessayez plus tard.");
    expect(store.content["checkout.required"]).toBe(content.fr["checkout.required"]);
    expect(Object.hasOwn(store.content, "not.a.key")).toBe(false);
  });
});
