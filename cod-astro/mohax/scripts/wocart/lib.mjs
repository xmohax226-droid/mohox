import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));
export const DESIGN = join(ROOT, "design");
export const STATE = join(ROOT, ".wocart");
/**
 * The local store's database, photos, keys and dashboard sign-in: outside the
 * project, in the developer's home, readable by them alone, so no commit,
 * archive or shared folder of the theme can carry them. In a Wocart checkout,
 * its `npm run setup` names the store it made in .wocart/store-state.json.
 */
export const STORE_STATE =
  readJson(join(STATE, "store-state.json"))?.dir ??
  join(homedir(), ".wocart", "stores", `${basename(ROOT).toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-${createHash("sha256").update(ROOT).digest("hex").slice(0, 8)}`);

export function parseArgs(argv = process.argv.slice(2)) {
  const options = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq !== -1) options[arg.slice(2, eq)] = arg.slice(eq + 1);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) options[arg.slice(2)] = argv[(i += 1)];
    else options[arg.slice(2)] = true;
  }
  return { options, positional };
}

export function fail(message, code = 1) {
  console.error(`\n✖ ${message}\n`);
  process.exit(code);
}

export function readJson(path, fallback = null) {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** The variables of a dotenv-style file, in order; comments and blank lines are kept as they are. */
export function readDevVars(path = join(ROOT, ".dev.vars")) {
  if (!existsSync(path)) return { lines: [], values: {} };
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const values = {};
  for (const line of lines) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return { lines, values };
}

/** Sets variables in .dev.vars, keeping every other line. */
export function setDevVars(updates, path = join(ROOT, ".dev.vars")) {
  const { lines } = readDevVars(path);
  const pending = new Map(Object.entries(updates));
  const next = lines.map((line) => {
    const match = line.match(/^\s*#?\s*([A-Z0-9_]+)\s*=/);
    if (match && pending.has(match[1])) {
      const value = pending.get(match[1]);
      pending.delete(match[1]);
      return `${match[1]}=${value}`;
    }
    return line;
  });
  while (next.length && next[next.length - 1] === "") next.pop();
  for (const [key, value] of pending) next.push(`${key}=${value}`);
  writeFileSync(path, `${next.join("\n")}\n`);
}

/** Runs a Node script with this Node, no shell: safe for paths with spaces on every system. */
export function runNode(args, { cwd = ROOT, env = {}, stdio = "inherit" } = {}) {
  return spawnSync(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio, encoding: "utf8" });
}

/** The command line npm runs with: the same npm that started this script, or npm on PATH. */
export function npmCommand(args) {
  const cli = process.env.npm_execpath;
  if (cli && /\.(c?js|mjs)$/.test(cli)) return { command: process.execPath, args: [cli, ...args], shell: false };
  return { command: process.platform === "win32" ? "npm.cmd" : "npm", args, shell: process.platform === "win32" };
}

/** The newest modification time of the theme's own files: what a check must be newer than. */
export function newestThemeChange() {
  let newest = 0;
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else newest = Math.max(newest, statSync(path).mtimeMs);
    }
  };
  for (const dir of ["src", "public"]) walk(join(ROOT, dir));
  for (const file of ["astro.config.mjs", "package.json"]) {
    const path = join(ROOT, file);
    if (existsSync(path)) newest = Math.max(newest, statSync(path).mtimeMs);
  }
  return newest;
}

/** A digest of the theme's own files' contents: the same theme, after an undo or a save without a change, gives the same digest. */
export function themeFingerprint() {
  const hash = createHash("sha256");
  const files = [];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.push(path);
    }
  };
  for (const dir of ["src", "public"]) walk(join(ROOT, dir));
  for (const file of ["astro.config.mjs", "package.json"]) if (existsSync(join(ROOT, file))) files.push(join(ROOT, file));
  for (const path of files.sort()) hash.update(path.slice(ROOT.length)).update("\0").update(readFileSync(path)).update("\0");
  return hash.digest("hex").slice(0, 16);
}

export function mtime(path) {
  return existsSync(path) ? statSync(path).mtimeMs : 0;
}

export async function getJson(url, headers = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    const text = await response.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    return { ok: response.ok, status: response.status, body };
  } catch (error) {
    return { ok: false, status: 0, body: null, error: error.name === "AbortError" ? "timed out" : error.message };
  } finally {
    clearTimeout(timer);
  }
}

/** A short, file-safe name for a page's path: `/` is home, `/products/x` is products-x. */
export function slugOf(url) {
  const { pathname } = new URL(url);
  const slug = decodeURIComponent(pathname)
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return slug || "home";
}

export const WIDTHS = { desktop: 1440, phone: 390 };

const GENERIC_WORDS = new Set(["www", "com", "net", "org", "app", "dev", "shop", "store", "shopify", "myshopify", "themes", "theme", "presets", "preset", "framer", "media", "website", "site", "webflow", "wixsite", "squarespace", "vercel", "netlify", "pages", "github", "demo", "default", "html", "index"]);

/** The words that name a source site: its host's own labels, and a Shopify theme's name in its path. */
export function brandWords(...urls) {
  const words = new Set();
  for (const url of urls.filter(Boolean)) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    const parts = parsed.hostname.split(".").slice(0, -1);
    if (/(^|\.)shopify\.com$/.test(parsed.hostname)) parts.push(...parsed.pathname.split("/").filter(Boolean).slice(0, 4));
    for (const part of parts) {
      for (const word of part.toLowerCase().split(/[^a-z0-9]+/)) if (word.length >= 3 && !GENERIC_WORDS.has(word)) words.add(word);
    }
  }
  return [...words];
}
