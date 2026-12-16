#!/usr/bin/env node
/**
 * Runs the four checks a theme must pass, in order, and records the result in
 * .wocart/checks.json for npm run theme:next:
 *
 *   npm run check, npm test, npm run build, npm run build:vercel
 *
 *   npm run theme:verify
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, STATE, npmCommand, writeJson } from "./lib.mjs";

const CHECKS = [
  ["check", ["run", "check"]],
  ["test", ["test"]],
  ["build", ["run", "build"]],
  ["build:vercel", ["run", "build:vercel"]],
];

const results = [];
for (const [name, args] of CHECKS) {
  console.log(`\n=== npm ${args.join(" ")} ===`);
  const npm = npmCommand(args);
  const run = spawnSync(npm.command, npm.args, { cwd: ROOT, shell: npm.shell, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  process.stdout.write(output.split("\n").slice(-15).join("\n"));
  results.push({ name, ok: run.status === 0, tail: output.split("\n").filter(Boolean).slice(-8) });
  if (run.status !== 0) break;
}
writeJson(join(STATE, "checks.json"), { at: new Date().toISOString(), results });
const failed = results.find((r) => !r.ok);
console.log(failed ? `\n✖ npm ${failed.name === "test" ? "test" : `run ${failed.name}`} failed. Fix it at its cause; never weaken a test.` : "\n✔ check, test, build and build:vercel pass.");
process.exit(failed ? 1 : 0);
