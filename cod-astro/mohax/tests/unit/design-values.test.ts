/**
 * Design values live in tokens.css. A stylesheet names a token wherever a
 * size, line height, letter-spacing, motion, opacity, border, shadow, radius,
 * surface, shape or filter appears; a script reads its timings from a token.
 * Layout geometry (gap, padding, margin, sizes, insets, grids) stays in the
 * stylesheets by design and is not checked here.
 */
import { describe, expect, it } from "vitest";
import { code, files } from "./source";

const TOKENS = files.find((file) => file.path === "styles/tokens.css")!.text;

/** Properties whose values are design values, not layout geometry. */
const DESIGN_PROPERTIES = new Set([
  "font-size", "line-height", "letter-spacing",
  "transition", "transition-duration", "transition-delay", "transition-timing-function",
  "animation", "animation-duration", "animation-delay", "animation-timing-function", "transform",
  "opacity", "aspect-ratio", "box-shadow", "border-radius", "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius", "border", "border-width", "border-top", "border-bottom",
  "border-left", "border-right", "border-top-width", "border-bottom-width", "border-block-start", "border-block-end",
  "border-inline-start", "border-inline-end", "outline", "outline-offset",
  "background", "background-color", "background-image", "filter", "backdrop-filter",
]);

/** Values with no design meaning: resets, hidden and shown states, structure. */
const STRUCTURAL = /^(0|0s|0px|0%|1|none|normal|auto|inherit|initial|unset|revert|transparent|currentColor|(scale|translate|translateX|translateY|rotate)\((0|1|0px|0%|0deg)\))$/;

/** The literal parts of a value: what remains once every `var(…)` is removed. */
function literalPart(value: string): string {
  let out = value;
  for (let i = 0; i < 6 && /var\(/.test(out); i++) out = out.replace(/var\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "");
  return out.replace(/!important/g, "").trim();
}

describe("design values", () => {
  it("names every design value in a stylesheet as a token", () => {
    const sheets = files.filter((file) => file.path.startsWith("styles/") && file.path.endsWith(".css") && file.path !== "styles/tokens.css");
    expect(sheets.length).toBeGreaterThan(3);
    const offenders: string[] = [];
    for (const sheet of sheets) {
      sheet.text.split("\n").forEach((line, index) => {
        const match = /^\s*([a-z-]+)\s*:\s*(.+?);?\s*$/.exec(line);
        if (!match || !DESIGN_PROPERTIES.has(match[1]!)) return;
        const value = match[2]!.replace(/;$/, "").trim();
        if (STRUCTURAL.test(value.replace(/\s*!important$/, ""))) return;
        if (/\d/.test(literalPart(value))) offenders.push(`${sheet.path}:${index + 1} ${match[1]}: ${value}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("reads every timing a script runs from a token, except the behaviour timers named here", () => {
    const allowed = ["setInterval(tick, 1000)", "refreshValidation(), 250)"];
    const offenders: string[] = [];
    for (const file of code) {
      file.text.split("\n").forEach((line, index) => {
        if (!/set(Timeout|Interval)\(/.test(line) || !/\d{2,}/.test(line.replace(/\$\{[^}]*\}/g, ""))) return;
        if (allowed.some((text) => line.includes(text))) return;
        offenders.push(`${file.path}:${index + 1} ${line.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("keeps inline styles to data: a style attribute holds no literal value of its own", () => {
    const offenders: string[] = [];
    for (const file of code.filter((item) => item.path.endsWith(".astro"))) {
      for (const match of file.text.matchAll(/style=\{`([^`]*)`\}/g)) {
        const literal = match[1]!.replace(/\$\{[^}]*\}/g, "");
        if (/\d/.test(literal)) offenders.push(`${file.path}: style=${match[0].slice(0, 70)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("gives every motion value a script reads a token with a value", () => {
    const names = new Set<string>();
    for (const file of code) for (const match of file.text.matchAll(/motion(?:Ms|Value)\("(--motion-[\w-]+)"\)/g)) names.add(match[1]!);
    expect(names.size).toBeGreaterThan(3);
    const missing = [...names].filter((name) => !new RegExp(`${name}:\\s*[^;]+;`).test(TOKENS));
    expect(missing).toEqual([]);
  });

  it("keeps colour-dependent tokens on the colour scheme, never at the page root", () => {
    const scheme = /:root,\s*\.wc-scheme\s*\{([\s\S]*?)\n\}/.exec(TOKENS)![1]!;
    const schemeVars = [...scheme.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]!);
    const roots = [...TOKENS.matchAll(/^:root\s*\{\n([\s\S]*?)^\}/gm)].map((match) => match[1]!);
    const offenders = roots.flatMap((block) =>
      [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
        .filter(([, , value]) => schemeVars.some((name) => new RegExp(`var\\(\\s*${name}\\s*[,)]`).test(value!)))
        .map(([, name]) => name!),
    );
    expect(offenders).toEqual([]);
  });
});
