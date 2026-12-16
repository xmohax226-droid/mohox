#!/usr/bin/env node
/**
 * Captures a website's design to measure it: each page at 1440 px and 390 px,
 * with its sections, type, colours, fonts, motion and photos.
 *
 *   npm run design:capture -- https://example.com [--max-pages 10] [--pages /,/about]
 *
 * A failed page is tried once more. --pages captures those pages again and
 * keeps the rest of an earlier capture of the same site.
 *
 * Writes design/source.json, design/pages.json and, per page,
 * design/pages/<slug>/{desktop,phone}.png, {desktop,phone}.json and notes.md.
 * The output is for measuring: the theme never ships the site's code, fonts,
 * photos or words.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { chromium } from "playwright";
import { DESIGN, ROOT, WIDTHS, fail, parseArgs, readJson, slugOf, writeJson } from "./lib.mjs";
import {
  BROWSER_USER_AGENT,
  freezeMotion,
  motionInBrowser,
  open,
  revealStateInBrowser,
  revealsBetween,
  scrollThrough,
  sectionsInBrowser,
  styleInBrowser,
} from "./page-tools.mjs";

const { options, positional } = parseArgs();
const requested = positional[0] ?? options.url ?? readJson(join(DESIGN, "brief.json"))?.url;
if (!requested || !/^https?:\/\//.test(requested)) fail("Give the site's address: npm run design:capture -- https://example.com");
const start = await demoOf(requested);
const origin = new URL(start).origin;

/** A theme marketplace's listing page is not the design: its demo store is. Shopify's theme store links each listing to one. */
async function demoOf(url) {
  if (new URL(url).host !== "themes.shopify.com") return url;
  const response = await fetch(url, { headers: { "user-agent": BROWSER_USER_AGENT } }).catch(() => null);
  const html = response?.ok ? await response.text() : "";
  const demo = html.match(/https:\/\/[a-z0-9-]+\.myshopify\.com\/?/)?.[0];
  if (!demo) fail(`${url} is a Shopify theme listing, and its demo store link was not found. Open the listing, follow "View demo store", and capture that address.`);
  console.log(`${url} is Shopify's listing of the theme; capturing its demo store, ${demo}`);
  return demo;
}
const maxPages = Number(options["max-pages"] ?? 10);

async function sitemapUrls(url, depth = 0) {
  if (depth > 2) return [];
  try {
    const response = await fetch(url, { headers: { "user-agent": BROWSER_USER_AGENT } });
    if (!response.ok) return [];
    const xml = await response.text();
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    if (/<sitemapindex/i.test(xml)) {
      const nested = await Promise.all(locs.slice(0, 8).map((loc) => sitemapUrls(loc, depth + 1)));
      return nested.flat();
    }
    return locs;
  } catch {
    return [];
  }
}

/** Home first, then one or two pages of each kind (products, collections, pages, blog…), so each template is seen once. */
function choosePages(candidates) {
  const sameSite = [...new Set(candidates.map((u) => u.split("#")[0]).filter((u) => u.startsWith(origin)))];
  const byKind = new Map();
  for (const url of sameSite) {
    const path = new URL(url).pathname;
    if (/\.(xml|pdf|jpg|jpeg|png|webp|gif|svg|zip|json|md|txt|csv|atom|rss)$/i.test(path) || /\/(cdn|cart\/add|account|login|policies\/|tools\/)/.test(path) || /^\/(blogs?|articles?|news|journal|cart)(\/|$)/.test(path)) continue;
    const parts = path.split("/").filter(Boolean);
    const kind = parts.length === 0 ? "home" : parts.length === 1 ? `page:${parts[0]}` : parts[0];
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(url);
  }
  const chosen = [`${origin}/`];
  const kinds = [...byKind.keys()].filter((k) => k !== "home");
  for (let round = 0; round < 2 && chosen.length < maxPages; round += 1) {
    for (const kind of kinds) {
      const list = byKind.get(kind);
      if (kind.startsWith("page:") && round > 0) continue;
      if (list[round] && !chosen.includes(list[round]) && chosen.length < maxPages) chosen.push(list[round]);
    }
  }
  return chosen;
}

