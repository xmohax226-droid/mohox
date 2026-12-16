/**
 * The theme's shipped source under `src/` (tests and build output left out),
 * read once: the one walker every guard and the copy checks agree on.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

export const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");

export interface SourceFile {
  /** The path under `src/`, with forward slashes. */
  path: string;
  text: string;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["node_modules", "dist", "__tests__"].includes(entry.name)) walk(full, out);
    } else if (/\.(ts|astro|css|json)$/.test(entry.name) && !entry.name.includes(".test.")) {
      out.push(full);
    }
  }
  return out;
}

export const files: SourceFile[] = walk(SRC).map((full) => ({ path: relative(SRC, full).split(sep).join("/"), text: readFileSync(full, "utf8") }));
export const code = files.filter((file) => /\.(ts|astro)$/.test(file.path));

/** What a shopper's browser downloads: the scripts, and the `<script>` blocks Astro bundles. */
const browserSources = (): SourceFile[] => {
  const out: SourceFile[] = [];
  for (const file of code) {
    if (file.path.startsWith("scripts/")) out.push(file);
    if (file.path.endsWith(".astro")) {
      for (const [, attributes, body] of file.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
        if (!/\bis:inline\b|type="application\/json"/.test(attributes ?? "")) out.push({ path: `${file.path} <script>`, text: body ?? "" });
      }
    }
  }
  return out;
};

/** Runtime imports only: `import type` and `type` names left out. */
export function runtimeImports(text: string): { from: string; names: string[] }[] {
  return [...text.matchAll(/import\s+(type\s+)?(?:\{([^}]*)\}|\*\s+as\s+\w+|\w+)?\s*(?:,\s*\{([^}]*)\})?\s*(?:from\s*)?["']([^"']+)["']/g)]
    .filter((match) => !match[1])
    .map((match) => ({
      from: match[4] ?? "",
      names: `${match[2] ?? ""},${match[3] ?? ""}`.split(",").map((name) => name.trim()).filter((name) => name && !name.startsWith("type ")),
    }));
}

/** Every module a browser source pulls in, followed through the theme's own `@/` imports. */
export function browserModuleGraph(): Map<string, SourceFile> {
  const byPath = new Map(code.map((file) => [file.path, file]));
  const resolveLocal = (from: string) => {
    const base = from.replace(/^@\//, "");
    return [base, `${base}.ts`, `${base}/index.ts`].find((candidate) => byPath.has(candidate));
  };
  const seen = new Map<string, SourceFile>();
  const queue = browserSources();
  while (queue.length > 0) {
    const file = queue.shift()!;
    if (seen.has(file.path)) continue;
    seen.set(file.path, file);
    for (const { from } of runtimeImports(file.text)) {
      const local = from.startsWith("@/") ? resolveLocal(from) : undefined;
      if (local) queue.push(byPath.get(local)!);
    }
  }
  return seen;
}
