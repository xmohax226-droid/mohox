#!/usr/bin/env node
/**
 * How closely a theme page matches the page it recreates, section by section.
 *
 *   npm run design:compare -- <slug>               both widths, from design/map.json
 *   npm run design:compare -- --all                every page design/map.json maps, both widths
 *   npm run design:compare -- <slug> --width desktop
 *   npm run design:compare -- --reference design/pages/home/desktop.png --page http://localhost:4321/en/
 *
 * The source page's sections (from design:capture) are paired in order with
 * the theme page's, allowing a missing or an extra section. Each pair scores
 * 0–100 from three measures: height, colour (the band and its palette) and
 * layout (where light and dark sit, on a coarse grid). The page's score is the
 * height-weighted sum, so a missing section costs what it weighs. Words and
 * photos may differ; the design may not.
 *
 * Writes design/compare/<slug>-<width>/{report.json, compare.md, page.png,
 * reference.png}. Exit 0 when every width meets its target, 1 when not, 2 when
 * the run failed. Each run is added to history.json there, which tells
 * npm run theme:next whether a page below its target has stopped rising.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { chromium } from "playwright";
import { DESIGN, ROOT, WIDTHS, fail, parseArgs, readJson, themeFingerprint, writeJson } from "./lib.mjs";
import { PLATEAU, TARGETS, plateauOf } from "./compare-targets.mjs";
import { PHOTOS_FILE, SEEDED_FILE, fingerprint } from "./photos.mjs";
import { BROWSER_USER_AGENT, freezeMotion, scrollThrough, sectionsInBrowser } from "./page-tools.mjs";

const { options, positional } = parseArgs();
const slug = positional[0];
const themeUrl = String(options["theme-url"] ?? process.env.THEME_URL ?? "http://localhost:4321").replace(/\/$/, "");

function jobs() {
  if (options.reference && options.page) {
    const width = options.width && WIDTHS[options.width] ? options.width : "desktop";
    const data = options["reference-data"] ? readJson(resolve(options["reference-data"])) : null;
    return [{ slug: options.name ?? "manual", width, reference: resolve(options.reference), referenceData: data, page: options.page }];
  }
  if (options.all) {
    const all = (readJson(join(DESIGN, "map.json"))?.pages ?? []).filter((p) => p.theme && !p.skip).map((p) => p.slug);
    if (!all.length) fail("design/map.json maps no page yet.", 2);
    return all.flatMap((name) => jobsOf(name));
  }
  if (!slug) fail("Name a captured page: npm run design:compare -- home   (slugs are in design/pages.json), or --all", 2);
  return jobsOf(slug);
}

function jobsOf(slug) {
  const page = (readJson(join(DESIGN, "pages.json")) ?? []).find((p) => p.slug === slug);
  if (!page) fail(`"${slug}" is not in design/pages.json. Run npm run design:capture first, or use a slug it lists.`, 2);
  const entry = (readJson(join(DESIGN, "map.json"))?.pages ?? []).find((p) => p.slug === slug);
  if (!entry?.theme) fail(`design/map.json has no "theme" path for "${slug}". Add { "slug": "${slug}", "theme": "/en/…" } to its pages.`, 2);
  const widths = options.width ? [options.width] : Object.keys(WIDTHS);
  return widths.map((width) => {
    const files = page.files?.[width];
    if (!files) fail(`design/pages.json has no ${width} capture for "${slug}". Capture it again.`, 2);
    return { slug, width, reference: join(ROOT, files.screenshot), referenceData: readJson(join(ROOT, files.data)), page: `${themeUrl}${entry.theme}` };
  });
}

async function capture(browser, url, width, file) {
  const context = await browser.newContext({ viewport: { width: WIDTHS[width], height: width === "phone" ? 844 : 900 }, deviceScaleFactor: 1, isMobile: width === "phone", hasTouch: width === "phone", userAgent: BROWSER_USER_AGENT });
  const page = await context.newPage();
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
    if (!response || response.status() >= 400) throw new Error(`${url} answered ${response ? response.status() : "nothing"}`);
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await scrollThrough(page);
    await freezeMotion(page);
    const sections = await page.evaluate(sectionsInBrowser);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.screenshot({ path: file, fullPage: true });
    return { sections, height };
  } finally {
    await context.close();
  }
}

/** Per section: its mean colour, a 64-bin colour histogram and a 16×16 grey grid, read from the screenshot. */
async function features(browser, png, sections) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ({ data, sections }) => {
        const img = await new Promise((done, reject) => {
          const i = new Image();
          i.onload = () => done(i);
          i.onerror = () => reject(new Error("screenshot did not load"));
          i.src = data;
        });
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        return sections.map((s) => {
          const top = Math.max(0, Math.min(s.top, img.naturalHeight - 1));
          const height = Math.max(1, Math.min(s.height, img.naturalHeight - top));
          canvas.width = 64;
          canvas.height = 64;
          ctx.drawImage(img, 0, top, img.naturalWidth, height, 0, 0, 64, 64);
          const px = ctx.getImageData(0, 0, 64, 64).data;
          const hist = new Array(64).fill(0);
          let r = 0, g = 0, b = 0;
          for (let i = 0; i < px.length; i += 4) {
            r += px[i]; g += px[i + 1]; b += px[i + 2];
            hist[(px[i] >> 6) * 16 + (px[i + 1] >> 6) * 4 + (px[i + 2] >> 6)] += 1;
          }
          const n = px.length / 4;
          canvas.width = 16;
          canvas.height = 16;
          ctx.drawImage(img, 0, top, img.naturalWidth, height, 0, 0, 16, 16);
          const small = ctx.getImageData(0, 0, 16, 16).data;
          const grid = [];
          for (let i = 0; i < small.length; i += 4) grid.push(0.299 * small[i] + 0.587 * small[i + 1] + 0.114 * small[i + 2]);
          return { mean: [r / n, g / n, b / n], hist: hist.map((v) => v / n), grid };
        });
      },
      { data: `data:image/png;base64,${readFileSync(png).toString("base64")}`, sections },
    );
  } finally {
    await page.close();
  }
}

