/**
 * Motion values live in tokens.css, so a timing changes in one place. These
 * read the token the page has: a time in milliseconds, or the token's text as
 * it is written.
 */
export function motionValue(name: `--motion-${string}`): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) throw new Error(`${name} is not defined in tokens.css`);
  return raw;
}

export function motionMs(name: `--motion-${string}`): number {
  const match = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(motionValue(name));
  if (!match) throw new Error(`${name} is not a time in tokens.css`);
  return match[2] === "s" ? Number(match[1]) * 1000 : Number(match[1]);
}
