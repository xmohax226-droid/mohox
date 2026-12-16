#!/usr/bin/env node
/**
 * A local Wocart store for this theme, on the open-source Wocart API.
 *
 *   npm run store:setup    find or download Wocart, create the store, start its API and dashboard, write .dev.vars
 *   npm run store:start    start them again (they run in the background)
 *   npm run store:stop     stop them
 *   npm run store:status   are they answering, with how many products and languages
 *
 * The store's database, photos, keys and dashboard sign-in live outside the
 * project, in ~/.wocart/stores/<project>-<id>/, readable by the developer
 * alone. In a Wocart checkout (a project made by npm create wocart-theme, or
 * a theme in cod-astro/ of the Wocart repository), each command is the
 * checkout's own: npm run setup, store:start, store:stop and store:status at
 * its root. A theme on its own takes Wocart from --platform <dir> or
 * WOCART_PLATFORM, or else from a copy of https://github.com/bighadj22/Wocart
 * (or WOCART_REPOSITORY, a fork's git address) in ~/.wocart/platform.
 */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { ROOT, STORE_STATE, fail, getJson, npmCommand, parseArgs, readDevVars, readJson, setDevVars, writeJson } from "./lib.mjs";

const REPOSITORY = process.env.WOCART_REPOSITORY || "https://github.com/bighadj22/Wocart.git";
const THEME_STORE = join("cod-server", "scripts", "theme-store.mjs");
const CACHE = join(homedir(), ".wocart", "platform");
const PROCESSES = {
  api: { command: "start", pid: join(STORE_STATE, "api.pid"), log: join(STORE_STATE, "api.log") },
  dashboard: { command: "dashboard", pid: join(STORE_STATE, "dashboard.pid"), log: join(STORE_STATE, "dashboard.log") },
};
const LANGUAGES = ["ar", "fr", "en"];

const { options, positional } = parseArgs();
const command = positional[0] ?? "status";

function checkNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 12)) fail(`Node.js 22.12 or newer is needed; this is ${process.versions.node}. Install it from https://nodejs.org and run the command again.`);
}

function isWocart(dir) {
  return existsSync(join(dir, "cod-server", "package.json")) && existsSync(join(dir, "cod-shared"));
}

/** Where the Wocart API's source is: given, around this theme, or the local copy. */
function locatePlatform() {
  const given = options.platform ?? process.env.WOCART_PLATFORM;
  if (given) {
    const dir = resolve(String(given));
    if (!isWocart(dir)) fail(`${dir} is not a Wocart checkout (no cod-server/ or cod-shared/).`);
    return { dir, kind: "given" };
  }
  for (let dir = dirname(ROOT); dir !== dirname(dir); dir = dirname(dir)) {
    if (isWocart(dir)) return { dir, kind: "around" };
  }
  return { dir: CACHE, kind: "copy" };
}

function git(args, cwd) {
  return spawnSync("git", args, { cwd, stdio: "inherit" });
}