async function capturePage(browser, url, slug) {
  const folder = join(DESIGN, "pages", slug);
  mkdirSync(folder, { recursive: true });
  const result = { slug, url, files: {} };
  for (const [name, width] of Object.entries(WIDTHS)) {
    const context = await browser.newContext({
      viewport: { width, height: name === "phone" ? 844 : 900 },
      deviceScaleFactor: 1,
      isMobile: name === "phone",
      hasTouch: name === "phone",
      userAgent: BROWSER_USER_AGENT,
    });
    const page = await context.newPage();
    try {
      await open(page, url);
      const before = name === "desktop" ? await page.evaluate(revealStateInBrowser) : [];
      await scrollThrough(page);
      const after = name === "desktop" ? await page.evaluate(revealStateInBrowser) : [];
      const motion = name === "desktop" ? { ...(await page.evaluate(motionInBrowser)), reveals: revealsBetween(before, after), hovers: await hovers(page) } : undefined;
      const style = await page.evaluate(styleInBrowser);
      await freezeMotion(page);
      const sections = await page.evaluate(sectionsInBrowser);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const png = join(folder, `${name}.png`);
      await page.screenshot({ path: png, fullPage: true });
      const data = { url, width, height, capturedAt: new Date().toISOString(), sections, ...style, ...(motion ? { motion } : {}) };
      writeJson(join(folder, `${name}.json`), data);
      result.files[name] = { screenshot: relative(ROOT, png), data: relative(ROOT, join(folder, `${name}.json`)) };
      result.title = result.title ?? style.title;
    } catch (error) {
      result.error = `${name}: ${error.message.split("\n")[0]}`;
    } finally {
      await context.close();
    }
  }
  if (!result.error) writeFileSync(join(folder, "notes.md"), notes(slug, url, readJson(join(folder, "desktop.json")), readJson(join(folder, "phone.json"))));
  return result;
}

/** What hovering a button, a link and a card changes: colour, background, shadow, transform. */
async function hovers(page) {
  const targets = await page.evaluate(() => {
    const pick = (selector) => [...document.querySelectorAll(selector)].find((n) => {
      const b = n.getBoundingClientRect();
      return b.width > 20 && b.height > 12 && b.top >= 0 && b.top < window.innerHeight * 3;
    });
    return [
      ["button", "button, a[class*=button], a[class*=btn]"],
      ["nav link", "header nav a, header a"],
      ["card", "[class*=card] a, [class*=product] a"],
    ].map(([role, selector]) => {
      const node = pick(selector);
      if (!node) return null;
      node.setAttribute("data-wocart-hover", role);
      return role;
    }).filter(Boolean);
  });
  const results = [];
  for (const role of targets) {
    const locator = page.locator(`[data-wocart-hover="${role}"]`).first();
    const read = () => locator.evaluate((node) => {
      const pick = (n) => {
        const s = getComputedStyle(n);
        return { color: s.color, background: s.backgroundColor, shadow: s.boxShadow, transform: s.transform, opacity: s.opacity, textDecoration: s.textDecorationLine, transition: `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}` };
      };
      const img = node.querySelector("img");
      return { self: pick(node), image: img ? pick(img) : null };
    });
    try {
      await locator.scrollIntoViewIfNeeded({ timeout: 3000 });
      const before = await read();
      await locator.hover({ timeout: 3000 });
      await page.waitForTimeout(700);
      const after = await read();
      const changed = {};
      for (const part of ["self", "image"]) {
        if (!before[part] || !after[part]) continue;
        for (const key of Object.keys(before[part])) if (key !== "transition" && before[part][key] !== after[part][key]) changed[`${part}.${key}`] = `${before[part][key]} → ${after[part][key]}`;
      }
      results.push({ role, transition: before.self.transition, changed });
      await page.mouse.move(0, 0);
    } catch {
      results.push({ role, changed: {}, note: "could not hover" });
    }
  }
  return results;
}

