#!/usr/bin/env node
/**
 * Puts photos into the sections of the local store's pages, as a merchant
 * would pick them: the hero's slides, an image banner, a collection card.
 *
 *   npm run store:photos              from design/section-photos.json
 *
 * The file names, per page (surface), the section by its id in
 * src/theme/documents/<surface>.json, the list item by its id when the photo
 * belongs to one (a hero slide), the field ("image" unless named), and the
 * photo: a file or a web address.
 *
 * {
 *   "home": [
 *     { "section": "hero", "item": "slide-welcome", "photo": "https://…/hero.jpg" },
 *     { "section": "story", "photo": "design/photos/story.jpg" }
 *   ]
 * }
 *
 * Each page's document is built from the theme's current default document
 * with these photos added, and saved in the local store for this theme only.
 * Run it again after changing a default document: npm run theme:next says when.
 * The photos are test data: they stay in the local store, never in the theme.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DESIGN, ROOT, STORE_STATE, fail, readJson, runNode, writeJson } from "./lib.mjs";
import { localStore, merchantApi, photoProblem, uploadPhoto } from "./store-api.mjs";

export const PHOTOS_FILE = join(DESIGN, "section-photos.json");
export const SEEDED_FILE = join(STORE_STATE, "documents.json");

export function themeKey() {
  const source = readFileSync(join(ROOT, "src", "theme", "key.ts"), "utf8");
  const match = source.match(/THEME_KEY\s*=\s*["']([^"']+)["']/);
  if (!match) fail("src/theme/key.ts has no THEME_KEY.");
  return match[1];
}

/** What a page's seeded document depends on: the theme's default document and the photos named for it. */
export function fingerprint(surface, entries) {
  const path = join(ROOT, "src", "theme", "documents", `${surface}.json`);
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  return createHash("sha256").update(text).update(JSON.stringify(entries)).digest("hex").slice(0, 16);
}

function findById(value, id) {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findById(item, id);
      if (found) return found;
    }
  } else if (value && typeof value === "object") {
    if (value.id === id && "props" in value) return value;
    for (const child of Object.values(value)) {
      const found = findById(child, id);
      if (found) return found;
    }
  }
  return null;
}

async function main() {
  process.on("uncaughtException", (error) => fail(error.message));
  if (!existsSync(PHOTOS_FILE)) fail("design/section-photos.json is missing. Its format is at the top of scripts/wocart/photos.mjs.");
  const plan = JSON.parse(readFileSync(PHOTOS_FILE, "utf8"));
  const store = localStore();
  const api = merchantApi(store);
  const key = themeKey();
  const uploadsPath = join(STORE_STATE, "uploads.json");
  const uploads = readJson(uploadsPath, {});
  const seeded = readJson(SEEDED_FILE, {});
  const problems = [];

  for (const [surface, entries] of Object.entries(plan)) {
    const defaultPath = join(ROOT, "src", "theme", "documents", `${surface}.json`);
    if (!existsSync(defaultPath)) {
      problems.push(`"${surface}": the theme has no src/theme/documents/${surface}.json`);
      continue;
    }
    const doc = JSON.parse(readFileSync(defaultPath, "utf8"));
    for (const [i, entry] of (Array.isArray(entries) ? entries : []).entries()) {
      const where = `${surface}[${i}]`;
      const section = doc.sections.find((s) => s.id === entry.section);
      if (!section) {
        problems.push(`${where}: no section with id "${entry.section}" in src/theme/documents/${surface}.json (ids: ${doc.sections.map((s) => s.id).join(", ")})`);
        continue;
      }
      const target = entry.item ? findById(section.props, entry.item) : section;
      if (!target) {
        problems.push(`${where}: section "${entry.section}" has no list item with id "${entry.item}"`);
        continue;
      }
      const problem = typeof entry.photo === "string" ? photoProblem(entry.photo) : "needs a \"photo\"";
      if (problem) {
        problems.push(`${where}: ${problem}`);
        continue;
      }
      if (!uploads[entry.photo]) {
        uploads[entry.photo] = await uploadPhoto(api, entry.photo);
        writeJson(uploadsPath, uploads);
      }
      target.props = target.props ?? {};
      target.props[entry.field ?? "image"] = uploads[entry.photo];
    }
    if (problems.length) continue;
    const file = join(STORE_STATE, "documents", `${surface}.json`);
    writeJson(file, doc);
    const result = runNode([join(store.platform, "cod-server", "scripts", "theme-store.mjs"), "document", "--state", STORE_STATE, "--theme", key, "--surface", surface, "--file", file], { cwd: join(store.platform, "cod-server") });
    if (result.status !== 0) fail(`Saving the ${surface} document failed.`);
    seeded[surface] = fingerprint(surface, entries);
    writeJson(SEEDED_FILE, seeded);
    console.log(`  ✔ ${surface}: ${(entries ?? []).length} photo(s)`);
  }
  if (problems.length) fail(`design/section-photos.json has ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
  console.log("\n✔ The local store's pages have their photos. Reload the theme to see them.");
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) await main();