/**
 * Where photos (2) and text or controls (1) sit on a 24×24 grid of each
 * section. A cell with content scores 1 when the other section has the same
 * kind within one cell of it, 0.5 when it has the other kind there, and 0 when
 * it has nothing there; both sections' cells count. One cell of slack keeps a
 * thin band (a header is 24 rows of a few pixels) from scoring a line of text
 * a few pixels lower as missing.
 */
function maskSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return null;
  const size = Math.round(Math.sqrt(a.length));
  const near = (mask, i, code) => {
    const x = i % size;
    const y = Math.floor(i / size);
    let other = false;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const cell = mask[ny * size + nx];
        if (cell === code) return 1;
        if (cell !== "0") other = true;
      }
    }
    return other ? 0.5 : 0;
  };
  let counted = 0;
  let total = 0;
  for (const [from, to] of [[a, b], [b, a]]) {
    for (let i = 0; i < from.length; i += 1) {
      if (from[i] === "0") continue;
      counted += 1;
      total += near(to, i, from[i]);
    }
  }
  return counted === 0 ? 1 : total / counted;
}

async function imageSize(browser, png) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      (data) =>
        new Promise((done) => {
          const img = new Image();
          img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
          img.onerror = () => done({ width: 0, height: 0 });
          img.src = data;
        }),
      `data:image/png;base64,${readFileSync(png).toString("base64")}`,
    );
  } finally {
    await page.close();
  }
}

const hex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

function similarity(a, b, fa, fb) {
  const height = Math.min(a.height, b.height) / Math.max(a.height, b.height);
  const colour = fa.hist.reduce((sum, v, i) => sum + Math.min(v, fb.hist[i]), 0);
  const stats = (grid) => {
    const mean = grid.reduce((s, v) => s + v, 0) / grid.length;
    const sd = Math.sqrt(grid.reduce((s, v) => s + (v - mean) ** 2, 0) / grid.length);
    return { mean, sd };
  };
  const sa = stats(fa.grid);
  const sb = stats(fb.grid);
  let tone;
  if (sa.sd < 6 && sb.sd < 6) tone = 1 - Math.min(1, Math.abs(sa.mean - sb.mean) / 64);
  else if (sa.sd < 6 || sb.sd < 6) tone = 0.2;
  else {
    let cov = 0;
    for (let i = 0; i < fa.grid.length; i += 1) cov += (fa.grid[i] - sa.mean) * (fb.grid[i] - sb.mean);
    tone = Math.max(0, cov / fa.grid.length / (sa.sd * sb.sd));
  }
  const layout = maskSimilarity(a.mask, b.mask) ?? tone;
  return { height, colour, layout, score: 0.2 * height + 0.3 * colour + 0.5 * layout };
}