function preparePlatform(platform) {
  if (platform.kind === "copy") {
    if (!existsSync(join(CACHE, ".git"))) {
      if (spawnSync("git", ["--version"], { stdio: "ignore" }).status !== 0) fail("git is needed to download Wocart. Install it from https://git-scm.com and run the command again.");
      mkdirSync(dirname(CACHE), { recursive: true });
      console.log(`Downloading Wocart into ${CACHE}…`);
      if (git(["clone", "--depth", "1", REPOSITORY, CACHE]).status !== 0) fail(`git clone ${REPOSITORY} failed. Check the connection and run the command again.`);
    } else if (!options.offline) {
      console.log(`Updating Wocart in ${CACHE}…`);
      if (git(["pull", "--ff-only", "--quiet"], CACHE).status !== 0) console.log("  (could not update it; using the copy as it is)");
    }
  }
  if (!existsSync(join(platform.dir, THEME_STORE))) {
    fail(`${platform.dir} is a Wocart checkout without ${THEME_STORE.replaceAll("\\", "/")}: it is older than this theme. Update it to the latest main (git pull), or pass --platform <a newer checkout>.`);
  }
  const installed = ["wrangler/bin/wrangler.js", "tsx", "astro/bin/astro.mjs"].every((path) => existsSync(join(platform.dir, "node_modules", ...path.split("/"))));
  const lock = join(platform.dir, "package-lock.json");
  const stamp = join(platform.dir, "node_modules", ".wocart-theme-install");
  const current = existsSync(lock) ? String(readFileSync(lock).length) : "";
  const stale = platform.kind === "copy" && existsSync(stamp) && readFileSync(stamp, "utf8") !== current;
  if (installed && !stale) return;
  if (platform.kind !== "copy") {
    fail(`The Wocart checkout at ${platform.dir} has no dependencies installed. Run there:\n  npm ci\nthen run this command again.`);
  }
  console.log("Installing the Wocart API's and dashboard's dependencies (the first time takes a few minutes)…");
  const npm = npmCommand(["ci", "--workspace", "cod-shared", "--workspace", "cod-server", "--workspace", "cod-client-astro", "--include-workspace-root", "--no-audit", "--no-fund"]);
  const result = spawnSync(npm.command, npm.args, { cwd: platform.dir, stdio: "inherit", shell: npm.shell });
  if (result.status !== 0) fail("Installing the Wocart API failed. Read the output above.");
  writeFileSync(stamp, current);
}

function running(name) {
  const file = PROCESSES[name].pid;
  if (!existsSync(file)) return null;
  const pid = Number(readFileSync(file, "utf8"));
  if (!pid) return null;
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    return null;
  }
}

function store() {
  const data = readJson(join(STORE_STATE, "store.json"));
  if (!data) fail("This theme has no local store yet. Run: npm run store:setup");
  return data;
}

async function apiAnswers(data) {
  const res = await getJson(`${data.apiUrl}/store/config`, { "X-Store-API-Key": data.storeApiKey }, 4000);
  return res.ok && res.body?.success ? res.body.data : null;
}

async function dashboardAnswers(data) {
  if (!data.dashboardUrl) return false;
  const res = await getJson(`${data.dashboardUrl}/`, {}, 8000);
  return res.status === 200;
}

async function launch(name, data, ready) {
  const { command, pid, log } = PROCESSES[name];
  if (running(name) && (await ready(data))) return;
  const script = join(data.platform, THEME_STORE);
  if (!existsSync(script)) fail(`${script} is missing. Run npm run store:setup again.`);
  const out = openSync(log, "a");
  const child = spawn(process.execPath, [script, command, "--state", STORE_STATE], {
    cwd: join(data.platform, "cod-server"),
    detached: true,
    stdio: ["ignore", out, out],
    windowsHide: true,
  });
  child.unref();
  closeSync(out);
  writeFileSync(pid, String(child.pid));
  process.stdout.write(`Starting the ${name === "api" ? "store's API" : "dashboard"} `);
  const until = Date.now() + 240000;
  while (Date.now() < until) {
    if (await ready(data)) {
      console.log("✔");
      return;
    }
    if (!running(name)) break;
    process.stdout.write(".");
    await new Promise((done) => setTimeout(done, 1500));
  }
  console.log("");
  const tail = existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-25).join("\n") : "";
  fail(`The ${name === "api" ? "store's API" : "dashboard"} did not answer. The end of its log (${log}):\n${tail}`);
}

async function start() {
  const data = store();
  if (!data.dashboardUrl) fail("This store was set up by an older version. Run: npm run store:setup");
  await launch("api", data, apiAnswers);
  await launch("dashboard", data, dashboardAnswers);
  return data;
}

function kill(pid) {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      process.kill(pid, "SIGTERM");
    }
  }
}

function stop() {
  let stopped = 0;
  for (const name of Object.keys(PROCESSES)) {
    const pid = running(name);
    if (pid) {
      kill(pid);
      stopped += 1;
    }
    writeFileSync(PROCESSES[name].pid, "");
  }
  console.log(stopped ? "The store's API and dashboard are stopped." : "The store is not running.");
}

