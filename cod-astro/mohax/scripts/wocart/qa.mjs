#!/usr/bin/env node
/**
 * Page QA of the running theme in every language: overflow, broken images,
 * translation keys printed as text, console errors and contrast, at 1440 px
 * and 390 px.
 *
 *   npm run theme:qa                    ar, fr and en
 *   npm run theme:qa -- --lang fr       one language
 *   npm run theme:qa -- --frames        also save a frame per scroll step
 *
 * Writes design/qa/<lang>.json. Exit 1 when any language has a failure.
 */
import { join } from "node:path";
import { DESIGN, parseArgs, runNode } from "./lib.mjs";

const { options } = parseArgs();
const base = String(options.base ?? options["theme-url"] ?? process.env.THEME_URL ?? "http://localhost:4321").replace(/\/$/, "");
const languages = options.lang && options.lang !== true ? String(options.lang).split(",") : ["ar", "fr", "en"];
const out = join(DESIGN, "qa");
let failed = false;
for (const lang of languages) {
  console.log(`\n=== ${lang} ===`);
  const args = [join("scripts", "wocart", "qa-pages.cjs"), "--base", base, "--lang", lang, "--out", out];
  if (options.frames) args.push("--frames", "1");
  const result = runNode(args);
  if (result.status !== 0) failed = true;
}
console.log(failed ? "\n✖ QA found failures: fix each one at its cause, then run npm run theme:qa again." : "\n✔ QA passed in every language.");
process.exit(failed ? 1 : 0);