/** Pairs the two section lists in order, skipping a section on either side when that scores higher. */
function align(ref, ours, refF, ourF) {
  const refTotal = ref.reduce((s, x) => s + x.height, 0) || 1;
  const ourTotal = ours.reduce((s, x) => s + x.height, 0) || 1;
  const n = ref.length;
  const m = ours.length;
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const sims = Array.from({ length: n }, (_, i) => ours.map((_, j) => similarity(ref[i], ours[j], refF[i], ourF[j])));
  const weight = (i, j) => (ref[i].height / refTotal + ours[j].height / ourTotal) / 2;
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      best[i][j] = Math.max(best[i - 1][j - 1] + sims[i - 1][j - 1].score * weight(i - 1, j - 1), best[i - 1][j], best[i][j - 1]);
    }
  }
  const pairs = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (best[i][j] === best[i - 1][j - 1] + sims[i - 1][j - 1].score * weight(i - 1, j - 1)) {
      pairs.unshift({ ref: i - 1, ours: j - 1, ...sims[i - 1][j - 1] });
      i -= 1;
      j -= 1;
    } else if (best[i][j] === best[i - 1][j]) i -= 1;
    else j -= 1;
  }
  return { score: Math.round(best[n][m] * 1000) / 10, pairs };
}

/** Where photos or text sit in a section's 24×24 mask, in words: "photos 55%, on the left". */
function placement(mask, code, name) {
  if (!mask) return null;
  let count = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] !== code) continue;
    count += 1;
    x += i % 24;
    y += Math.floor(i / 24);
  }
  if (!count) return `no ${name}`;
  const cx = x / count / 23;
  const cy = y / count / 23;
  const side = cx < 0.4 ? "left" : cx > 0.6 ? "right" : "centre";
  const level = cy < 0.4 ? "top" : cy > 0.6 ? "bottom" : "middle";
  return `${name} ${Math.round((count / mask.length) * 100)}% (${level} ${side})`;
}

function advice(pair, ref, ours, refF, ourF) {
  const notes = [];
  if (pair.height < 0.8) notes.push(`height ${ours.height}px, the source is ${ref.height}px`);
  if (pair.colour < 0.7) notes.push(`colours differ: the source averages ${hex(refF.mean)}, this section ${hex(ourF.mean)}`);
  if (pair.layout < 0.6) {
    const where = (s) => [placement(s.mask, "2", "photos"), placement(s.mask, "1", "text")].filter(Boolean).join(", ");
    notes.push(ref.mask && ours.mask ? `layout differs: the source has ${where(ref)}; this section has ${where(ours)}` : "layout differs: compare where the photo, the text and the empty space sit (columns, order, alignment)");
  }
  return notes.join("; ") || "close";
}