async function merchant(data, method, path, body) {
  const response = await fetch(`${data.apiUrl}${path}`, {
    method,
    headers: { "X-API-Key": data.admin.apiKey, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) fail(`${method} ${path} answered ${response.status}: ${JSON.stringify(json)?.slice(0, 300)}`);
  return json;
}

async function setup() {
  checkNode();
  const platform = locatePlatform();
  console.log(`Wocart: ${platform.dir}${platform.kind === "around" ? " (the checkout this theme is in)" : ""}`);
  preparePlatform(platform);
  mkdirSync(STORE_STATE, { recursive: true, mode: 0o700 });
  if (running("api") || running("dashboard")) stop();
  const args = [join(platform.dir, THEME_STORE), "setup", "--state", STORE_STATE];
  if (options.port) args.push("--port", String(options.port));
  const result = spawnSync(process.execPath, args, { cwd: join(platform.dir, "cod-server"), stdio: "inherit" });
  if (result.status !== 0) fail("Setting up the store failed. Read the output above.");
  const data = await start();
  await merchant(data, "PATCH", "/api/stores/me", { languages: LANGUAGES.map((locale) => ({ locale, published: true })) });

  const devVars = join(ROOT, ".dev.vars");
  const { values } = readDevVars(devVars);
  if (existsSync(devVars) && values.COD_SERVER_URL && values.COD_SERVER_URL !== data.apiUrl && !existsSync(`${devVars}.before-local-store`)) {
    writeFileSync(`${devVars}.before-local-store`, readFileSync(devVars));
    console.log(`Your previous .dev.vars is kept in .dev.vars.before-local-store.`);
  }
  if (!existsSync(devVars) && existsSync(join(ROOT, ".dev.vars.example"))) writeFileSync(devVars, readFileSync(join(ROOT, ".dev.vars.example")));
  setDevVars({ COD_SERVER_URL: data.apiUrl, STORE_API_KEY: data.storeApiKey }, devVars);
  writeJson(join(STORE_STATE, "languages.json"), LANGUAGES);

  console.log(`
✔ The local store is ready and running.
  API            ${data.apiUrl}
  Dashboard      ${data.dashboardUrl}  (sign in as ${data.admin.email}; the password is in its files' store.json)
  Its files      ${STORE_STATE}  (outside the project, private to you: the database, photos, keys and sign-in)
  Languages      ${LANGUAGES.join(", ")} (published)
  .dev.vars      COD_SERVER_URL and STORE_API_KEY are set

Next:
  npm run store:catalog -- design/catalog.json   add products, photos, collections and reviews
  npm run dev                                    the theme, on this store
  npm run store:stop                             when you are done (npm run store:start brings them back)`);
}

async function status() {
  const data = store();
  const config = await apiAnswers(data);
  if (!config) {
    console.log(`✖ The store's API at ${data.apiUrl} is not answering. Run: npm run store:start`);
    process.exit(1);
  }
  if (!(await dashboardAnswers(data))) {
    console.log(`✖ The dashboard at ${data.dashboardUrl ?? "(not set up)"} is not answering. Run: npm run store:start`);
    process.exit(1);
  }
  const products = await getJson(`${data.apiUrl}/store/products?limit=1`, { "X-Store-API-Key": data.storeApiKey });
  const total = products.body?.total ?? products.body?.count ?? 0;
  console.log(`✔ ${data.apiUrl} answers: ${config.name}, languages ${config.locales.map((l) => l.code).join(", ")}, ${total} product(s) in the store, media ${config.media?.kind}.`);
  console.log(`✔ The dashboard answers at ${data.dashboardUrl}.`);
}

const around = locatePlatform();
const local = join(around.dir, "scripts", "local.mjs");
if (around.kind === "around" && existsSync(local) && ["setup", "start", "stop", "status"].includes(command)) {
  console.log(`This theme is in a Wocart checkout: ${command === "setup" ? "npm run setup" : `npm run store:${command}`} at ${around.dir}`);
  process.exit(spawnSync(process.execPath, [local, command], { cwd: around.dir, stdio: "inherit" }).status ?? 1);
}

if (command === "setup") await setup();
else if (command === "start") await start();
else if (command === "stop") stop();
else if (command === "status") await status();
else fail("Use: npm run store:setup | store:start | store:stop | store:status");
