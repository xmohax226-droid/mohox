/**
 * Source guards: rules every theme keeps, checked on the shipped source under
 * `src/` (tests and build output left out). One walker, so every guard agrees
 * on what "the theme" is; each first proves it found something to check.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { SCHEME_MARKER_CLASS } from "@wocart/theme";
import { STOREFRONT_API_PATHS } from "@wocart/storefront";
import { content } from "../../src/theme/content";
import { ROOT, browserModuleGraph, code, files, runtimeImports } from "./source";

describe("the theme's browser code", () => {
  const graph = browserModuleGraph();

  it("is found, so these guards check something", () => {
    expect([...graph.keys()]).toEqual(expect.arrayContaining(["scripts/order-form.ts", "scripts/cart.ts", "scripts/product.ts", "lib/coupon-notice.ts"]));
  });

  it("imports no schema and nothing from Zod: the server checked the data", () => {
    const offenders = [...graph.values()].flatMap((file) =>
      runtimeImports(file.text).flatMap(({ from, names }) => [
        ...(from === "zod" || from.startsWith("zod/") ? [`${file.path}: zod`] : []),
        ...(from.startsWith("@wocart/") ? names.filter((name) => /Schema\b/.test(name)).map((name) => `${file.path}: ${name}`) : []),
      ]),
    );
    expect(offenders).toEqual([]);
  });

  it("never reaches a server-only module, so the API key cannot ship", () => {
    const serverOnly = /^(astro:env\/server|astro:actions|@wocart\/storefront\/(server|astro)|@\/lib\/(store|env)(\.ts)?)$/;
    const offenders = [...graph.values()].flatMap((file) =>
      runtimeImports(file.text).filter(({ from }) => serverOnly.test(from)).map(({ from }) => `${file.path} → ${from}`),
    );
    expect(offenders).toEqual([]);
  });

  it("takes from @wocart/theme only its browser entries: the lifecycle and the messages", () => {
    const offenders = [...graph.values()].flatMap((file) =>
      runtimeImports(file.text)
        .filter(({ from }) => from.startsWith("@wocart/theme") && !["@wocart/theme/lifecycle", "@wocart/theme/messages"].includes(from))
        .filter(({ from }) => !(from === "@wocart/theme/preview" && file.path.startsWith("components/surface/PreviewBridge")))
        .map(({ from }) => `${file.path} → ${from}`),
    );
    expect(offenders).toEqual([]);
  });

  it("never ships the editor's bridge to a shopper's page", () => {
    const shipsBridge = [...graph.values()].filter((file) => !file.path.startsWith("components/surface/PreviewBridge") && runtimeImports(file.text).some(({ from }) => from === "@wocart/theme/preview")).map((file) => file.path);
    expect(shipsBridge).toEqual([]);
  });

  it("binds every behaviour through the SDK's lifecycle, so the editor's preview can swap a section or the page", () => {
    // A script that finds its elements once at load would stay bound to markup the preview replaced.
    const scripts = code.filter((file) => file.path.startsWith("scripts/") && !file.path.startsWith("scripts/checkout/") && !["scripts/events.ts", "scripts/public-config.ts", "scripts/cart.ts"].includes(file.path));
    expect(scripts.length).toBeGreaterThanOrEqual(5);
    const unbound = scripts.filter((file) => !runtimeImports(file.text).some(({ from, names }) => from === "@wocart/theme/lifecycle" && names.includes("bindEach"))).map((file) => file.path);
    expect(unbound).toEqual([]);
    // The swap events are the SDK's to name: a theme that listens for them itself has a second lifecycle.
    const ownLifecycle = code.filter((file) => /["'](?:wocart:section-load|astro:page-load|astro:before-swap)["']/.test(file.text)).map((file) => file.path);
    expect(ownLifecycle).toEqual([]);
    const cart = code.find((file) => file.path === "scripts/cart.ts")!;
    expect(cart.text).not.toMatch(/^const \w+ = document\.querySelector/m);
  });

  it("binds the order form's parts from its one entry: no part binds itself or touches the page on load", () => {
    const parts = code.filter((file) => file.path.startsWith("scripts/checkout/"));
    expect(parts.map((file) => file.path.replace("scripts/checkout/", "")).sort()).toEqual(expect.arrayContaining(["coupon.ts", "delivery.ts", "otp.ts", "quote.ts", "submit.ts"]));
    const entry = code.find((file) => file.path === "scripts/order-form.ts")!.text;
    expect(parts.filter((file) => !entry.includes(`"./checkout/${file.path.replace("scripts/checkout/", "").replace(/\.ts$/, "")}"`)).map((file) => file.path)).toEqual([]);
    expect(parts.filter((file) => runtimeImports(file.text).some(({ names }) => names.includes("bindEach") || names.includes("onEachPage"))).map((file) => file.path)).toEqual([]);
    const onLoad = parts.flatMap((file) => file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` })).filter(({ line }) => /^(?![\s/*}]).*\b(document|window)\.(querySelector|addEventListener|location)/.test(line)).map(({ at }) => at));
    expect(onLoad).toEqual([]);
  });

  it("binds every order form through the SDK's door, so a retry places no second order and a lost one is called back", () => {
    const orderForms = code.filter((file) => /<form\b[^>]*action=\{actions\.placeOrder\}/.test(file.text));
    expect(orderForms.map((file) => file.path)).toEqual(["components/checkout/OrderForm.astro"]);
    expect(orderForms[0]!.text).toMatch(/<form\b[^>]*\bdata-order-form\b/);
    const orderForm = code.find((file) => file.path === "scripts/order-form.ts")!;
    expect(orderForm.text).toMatch(/bindEach<HTMLFormElement>\("\[data-order-form\]", initForm\)/);
    expect(orderForm.text).toMatch(/function initForm\(form: HTMLFormElement\) \{\n\s*const checkout = checkoutForm\(form\);\n\s*const \{ mode, basket, field \} = checkout;\n(?:\s*\/\/.*\n)*\s*const unbindCheckoutForm = bindCheckoutForm\(form, basket \? \{ basket \} : \{\}\);/);
    // Every way out of initForm hands back the cleanup that unbinds the form.
    expect(orderForm.text).toMatch(/const cleanups: Cleanup\[\] = \[unbindCheckoutForm(?:, [^\]]+)?\];/);
    // The theme records no abandoned checkout and reads no landing page of its own: the door does both.
    for (const file of code) expect(file.text, file.path).not.toMatch(/createBrowserAbandonedCheckoutTracker|bindCheckoutKey|wocart:landing/);
    const body = orderForm.text.slice(orderForm.text.indexOf("function initForm("));
    const returns = [...body.matchAll(/\breturn\b[^;\n]*/g)].map((match) => match[0]).filter((statement) => !/^return window\.location/.test(statement));
    expect(returns.length).toBeGreaterThanOrEqual(2);
    expect(returns.every((statement) => statement === "return () => cleanups.forEach((cleanup) => cleanup())")).toBe(true);
  });
});