async function run(browser, job) {
  const out = join(DESIGN, "compare", `${job.slug}-${job.width}`);
  mkdirSync(out, { recursive: true });
  const referencePng = join(out, "reference.png");
  copyFileSync(job.reference, referencePng);
  const pagePng = join(out, "page.png");
  const ours = await capture(browser, job.page, job.width, pagePng);
  let refSections = job.referenceData?.sections;
  if (!refSections?.length) {
    const size = await imageSize(browser, referencePng);
    refSections = [{ label: "the whole image", top: 0, height: size.height }];
    ours.sections = [{ label: "the whole page", top: 0, height: ours.height }];
    job.referenceData = { height: size.height };
    console.log("No captured sections for this reference: scoring the whole page's colour and tone only. Capture the source with npm run design:capture for a section-by-section score.");
  }
  const [refF, ourF] = await Promise.all([features(browser, referencePng, refSections), features(browser, pagePng, ours.sections)]);
  const { score, pairs } = align(refSections, ours.sections, refF, ourF);
  const target = Number(options.target ?? TARGETS[job.width]);
  const matched = new Set(pairs.map((p) => p.ref));
  const missing = refSections.filter((_, i) => !matched.has(i));
  const rows = pairs.map((p) => ({
    source: refSections[p.ref].label,
    theme: ours.sections[p.ours].label,
    score: Math.round(p.score * 100),
    height: Math.round(p.height * 100),
    colour: Math.round(p.colour * 100),
    layout: Math.round(p.layout * 100),
    advice: advice(p, refSections[p.ref], ours.sections[p.ours], refF[p.ref], ourF[p.ours]),
  }));
  const report = {
    slug: job.slug,
    width: job.width,
    page: job.page,
    score,
    target,
    verdict: score >= target ? "match" : "not yet",
    heights: { source: job.referenceData.height, theme: ours.height },
    sections: rows,
    missing: missing.map((s) => ({ label: s.label, height: s.height })),
    measuredAt: new Date().toISOString(),
  };
  writeJson(join(out, "report.json"), report);
  const history = [...(readJson(join(out, "history.json")) ?? []), { score, target, theme: themeFingerprint(), at: report.measuredAt }];
  writeJson(join(out, "history.json"), history);
  const plateau = score >= target ? null : plateauOf(report, history);
  const worst = [...rows].sort((a, b) => a.score - b.score).slice(0, 3);
  const md = [
    `# ${job.slug} at ${job.width} (${WIDTHS[job.width]} px): ${score} / 100, target ${target}: ${report.verdict}`,
    "",
    `Source ${job.referenceData.height}px tall, theme ${ours.height}px. Theme page: ${job.page}`,
    "",
    "## Fix first",
    "",
    ...worst.map((r) => `- **${r.source}** (${r.score}): ${r.advice}`),
    ...missing.slice(0, 5).map((s) => `- **${s.label}** (${s.height}px) has no matching section in the theme: build one in its place (the same height, colours and layout, with what Wocart has; "When the source has what Wocart lacks" in tokens-sections-content.md)`),
    "",
    ...(plateau ? [`Rounds: ${plateau.settled ? `settled after ${plateau.rounds}; record why in design/map.json ("approximate") and in the report` : plateau.why}. A round is a comparison after a change to the theme; a page settles when ${PLATEAU.rounds} rounds bring no gain of ${PLATEAU.gain} point (twice as many when it is more than ${PLATEAU.closeTo} points from its target).`, ""] : []),
    "## Every section",
    "",
    "| Source section | Theme section | Score | Height | Colour | Layout |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.source.replace(/\|/g, "/")} | ${r.theme.replace(/\|/g, "/")} | ${r.score} | ${r.height} | ${r.colour} | ${r.layout} |`),
    "",
    "Open reference.png and page.png side by side to see each difference.",
    "",
  ].join("\n");
  writeFileSync(join(out, "compare.md"), md);
  console.log(`${score >= target ? "✔" : "✖"} ${job.slug} ${job.width}: ${score} / 100 (target ${target})  → ${relative(ROOT, join(out, "compare.md"))}`);
  return score >= target;
}

const sectionPlan = readJson(PHOTOS_FILE);
if (sectionPlan && typeof sectionPlan === "object" && !Array.isArray(sectionPlan)) {
  const seeded = readJson(SEEDED_FILE, {});
  const stale = Object.entries(sectionPlan).filter(([surface, entries]) => seeded[surface] !== fingerprint(surface, entries)).map(([surface]) => surface);
  if (stale.length) fail(`The local store still shows an older copy of ${stale.join(", ")}: its default document changed since npm run store:photos. Run npm run store:photos, then compare again.`, 2);
}

const browser = await chromium.launch().catch((error) => fail(`Chromium did not start (${error.message.split("\n")[0]}). Run: npx playwright install chromium`, 2));
let allMet = true;
try {
  for (const job of jobs()) {
    if (!existsSync(job.reference)) fail(`${job.reference} is missing. Capture the source again.`, 2);
    allMet = (await run(browser, job)) && allMet;
  }
} catch (error) {
  await browser.close();
  fail(error.message, 2);
}
await browser.close();
process.exit(allMet ? 0 : 1);
