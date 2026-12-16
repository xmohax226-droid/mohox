#!/usr/bin/env node
/** `astro build` for Vercel (DEPLOY_TARGET=vercel), the same on Windows, macOS and Linux. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, fail, runNode } from "./lib.mjs";

const astro = join(ROOT, "node_modules", "astro", "bin", "astro.mjs");
if (!existsSync(astro)) fail("Astro is not installed. Run: npm install");
const result = runNode([astro, "build", ...process.argv.slice(2)], { env: { DEPLOY_TARGET: "vercel" } });
process.exit(result.status ?? 1);