describe("the SDK boundary", () => {
  it("answers a missing product, category, collection, page or landing page through the SDK's notFound, never cached", () => {
    const routes = ["pages/products/[handle].astro", "pages/category/[slug].astro", "pages/collections/[handle].astro", "pages/pages/[slug].astro", "pages/lp/[slug].astro"];
    for (const route of routes) expect(code.find((file) => file.path === route)?.text, route).toMatch(/return notFound\(Astro\);/);
    const handRolled = code.filter((file) => file.path.startsWith("pages/") && file.path !== "pages/404.astro" && /rewrite\(["']\/404["']\)|cache\.set\(false\)/.test(file.text)).map((file) => file.path);
    expect(handRolled).toEqual([]);
  });

  it("mounts a route file at every API path the browser calls, and none it does not", () => {
    // The SDK's `:wilayaId` is Astro's `[wilayaId]`: each path names exactly one route file.
    const routeFiles = files.filter((file) => file.path.startsWith("pages/api/")).map((file) => `/${file.path.replace(/^pages\//, "").replace(/\.ts$/, "")}`);
    const expected = Object.values(STOREFRONT_API_PATHS).map((path) => path.replace(/:(\w+)/g, "[$1]"));
    expect(expected.filter((path) => !routeFiles.includes(path))).toEqual([]);
    expect(routeFiles.filter((route) => !expected.includes(route))).toEqual([]);
    const ownTables = code.filter((file) => /["'`]\/api\//.test(file.text) && !file.path.startsWith("pages/api/")).map((file) => file.path);
    expect(ownTables).toEqual([]);
  });

  it("creates SDK clients in one place only", () => {
    const creators = code.filter((file) => /\bcreateStoreClient\s*\(/.test(file.text)).map((file) => file.path);
    expect(creators).toEqual(["lib/store.ts"]);
  });

  it("shows a store it cannot read through the SDK's unavailable store, built in one place", () => {
    const fallbacks = code.filter((file) => /\bunavailableStoreConfig\s*\(/.test(file.text)).map((file) => file.path);
    expect(fallbacks).toEqual(["middleware.ts"]);
    expect(code.find((file) => file.path === "middleware.ts")!.text).toMatch(/fallback: unavailableStoreConfig\(/);
  });

  it("imports the SDKs through their published entry points only", () => {
    // What each installed package itself exports: a deep import of anything else is a private path.
    const published = new Set(
      ["@wocart/storefront", "@wocart/theme"].flatMap((name) => {
        const { exports } = JSON.parse(readFileSync(join(ROOT, "node_modules", name, "package.json"), "utf8")) as { exports: Record<string, unknown> };
        return Object.keys(exports).filter((entry) => entry !== "./package.json").map((entry) => (entry === "." ? name : `${name}/${entry.slice(2)}`));
      }),
    );
    expect(published).toContain("@wocart/theme/lifecycle");
    const offenders = code.flatMap((file) =>
      [...file.text.matchAll(/from\s+["'](@wocart\/[^"']+)["']|import\s+["'](@wocart\/[^"']+)["']/g)]
        .map((match) => match[1] ?? match[2]!)
        .filter((from) => !published.has(from))
        .map((from) => `${file.path}: ${from}`),
    );
    expect(offenders).toEqual([]);
  });

  it("builds every link to a platform page with storefrontPath, never by hand", () => {
    const handWritten = [/`\/(products|category|pages|lp|collections)\/\$\{/, /["'`]\/(checkout|thank-you|track-order)["'`]/];
    const offenders = code.flatMap((file) =>
      file.text
        .split("\n")
        .map((line, index) => ({ line, at: `${file.path}:${index + 1}` }))
        .filter(({ line }) => !/^\s*(\/\/|\/?\*)/.test(line) && handWritten.some((pattern) => pattern.test(line)))
        .map(({ at, line }) => `${at}  ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});

describe("the design system", () => {
  const BRAND_VALUES: [RegExp, string][] = [
    [/#[0-9a-f]{3,8}\b/i, "a hex color"],
    [/\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/, "a color function"],
    [/(?<![-\w.])(?:white|black)(?![-\w])/, "a named color"],
    [/font-family:(?!\s*var\()/, "a font family"],
    [/border-radius:(?![^;]*var\()[^;]*\d+px/, "a radius"],
    [/box-shadow:(?![^;]*var\()[^;]*\d+px/, "a shadow"],
    [/font-weight:\s*\d/, "a font weight"],
  ];

  it("keeps every brand value in tokens.css, so restyling the theme is one file", () => {
    const sheets = files.filter((file) => file.path.endsWith(".css") && file.path !== "styles/tokens.css");
    expect(sheets.length).toBeGreaterThan(3);
    const offenders = sheets.flatMap((file) =>
      file.text
        .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
        .replace(/url\("[^"]*"\)/g, "url()")
        .split("\n")
        .flatMap((line, index) => BRAND_VALUES.filter(([pattern]) => pattern.test(line)).map(([, what]) => `${file.path}:${index + 1} ${what}: ${line.trim()}`)),
    );
    expect(offenders).toEqual([]);
  });

  it("lays out with logical properties, so right to left needs no rule of its own", () => {
    // A physical side is right only where the rule names one direction or the side the WhatsApp App was set to.
    const physical = /(?:^|[;{\s])(?:left|right)\s*:|(?:margin|padding|border)-(?:left|right)\b|(?:text-align|float|background-position)\s*:\s*(?:left|right)\b/;
    const oneSide = /\[dir="(?:rtl|ltr)"\]|\[data-wa-side=|\[data-position=/;
    const sheets = files.filter((file) => file.path.endsWith(".css"));
    const offenders = sheets.flatMap((file) =>
      [...file.text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter((rule) => physical.test(rule[2]!) && !oneSide.test(rule[1]!))
        .map((rule) => `${file.path}: ${rule[1]!.trim().replace(/\s+/g, " ")}`),
    );
    expect(sheets.length).toBeGreaterThan(3);
    expect(offenders).toEqual([]);
  });

  it("styles components from the theme's stylesheets, never from a scoped <style> block", () => {
    const scoped = code.filter((file) => file.path.endsWith(".astro") && /<style\b(?![^>]*is:inline)/.test(file.text)).map((file) => file.path);
    expect(scoped).toEqual([]);
  });
});

describe("what a shopper reads and loads", () => {
  it("derives its colours on the SDK's scheme marker, never on a marker of its own", () => {
    // schemeClass() always emits the marker; tokens derived on any other selector miss the merchant's colours.
    const derivers = files
      .filter((file) => file.path.endsWith(".css"))
      .flatMap((file) =>
        [...file.text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
          .filter((rule) => /--[\w-]+:\s*var\(--wc-color-/.test(rule[2]!))
          .map((rule) => `${file.path}: ${rule[1]!.trim().replace(/\s+/g, " ")}`),
      );
    expect(derivers).toEqual([`styles/tokens.css: :root, .${SCHEME_MARKER_CLASS}`]);
    expect(code.filter((file) => /\bschemeClass\(/.test(file.text)).length).toBeGreaterThanOrEqual(7);
  });

  it("asks for no consent in a form: the store's legal pages are linked in the footer", () => {
    const consent = /consent|توافق على|vous acceptez|you agree/i;
    const copy = (["ar", "fr", "en"] as const).flatMap((locale) => Object.entries(content[locale]).filter(([key, text]) => consent.test(key) || consent.test(text)).map(([key]) => `${locale}: ${key}`));
    expect([...copy, ...code.filter((file) => !file.path.startsWith("theme/content/") && consent.test(file.text)).map((file) => file.path)]).toEqual([]);
  });

  it("self-hosts two font families, each file used, licensed and preloaded for its direction", () => {
    const tokens = files.find((file) => file.path === "styles/tokens.css")!.text;
    const faces = [...tokens.matchAll(/@font-face\s*\{[^}]*font-family:\s*"([^"]+)"[^}]*url\("\/fonts\/([^"]+)"\)[^}]*unicode-range:/g)].map((match) => ({ family: match[1]!, file: match[2]! }));
    expect(new Set(faces.map((face) => face.family)).size).toBe(2);
    const fontDir = join(ROOT, "public/fonts");
    const shipped = readdirSync(fontDir).filter((name) => name.endsWith(".woff2"));
    expect(shipped.sort()).toEqual(faces.map((face) => face.file).sort());
    const license = readFileSync(join(fontDir, "OFL.txt"), "utf8");
    expect(shipped.filter((name) => !license.includes(name))).toEqual([]);
    const layout = files.find((file) => file.path === "layouts/StoreLayout.astro")!.text;
    const preload = /\{isRTL \? \(\s*<link rel="preload" href="\/fonts\/([^"]+)"[^>]*\/>\s*\) : \(\s*<link rel="preload" href="\/fonts\/([^"]+)"/.exec(layout);
    expect(preload?.slice(1)).toEqual([expect.stringMatching(/arabic/), expect.stringMatching(/latin/)]);
    expect(preload!.slice(1).every((file) => shipped.includes(file))).toBe(true);
  });

  it("loads no font from a third party", () => {
    const thirdParty = /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.bunny\.net/;
    expect(files.filter((file) => thirdParty.test(file.text)).map((file) => file.path)).toEqual([]);
  });

  it("writes no visible or spoken text in the markup: it comes from the copy", () => {
    const literal = /\b(aria-label|alt|title|placeholder)="[A-Za-z][^"{]*"/g;
    const offenders = code
      .filter((file) => file.path.endsWith(".astro"))
      .flatMap((file) => [...file.text.matchAll(literal)].map((match) => `${file.path}: ${match[0]}`));
    expect(offenders).toEqual([]);
  });

  it("points every label at a field that exists in the same component", () => {
    const broken = code
      .filter((file) => file.path.endsWith(".astro"))
      .flatMap((file) =>
        [...file.text.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)]
          .map((match) => match[1]!)
          .filter((target) => !new RegExp(`\\bid="${target}"`).test(file.text))
          .map((target) => `${file.path} → ${target}`),
      );
    expect(broken).toEqual([]);
  });


  it("names nothing in the editor that no field shows: every editor label is used", () => {
    const labels = files.find((file) => file.path === "theme/labels.ts")!.text;
    const source = code.filter((file) => file.path !== "theme/labels.ts").map((file) => file.text).join("\n");
    const unused = [...labels.matchAll(/export const (\w+) = \{([\s\S]*?)\n\};/g)]
      .filter(([, group]) => !new RegExp(`Object\\.keys\\(${group}\\)`).test(source))
      .flatMap(([, group, body]) => [...body!.matchAll(/^ {2}(\w+):/gm)].map(([, key]) => `${group}.${key}`))
      .filter((name) => !new RegExp(`\\b${name.replace(".", "\\.")}\\b`).test(source));
    expect(unused).toEqual([]);
  });

});

describe("the store's WhatsApp", () => {
  it("is reached one way: every link comes from the SDK through the theme's one binding", () => {
    const binding = "lib/whatsapp.ts";
    const of = (test: (text: string) => boolean) => code.filter((file) => test(file.text)).map((file) => file.path).sort();
    expect(of((text) => text.includes("storeWhatsApp(")).length).toBeGreaterThan(3);
    expect(of((text) => text.includes("whatsAppContact("))).toEqual([binding]);
    expect(of((text) => /wa\.me|api\.whatsapp\.com|\?text=/.test(text))).toEqual([]);
    expect(of((text) => text.includes("config.whatsapp"))).toEqual([]);
  });

  it("never writes a platform page's path by hand: contact, search and order tracking come from storefrontPath", () => {
    expect(code.filter((file) => /["'`]\/(contact|search|track-order)["'`?]/.test(file.text)).map((file) => file.path)).toEqual([]);
  });
});

describe("where the theme runs", () => {
  it("builds for Cloudflare Workers and for Vercel, so Wocart Cloud can deploy it on the host a merchant picks", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string>; dependencies: Record<string, string> };
    expect(pkg.scripts.build).toBe("astro build");
    expect(pkg.scripts["build:vercel"]).toBe("node scripts/wocart/build-vercel.mjs");
    const vercelBuild = readFileSync(join(ROOT, "scripts/wocart/build-vercel.mjs"), "utf8");
    expect(vercelBuild).toMatch(/\[astro, "build"/);
    expect(vercelBuild).toMatch(/DEPLOY_TARGET: "vercel"/);
    expect(Object.keys(pkg.dependencies)).toEqual(expect.arrayContaining(["@astrojs/cloudflare", "@astrojs/vercel"]));
    const config = readFileSync(join(ROOT, "astro.config.mjs"), "utf8");
    expect(config).toMatch(/cloudflare: async \(\) =>[\s\S]*@astrojs\/cloudflare"\)\)\.default/);
    expect(config).toMatch(/vercel: async \(\) =>[\s\S]*@astrojs\/vercel"\)\)\.default/);
    expect(config).toMatch(/process\.env\.DEPLOY_TARGET \|\| "cloudflare"/);
  });
});

describe("colour and section style", () => {
  const ALLOWED = new Set(["styles/tokens.css", "theme/palette.ts"]);
  const COLOUR: [RegExp, string][] = [
    [/(?<![\w&-])#[0-9a-fA-F]{3,8}(?![\w-])/, "a hex colour"],
    [/%23[0-9a-fA-F]{3,8}/, "a hex colour in a data URI"],
    [/\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/, "a colour function"],
    [/\b(?:fill|stroke|stop-color)(?:=|:)\s*["']?(?!none\b|currentColor|inherit|transparent)[a-zA-Z]/, "a named SVG paint"],
  ];

  it("holds no colour outside the tokens and the palette: a colour is a token, or a value of palette.ts", () => {
    expect(files.length).toBeGreaterThan(80);
    const offenders = files
      .filter((file) => !ALLOWED.has(file.path))
      .flatMap((file) =>
        file.text.split("\n").flatMap((line, index) =>
          COLOUR.filter(([pattern]) => pattern.test(line)).map(([, what]) => `${file.path}:${index + 1} ${what}: ${line.trim().slice(0, 100)}`),
        ),
      );
    expect(offenders).toEqual([]);
  });

  it("gives every section a colour scheme and a style, and draws it inside the shared frame", () => {
    const definitions = files.filter((file) => file.path.startsWith("theme/sections/") && file.path.endsWith(".ts"));
    const offenders: string[] = [];
    let checked = 0;
    for (const file of definitions) {
      const components = new Map([...file.text.matchAll(/import (\w+)(?:,\s*\{[^}]*\})? from "(@\/components\/[^"]+\.astro)"/g)].map((match) => [match[1]!, match[2]!]));
      for (const block of file.text.split("defineComponent({").slice(1)) {
        if (!/placement: "section"/.test(block) || /"area:/.test(block)) continue;
        checked++;
        const type = /type: "([\w-]+)"/.exec(block)?.[1] ?? "?";
        const path = components.get(/component: (\w+)/.exec(block)?.[1] ?? "");
        const source = path ? code.find((candidate) => candidate.path === path.replace(/^@\//, ""))?.text ?? "" : "";
        if (!path) offenders.push(`${type}: no component import`);
        if (!/schemeField\(|key: "scheme"/.test(block)) offenders.push(`${type}: no colour scheme field`);
        if (!/styleField\(|key: "style"/.test(block)) offenders.push(`${type}: no style field`);
        if (!source.includes('"@/components/ui/Section.astro"')) offenders.push(`${type}: does not render through Section.astro`);
      }
    }
    expect(checked).toBeGreaterThan(15);
    expect(offenders).toEqual([]);
  });
});