function notes(slug, url, desktop, phone) {
  const lines = [`# ${slug}`, "", `Source: ${url}`, "", "Measured values to rebuild with the theme's own tokens. Never copy the site's code, fonts, photos or words.", ""];
  lines.push("## Sections (desktop, top to bottom)", "", "| # | Section | Height (desktop / phone) | Background | Photos |", "| --- | --- | --- | --- | --- |");
  desktop.sections.forEach((s, i) => {
    const p = phone?.sections?.[i];
    lines.push(`| ${i + 1} | ${s.label.replace(/\|/g, "/")} | ${s.height}px / ${p ? `${p.height}px` : "—"} | ${s.background}${s.backgroundImage ? " + image" : ""} | ${s.images} |`);
  });
  lines.push("", "## Photos per section (desktop, largest first)", "", "Test data for the local store (`store:catalog`, `store:photos`). A Shopify address takes a larger copy with a bigger `width=`.", "");
  desktop.sections.forEach((s, i) => {
    if (!s.photos?.length) return;
    lines.push(`${i + 1}. ${s.label.replace(/\|/g, "/")}`);
    for (const photo of s.photos) lines.push(`   - ${photo.shown[0]}×${photo.shown[1]} ${photo.src}`);
  });
  lines.push("", "## Type", "", "| Role | Family | Size | Weight | Line height | Letter spacing | Case | Colour |", "| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [role, list] of Object.entries(desktop.type)) for (const t of list) lines.push(`| ${role} | ${t.family} | ${t.size} | ${t.weight} | ${t.lineHeight} | ${t.letterSpacing} | ${t.transform} | ${t.color} |`);
  lines.push("", "## Buttons", "");
  for (const b of desktop.buttons) lines.push(`- background ${b.background}, text ${b.color}, radius ${b.radius}, border ${b.border}, height ${b.height}, padding ${b.padding}, font ${b.font}, ${b.transform}, letter spacing ${b.letterSpacing}`);
  lines.push("", "## Colours (most used first)", "");
  for (const c of desktop.colors) lines.push(`- ${c.hex}: text ${c.text}, background ${c.background}, border ${c.border}`);
  lines.push("", "## Fonts loaded", "", ...desktop.fonts.map((f) => `- ${f}`));
  lines.push("", "## Corners and widths", "", ...desktop.radii.map((r) => `- radius ${r.value} (${r.uses})`), ...desktop.maxWidths.map((w) => `- max-width ${w.value} (${w.uses})`));
  const m = desktop.motion;
  if (m) {
    lines.push("", "## Motion", "");
    for (const r of m.reveals) lines.push(`- reveals on scroll: ${r.element}: ${JSON.stringify(r.from)} → ${JSON.stringify(r.to)}`);
    for (const h of m.hovers) lines.push(`- hover ${h.role}: ${Object.entries(h.changed).map(([k, v]) => `${k} ${v}`).join("; ") || "no visible change"} (${h.transition ?? ""})`);
    for (const t of m.transitions.slice(0, 8)) lines.push(`- transition ${t.property} ${t.duration} ${t.easing} (${t.uses} elements, e.g. ${t.example})`);
    for (const a of m.animations.slice(0, 8)) lines.push(`- animation ${a.name} ${a.duration} ${a.easing} on ${a.element}`);
    for (const k of m.keyframes.slice(0, 8)) lines.push(`- @keyframes ${k.name}: ${k.steps.join(" ")}`);
  }
  lines.push("", `Photos on the page: ${desktop.images.length} (see desktop.json). They are the site's: they go into the local store as test data (npm run store:catalog, npm run store:photos), never into the theme's files.`, "");
  return lines.join("\n");
}

const browser = await chromium.launch().catch((error) => fail(`Chromium did not start (${error.message.split("\n")[0]}). Run: npx playwright install chromium`));
const discovered = options.pages
  ? String(options.pages).split(",").map((p) => new URL(p.trim(), origin).href)
  : choosePages([...(await sitemapUrls(`${origin}/sitemap.xml`)), ...(await linksOf(browser, start))]);
console.log(`Capturing ${discovered.length} page(s) of ${origin} at ${WIDTHS.desktop} and ${WIDTHS.phone} px…`);
const pages = [];
const used = new Set();
for (const url of discovered) {
  let slug = slugOf(url);
  while (used.has(slug)) slug = `${slug}-2`;
  used.add(slug);
  let result = await capturePage(browser, url, slug);
  if (result.error || !result.files.desktop || !result.files.phone) {
    console.log(`  … ${slug}: ${result.error ?? "one width missing"}; trying once more`);
    result = await capturePage(browser, url, slug);
  }
  console.log(result.error ? `  ✖ ${slug}: ${result.error}` : `  ✔ ${slug}  ${url}`);
  pages.push(result);
}
await browser.close();

async function linksOf(browserInstance, url) {
  const page = await browserInstance.newPage({ userAgent: BROWSER_USER_AGENT });
  try {
    await open(page, url);
    return await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.href));
  } catch {
    return [];
  } finally {
    await page.close();
  }
}

const earlier = options.pages && readJson(join(DESIGN, "source.json"))?.origin === origin ? readJson(join(DESIGN, "pages.json")) ?? [] : [];
writeJson(join(DESIGN, "pages.json"), [...earlier.filter((p) => !pages.some((q) => q.slug === p.slug)), ...pages]);
writeJson(join(DESIGN, "source.json"), { url: start, requested, origin, capturedAt: new Date().toISOString() });
const ok = pages.filter((p) => !p.error).length;
console.log(`\n${ok} of ${pages.length} page(s) captured in design/pages/. Read each page's notes.md first.`);
const failed = pages.filter((p) => p.error || !p.files.desktop || !p.files.phone);
if (failed.length) console.log(`Not captured, so not mapped or compared: ${failed.map((p) => `${p.slug} (${p.error ?? "one width missing"})`).join(", ")}. Capture one again with npm run design:capture -- ${origin} --pages <its path> when it matters to the design.`);
if (!ok) process.exit(1);
