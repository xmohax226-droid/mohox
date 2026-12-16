/**
 * Page QA for a running theme: every page the store links to, at a desktop
 * width and at a phone width, in one language. It reports what the eye can
 * miss in a screenshot and what a check can name:
 *
 *   overflow     an element wider than the viewport (outside a swipe row)
 *   broken       an image that did not load
 *   keys         a translation key printed as text
 *   errors       a console error or an uncaught exception
 *   contrast     text below WCAG AA on the surface it is read from
 *   partial-row  a grid whose last row leaves empty columns (a warning)
 *
 * Run it through npm, in every language: npm run theme:qa
 * (scripts/wocart/qa.mjs passes --base, --lang, --out and --frames).
 * Writes <out>/<lang>.json. Exit status 1 when a page has an overflow, a
 * broken image, a leaked key, a console error or a contrast failure.
 * Warnings never fail the run.
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const option = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at !== -1 && process.argv[at + 1] && !process.argv[at + 1].startsWith("--") ? process.argv[at + 1] : at !== -1 ? "1" : fallback;
};
const BASE = option("base", "http://localhost:4321").replace(/\/$/, "");
const LANG = option("lang", "ar");
const OUT = path.resolve(option("out", path.join(process.cwd(), "design", "qa")));
const FRAMES = option("frames", "") === "1";
const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};

/** Pages to visit: the fixed ones, then the first few the home page links to. */
async function languagePrefix(page) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const root = await page.getAttribute("html", "lang");
  return root === LANG ? "" : `/${LANG}`;
}

