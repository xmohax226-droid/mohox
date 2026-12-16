#!/usr/bin/env node
/**
 * What is left before this theme recreates its design and is ready to ship.
 * It checks every gate in order and prints the one next step, with the exact
 * command. Run it after every step; the work is done only when it prints DONE.
 *
 *   npm run theme:next
 *
 * A check counts only when it ran after the theme's last change (src/,
 * public/, astro.config.mjs, package.json). Exit 0 at DONE, 1 otherwise.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DESIGN, ROOT, STATE, STORE_STATE, WIDTHS, brandWords, getJson, mtime, newestThemeChange, readDevVars, readJson } from "./lib.mjs";
import { TARGETS, homeDesignGaps, plateauOf } from "./compare-targets.mjs";
import { PHOTOS_FILE, SEEDED_FILE, fingerprint } from "./photos.mjs";

const SKILL = ".agents/skills/wocart-theme-from-design";
const themeUrl = (process.env.THEME_URL ?? readJson(join(STATE, "theme-url.json"))?.url ?? "http://localhost:4321").replace(/\/$/, "");
const done = [];

function next(title, lines, read) {
  for (const line of done) console.log(`  ✔ ${line}`);
  console.log(`\n➜ NEXT: ${title}\n`);
  for (const line of lines) console.log(`    ${line}`);
  if (read) console.log(`\n  Read first: ${read}`);
  console.log("\nThe theme is not finished. Do this step, commit the theme if it changed (git add -A, then git commit naming the step), and run npm run theme:next again. Stop only when it prints DONE.");
  process.exit(1);
}

const changed = newestThemeChange();
const fresh = (path) => mtime(path) >= changed;

const brief = readJson(join(DESIGN, "brief.json"));
const imageBrief = typeof brief?.image === "string" && !brief?.url;
if ((!imageBrief && !/^https?:\/\//.test(brief?.url ?? "")) || !["design-only", "owner-content"].includes(brief?.rights)) {
  next("write design/brief.json", [
    'Create design/brief.json with the site to recreate and who owns its content:',
    '  { "url": "https://the-site.example/", "name": "My theme", "rights": "design-only" }',
    'From a screenshot instead of a site: { "image": "design/pages/home/desktop.png", "name": "My theme", "rights": "design-only" }',
    '"rights" is "design-only" unless the developer said they own the site\'s photos and words ("owner-content").',
  ], `${SKILL}/references/inputs-and-rights.md`);
}
if (imageBrief && !existsSync(join(ROOT, brief.image))) next(`put the design image at ${brief.image}`, ["The brief names it, and it is not there."], `${SKILL}/references/measure-the-design.md`);
const themeKey = /THEME_KEY = "([^"]+)"/.exec(readFileSync(join(ROOT, "src", "theme", "key.ts"), "utf8"))?.[1] ?? "";
const packageName = readJson(join(ROOT, "package.json"))?.name ?? "";
const sourceWords = brandWords(brief.url, readJson(join(DESIGN, "source.json"))?.url);
const branded = sourceWords.filter((word) => [themeKey, packageName].some((name) => name.split(/[^a-z0-9]+/).includes(word)));
if (branded.length) {
  next(`give the theme a name of its own (its key "${themeKey}" or package name "${packageName}" carries the source's "${branded.join(", ")}")`, [
    "The key is permanent once a store edits the theme, and the theme never carries the source's brand.",
    "Choose a neutral name (the brief's \"name\", or a word for the look: \"bold-grid\", \"atelier\"), then write it as the key in",
    "src/theme/key.ts (THEME_KEY), \"name\" in package.json, \"name\" in wrangler.jsonc and the title in README.md.",
  ], `${SKILL}/references/inputs-and-rights.md`);
}
done.push(`brief: ${brief.url ?? brief.image} (${brief.rights}), theme key ${themeKey}`);

if (!existsSync(join(ROOT, "node_modules", "@wocart", "theme")) || !existsSync(join(ROOT, "node_modules", "playwright"))) {
  next("install the project", ["npm install"]);
}
try {
  const { chromium } = await import("playwright");
  if (!existsSync(chromium.executablePath())) throw new Error("missing");
} catch {
  next("install the browser the design tools use", ["npx playwright install chromium"]);
}
const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
if (git("rev-parse", "--is-inside-work-tree").status !== 0) next("give the theme a git repository", ["git init"]);
if (git("rev-parse", "--verify", "HEAD").status !== 0) {
  next("commit the theme as it starts", ["git add -A", 'git commit -m "Start the theme"', "(design/ and .wocart/ are ignored: they are never committed.)"]);
}
done.push("project installed");

const pages = readJson(join(DESIGN, "pages.json")) ?? [];
const source = readJson(join(DESIGN, "source.json"));
const captured = imageBrief ? [{ slug: "home", image: brief.image }] : pages.filter((p) => !p.error && p.files?.desktop && p.files?.phone);
const answersBrief = source && [source.url, source.requested].filter(Boolean).some((u) => new URL(u).host === new URL(brief.url).host);
if (!imageBrief && (!captured.length || !answersBrief)) {
  next("capture the design", [`npm run design:capture -- ${brief.url}`], `${SKILL}/references/measure-the-design.md`);
}
done.push(imageBrief ? "design: one image" : `design captured: ${captured.length} page(s)`);

const map = readJson(join(DESIGN, "map.json"));
const isPath = (value) => typeof value === "string" && /^\/[^\s<>…]*$/.test(value) && !/todo/i.test(value);
const isReason = (value) => typeof value === "string" && value.trim().length >= 20 && !/^(todo|only when)/i.test(value.trim());
const storePage = (value) => /^\/[a-z]{2}\/pages\//.test(value ?? "");
const entries = new Map((map?.pages ?? []).map((p) => [p.slug, { ...p, theme: isPath(p.theme) && !storePage(p.theme) && !p.skip ? p.theme : undefined }]));
const onStorePages = (map?.pages ?? []).filter((p) => !p.skip && storePage(p.theme)).map((p) => p.slug);
const unmapped = captured.filter((p) => {
  const e = entries.get(p.slug);
  return !e || (!e.theme && !isReason(e.skip));
});
if (!map || unmapped.length || !entries.get("home")?.theme) {
  next("map each captured page to a theme page", [
    "Write design/map.json: every captured page either gets the theme path that recreates it, or is skipped with the reason.",
    "Compare in a left-to-right language, as the source reads: use the /en/ (or /fr/) path.",
    "",
    JSON.stringify({ pages: captured.map((p) => (p.slug === "home" ? { slug: p.slug, theme: "/en/" } : { slug: p.slug, theme: "TODO" })) }, null, 2)
      .split("\n")
      .join("\n    "),
    "",
    'Replace each "TODO" with the theme page that recreates it, such as "/en/collections/<handle>",',
    '"/en/products/<handle>" or "/en/pages/<slug>", or replace the whole "theme" entry with',
    '"skip": "<why the platform has no such page>" (20 characters or more).',
    "",
    unmapped.length ? `Not mapped yet (no theme path, a placeholder, or a reason under 20 characters): ${unmapped.map((p) => p.slug).join(", ")}` : "The home page must have a theme path.",
    onStorePages.length ? `Mapped to a store page (/<lang>/pages/…), which shows one text body the merchant writes, so it cannot recreate a designed page: ${onStorePages.join(", ")}. Skip each with its reason (a blog, an about or team page), or map it to the Wocart page that does its job.` : "",
  ], `${SKILL}/references/measure-the-design.md`);
}
const mapped = captured.filter((p) => entries.get(p.slug)?.theme);
const settled = [];
done.push(`map: ${mapped.length} page(s) to build, ${captured.length - mapped.length} skipped with a reason`);

const store = readJson(join(STORE_STATE, "store.json"));
if (!store) next("set up the local store", ["npm run store:setup"], `${SKILL}/references/store.md`);
const config = await getJson(`${store.apiUrl}/store/config`, { "X-Store-API-Key": store.storeApiKey }, 4000);
if (!config.ok) next("start the local store", ["npm run store:start"], `${SKILL}/references/store.md`);
const vars = readDevVars().values;
if (vars.COD_SERVER_URL !== store.apiUrl || vars.STORE_API_KEY !== store.storeApiKey) {
  next(".dev.vars does not point at the local store", ["npm run store:setup", "(then restart npm run dev)"], `${SKILL}/references/store.md`);
}
const languages = config.body.data.locales.map((l) => l.code);
if (!["ar", "fr", "en"].every((l) => languages.includes(l))) next("publish the store's three languages", ["npm run store:setup"], `${SKILL}/references/store.md`);
done.push(`store: ${store.apiUrl}, languages ${languages.join(", ")}`);

const products = await getJson(`${store.apiUrl}/store/products?limit=100`, { "X-Store-API-Key": store.storeApiKey });
const list = products.body?.data ?? [];
const withPhotos = list.filter((p) => p.coverImage);
const reviewed = list.filter((p) => (p.reviewStats?.reviewCount ?? 0) > 0);
if (withPhotos.length < 6 || reviewed.length < 1) {
  next("fill the store with a catalog that fits the design", [
    `The store has ${list.length} product(s), ${withPhotos.length} with a photo, ${reviewed.length} with a review. It needs at least 6 with photos and 1 with reviews.`,
    "Write design/catalog.json (the format is at the top of scripts/wocart/catalog.mjs), then:",
    "npm run store:catalog -- design/catalog.json",
  ], `${SKILL}/references/store.md`);
}
done.push(`catalog: ${list.length} product(s), ${withPhotos.length} with photos, ${reviewed.length} reviewed`);

const sectionPlan = readJson(PHOTOS_FILE);
if (!sectionPlan || typeof sectionPlan !== "object" || Array.isArray(sectionPlan)) {
  next("give the sections their photos", [
    "The source's hero, banners and other sections show photos of their own. Download them as test data and name them",
    "in design/section-photos.json (the format is at the top of scripts/wocart/photos.mjs), then:",
    "npm run store:photos",
    "When the design's sections show no photos of their own, write {} in design/section-photos.json.",
  ], `${SKILL}/references/store.md`);
}
const seededDocs = readJson(SEEDED_FILE, {});
const stale = Object.entries(sectionPlan).filter(([surface, entries]) => seededDocs[surface] !== fingerprint(surface, entries));
if (stale.length) {
  next("put the section photos into the local store", [
    "npm run store:photos",
    `(${stale.map(([surface]) => surface).join(", ")}: new, or the theme's default document changed since the last run)`,
  ], `${SKILL}/references/store.md`);
}
done.push(`section photos: ${Object.values(sectionPlan).flat().length} in the local store`);

const home = await getJson(`${themeUrl}/en/`, {}, 15000);
if (home.status !== 200 || typeof home.body !== "string") {
  next(`start the theme (nothing answers at ${themeUrl}/en/)`, [
    "npm run dev    (keep it running; started by an AI agent, it returns at once and keeps running in the background — npx astro dev stop stops it)",
    "If it starts on another port, record it: create .wocart/theme-url.json with { \"url\": \"http://localhost:<port>\" }",
  ]);
}
if (!list.some((p) => home.body.includes(`/products/${p.handle}`) || home.body.includes(p.handle))) {
  next("the theme is not showing the store's products", [
    `${themeUrl}/en/ links to none of the store's products. Restart npm run dev after npm run store:setup, and check that the home page has a product section.`,
  ], `${SKILL}/references/store.md`);
}
done.push(`theme answers at ${themeUrl}`);

const homeGaps = homeDesignGaps(readJson(join(ROOT, "src", "theme", "documents", "home.json")));
if (homeGaps.length) {
  next("design the home page's sections", [
    "src/theme/documents/home.json has:",
    ...homeGaps.map((gap) => `  - ${gap}`),
    "Build the source's hero and its bands of photos and words as designed sections, each with fields the merchant edits,",
    "and keep listings (products, collections, reviews) for the bands where the source lists them.",
  ], `${SKILL}/references/design-sections.md`);
}
done.push("home page: designed sections of the theme's own");

for (const page of mapped) {
  for (const width of imageBrief ? ["desktop"] : Object.keys(WIDTHS)) {
    const report = readJson(join(DESIGN, "compare", `${page.slug}-${width}`, "report.json"));
    const path = join(DESIGN, "compare", `${page.slug}-${width}`, "report.json");
    const command = imageBrief
      ? `npm run design:compare -- --name home --reference ${brief.image} --page ${themeUrl}${entries.get(page.slug).theme}`
      : `npm run design:compare -- ${page.slug}`;
    if (!report || !fresh(path) || !report.page?.startsWith(themeUrl)) next(`compare ${page.slug} with its design`, [command], `${SKILL}/references/match-loop.md`);
    if (report.target < TARGETS[width]) next(`compare ${page.slug} again at the real target`, [`${command}   (without --target: ${width} must reach ${TARGETS[width]})`]);
    if (report.score < report.target) {
      const history = (readJson(join(DESIGN, "compare", `${page.slug}-${width}`, "history.json")) ?? []).filter((run) => run.target >= TARGETS[width]);
      const plateau = plateauOf(report, history);
      const reason = entries.get(page.slug).approximate;
      if (!plateau.settled) {
        next(`${page.slug} at ${width} scores ${report.score} / 100; it needs ${report.target}`, [
          `Open design/compare/${page.slug}-${width}/compare.md and fix its "Fix first" list in the theme.`,
          "Look at reference.png and page.png side by side in the same folder.",
          `Then: ${command}`,
          "",
          `Below the target, the page settles only on a plateau: ${plateau.why}.`,
        ], `${SKILL}/references/match-loop.md`);
      }
      if (!isReason(reason) || reason.trim().length < 40) {
        next(`${page.slug} at ${width} has stopped rising at ${report.score} (best ${plateau.best}, target ${report.target}): say why`, [
          `Add "approximate" to its entry in design/map.json: what still differs from the source and why the platform's sections cannot close it (40 characters or more).`,
          `{ "slug": "${page.slug}", "theme": "${entries.get(page.slug).theme}", "approximate": "…" }`,
          "The report's Approximate list repeats it.",
        ], `${SKILL}/references/match-loop.md`);
      }
      settled.push(`${page.slug} (${width} ${report.score})`);
    }
  }
  done.push(`${page.slug}: ${settled.some((s) => s.startsWith(`${page.slug} (`)) ? "settled below its target, with the reason" : "matches"} at ${imageBrief ? "desktop" : Object.keys(WIDTHS).join(" and ")}`);
}

for (const lang of ["ar", "fr", "en"]) {
  const path = join(DESIGN, "qa", `${lang}.json`);
  const qa = readJson(path);
  if (!qa || !fresh(path)) next(`run the page QA (${lang} is not checked since the last change)`, ["npm run theme:qa"], `${SKILL}/references/verify-and-report.md`);
  if (qa.failures.length) {
    next(`fix ${qa.failures.length} QA failure(s) in ${lang}`, [...qa.failures.slice(0, 8), "", "Then: npm run theme:qa"], `${SKILL}/references/layout-rtl-and-phone.md`);
  }
}
done.push("page QA passes in ar, fr and en");

const checksPath = join(STATE, "checks.json");
const checks = readJson(checksPath);
if (!checks || !fresh(checksPath) || checks.results.length < 4 || checks.results.some((r) => !r.ok)) {
  const failed = checks?.results?.find((r) => !r.ok);
  next(failed && fresh(checksPath) ? `fix npm ${failed.name}` : "run the four checks", [...(failed && fresh(checksPath) ? failed.tail : []), "npm run theme:verify"], `${SKILL}/references/verify-and-report.md`);
}
done.push("check, test, build and build:vercel pass");

const reportPath = join(DESIGN, "REPORT.md");
const HEADINGS = ["Matches the design", "Approximate", "Designed beyond the source", "Placeholders", "Left out", "Needs the developer", "Checks", "Not checked"];
const report = existsSync(reportPath) ? readFileSync(reportPath, "utf8") : "";
const missing = HEADINGS.filter((h) => !report.includes(h));
const approximate = report.split(/^#+ .*Approximate.*$/m)[1]?.split(/^#+ /m)[0] ?? "";
const unexplained = [...new Set(settled.map((s) => s.split(" (")[0]))].filter((slug) => !approximate.includes(slug));
if (!report || missing.length || unexplained.length || mtime(reportPath) < mtime(checksPath)) {
  next("write the report", [
    `design/REPORT.md, written after the last checks, with these headings: ${HEADINGS.join(", ")}.`,
    missing.length && report ? `Missing: ${missing.join(", ")}` : "",
    unexplained.length ? `The Approximate list must name each page that settled below its target, with its scores and why: ${unexplained.join(", ")}` : "",
  ], `${SKILL}/references/verify-and-report.md`);
}
done.push("report written");

for (const line of done) console.log(`  ✔ ${line}`);
console.log(`\nDONE. The theme ${settled.length ? `matches its design (${settled.join(", ")} settled below the target, explained in the report)` : "matches its design at both widths"}, passes QA in three languages and every check.`);
console.log("Commit the theme, stop the store (npm run store:stop) and the theme (npx astro dev stop, or Ctrl+C), and hand design/REPORT.md to the developer.");