async function discoverRoutes(page, prefix) {
  await page.goto(`${BASE}${prefix}/`, { waitUntil: "networkidle" });
  const links = await page.$$eval("a[href]", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
  const internal = [...new Set(links.filter((h) => h && h.startsWith("/")).map((h) => h.split(/[?#]/)[0]))];
  const pick = (needle, count) => internal.filter((h) => h.includes(needle)).slice(0, count);
  const strip = (href) => href.replace(/^\/(ar|fr|en)(?=\/|$)/, "").replace(/^\//, "");
  const routes = [
    "",
    ...pick("/products/", 2).map(strip),
    ...pick("/collections/", 1).map(strip),
    ...pick("/pages/", 1).map(strip),
    "products",
    "search?q=a",
    "contact",
    "track-order",
    "checkout",
    "this-page-does-not-exist",
  ];
  return [...new Set(routes)];
}

/** The page's own checks, run inside the page. */
const AUDIT = () => {
  const vw = window.innerWidth;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
    return { r, cs };
  };
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const pc = getComputedStyle(p);
      if (pc.overflowX !== "visible" && pc.overflow !== "visible") {
        const pr = p.getBoundingClientRect();
        if (pr.right <= vw + 1 && pr.left >= -1) return true;
      }
    }
    return false;
  };
  const overflow = [];
  for (const el of document.querySelectorAll("body *")) {
    const v = visible(el);
    if (!v || (v.r.right <= vw + 1 && v.r.left >= -1)) continue;
    if (!clippedByAncestor(el)) overflow.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} ${Math.round(v.r.left)}..${Math.round(v.r.right)}`);
  }

  const broken = [...document.images].filter((img) => img.complete && img.naturalWidth === 0 && img.getAttribute("src")).map((img) => img.getAttribute("src").slice(0, 90));

  const keys = (document.body.innerText.match(/\b[a-z]{3,}\.[a-z][A-Za-z]{2,}\b/g) || []).filter((k) => /^(cart|checkout|product|order|common|nav|footer|home|search|contact|track|header|offer|reviews|theme|store)\./.test(k));

  const swatch = document.createElement("canvas");
  swatch.width = 1;
  swatch.height = 1;
  const pen = swatch.getContext("2d", { willReadFrequently: true });
  const colours = new Map();
  const parse = (c) => {
    if (!c) return null;
    if (colours.has(c)) return colours.get(c);
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#010203";
    pen.fillStyle = c;
    if (pen.fillStyle === "#010203" && !/^#010203$/i.test(c.trim())) {
      colours.set(c, null);
      return null;
    }
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    const value = { r, g, b, a: a / 255 };
    colours.set(c, value);
    return value;
  };
  const luminance = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const surface = (el) => {
    const layers = [];
    let photo = false;
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== "none" || (n.querySelector && n.querySelector(":scope > img, :scope > picture"))) photo = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return { base, photo };
  };
  const contrast = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent.trim().length < 2) continue;
    const el = node.parentElement;
    if (!el || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) continue;
    const v = visible(el);
    if (!v) continue;
    let opacity = 1;
    for (let n = el; n; n = n.parentElement) opacity *= parseFloat(getComputedStyle(n).opacity);
    if (opacity < 0.99) continue;
    const fg0 = parse(v.cs.color);
    if (!fg0) continue;
    const { base, photo } = surface(el);
    const fg = over(fg0, base);
    const [hi, lo] = [luminance(fg), luminance(base)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const size = parseFloat(v.cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && parseInt(v.cs.fontWeight, 10) >= 700);
    const need = large ? 3 : 4.5;
    if (ratio < need) contrast.push({ ratio: Math.round(ratio * 100) / 100, need, photo, text: node.textContent.trim().slice(0, 40), cls: String(el.className).split(" ")[0] || el.tagName.toLowerCase() });
  }

  const partialRows = [];
  for (const grid of document.querySelectorAll("[class*='grid'], [class*='cards'], [class*='testimonials']")) {
    const cs = getComputedStyle(grid);
    if (cs.display !== "grid") continue;
    const kids = [...grid.children].filter((k) => visible(k));
    if (kids.length < 2) continue;
    const rows = new Map();
    for (const k of kids) { const top = Math.round(k.getBoundingClientRect().top); rows.set(top, (rows.get(top) || 0) + 1); }
    const perRow = Math.max(...rows.values());
    const last = rows.get([...rows.keys()].sort((a, b) => b - a)[0]);
    if (rows.size > 1 && last < perRow && cs.gridTemplateColumns.split(" ").length === perRow) {
      partialRows.push(`${grid.className.split(" ")[0]} last row ${last} of ${perRow}`);
    }
  }
  return { scrollWidth: document.documentElement.scrollWidth, innerWidth: vw, overflow: overflow.slice(0, 8), overflowCount: overflow.length, broken: broken.slice(0, 5), keys: keys.slice(0, 5), contrast, partialRows };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const probe = await browser.newPage();
  const prefix = await languagePrefix(probe);
  const routes = await discoverRoutes(probe, prefix);
  await probe.close();
  const failures = [];
  const warnings = [];
  for (const [vpName, vpOpts] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({ ...vpOpts, locale: LANG === "ar" ? "ar-DZ" : LANG === "fr" ? "fr-DZ" : "en-US" });
    for (const route of routes) {
      const page = await context.newPage();
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(`uncaught ${e.message}`));
      const url = `${BASE}${prefix}/${route}`.replace(/\/$/, "");
      const label = `${LANG} ${vpName} /${route}`;
      try {
        await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
        await page.evaluate(async () => {
          document.documentElement.style.setProperty("scroll-behavior", "auto", "important");
          for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(900);
        const info = await page.evaluate(AUDIT);
        const realErrors = errors.filter((e) => !/status of 404/.test(e) || !route.includes("this-page-does-not-exist"));
        if (info.horizontalScroll || info.scrollWidth > info.innerWidth) failures.push(`${label}: wider than the viewport (${info.scrollWidth}px)`);
        if (info.overflowCount) failures.push(`${label}: ${info.overflowCount} overflow, e.g. ${info.overflow.slice(0, 2).join("; ")}`);
        if (info.broken.length) failures.push(`${label}: broken images ${info.broken.join(", ")}`);
        if (info.keys.length) failures.push(`${label}: translation keys printed ${info.keys.join(", ")}`);
        if (realErrors.length) failures.push(`${label}: console errors ${realErrors.slice(0, 2).join(" | ").slice(0, 180)}`);
        for (const c of info.contrast) {
          const line = c.photo
            ? `${label}: text "${c.text}" on ${c.cls} sits over a photo, whose contrast a script cannot measure: look at it, and give the text a scrim or a darker veil when any part of the photo is as light as the text`
            : `${label}: text "${c.text}" ${c.ratio}:1 (needs ${c.need}) on ${c.cls}`;
          (c.photo ? warnings : failures).push(line);
        }
        for (const row of info.partialRows) warnings.push(`${label}: ${row}`);
        if (FRAMES) {
          const dir = path.join(OUT, `${LANG}-${vpName}-${(route || "home").replace(/[^a-z0-9]+/gi, "_")}`);
          fs.mkdirSync(dir, { recursive: true });
          const h = vpOpts.viewport.height;
          const total = await page.evaluate(() => document.documentElement.scrollHeight);
          for (let y = 0, i = 0; y < total && i < 14; y += h - 80, i++) {
            await page.evaluate((yy) => window.scrollTo(0, yy), y);
            await page.waitForTimeout(700);
            await page.screenshot({ path: path.join(dir, `${String(i).padStart(2, "0")}.png`) });
          }
        }
      } catch (e) {
        failures.push(`${label}: did not load (${e.message.split("\n")[0].slice(0, 120)})`);
      }
      await page.close();
    }
    await context.close();
  }
  await browser.close();
  console.log(`routes: ${routes.map((r) => "/" + r).join("  ")}`);
  console.log(`page-viewports: ${routes.length * Object.keys(VIEWPORTS).length}`);
  console.log(`warnings (${warnings.length}):`); warnings.forEach((w) => console.log("  " + w));
  console.log(`failures (${failures.length}):`); failures.forEach((f) => console.log("  " + f));
  fs.writeFileSync(path.join(OUT, `${LANG}.json`), `${JSON.stringify({ lang: LANG, base: BASE, routes, failures, warnings, at: new Date().toISOString() }, null, 2)}\n`);
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error("QA could not run:", e.message); process.exit(2); });
