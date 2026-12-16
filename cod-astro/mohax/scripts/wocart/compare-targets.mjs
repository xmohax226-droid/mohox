/**
 * The score a page must reach to match its design, per width. Set from real
 * home pages: two themes recreated from their sites scored 84.7 and 90 on
 * desktop, 84.7 and 85.6 on a phone; unrelated pairs scored at most 63.7 and
 * 68.7.
 */
export const TARGETS = { desktop: 80, phone: 78 };

/**
 * When a page below its target is settled: its score has stopped rising
 * through real rounds of work, and nothing large is missing from it.
 *
 * A round is a comparison of a version of the theme not compared before (its
 * last run counts): running again, undoing a change or saving a file
 * unchanged adds none. The
 * page is on a plateau when its last `PLATEAU.rounds` rounds have not beaten
 * the best score before them by `PLATEAU.gain`. A page within
 * `PLATEAU.closeTo` points of its target settles on one plateau; a page
 * further away needs a plateau twice as long. Either way, the source's
 * sections the theme has nothing for may weigh at most `PLATEAU.missing` of
 * the source page, and the header and the footer, on every page, score
 * `PLATEAU.frame` or more.
 */
export const PLATEAU = { rounds: 3, gain: 1, closeTo: 10, missing: 0.1, frame: 60 };

/** The rounds of a comparison history: one entry per version of the theme, in the order first compared, with its last run's score. */
export function roundsOf(history = []) {
  const rounds = new Map();
  for (const run of history) rounds.set(run.theme, { ...run, first: rounds.get(run.theme)?.first ?? rounds.size });
  return [...rounds.values()].sort((a, b) => a.first - b.first);
}

/**
 * Whether a page at one width may stop below its target, and why not.
 * `report` is the comparison's report.json, `history` its history.json.
 */
export function plateauOf(report, history) {
  const rounds = roundsOf(history);
  const needed = report.target - report.score <= PLATEAU.closeTo ? PLATEAU.rounds : PLATEAU.rounds * 2;
  const missingShare = (report.missing ?? []).reduce((sum, s) => sum + s.height, 0) / (report.heights?.source || 1);
  if (missingShare > PLATEAU.missing) {
    return { settled: false, why: `${Math.round(missingShare * 100)}% of the source page has no matching section in the theme: build a section for each (the "has no matching section" lines in compare.md)` };
  }
  const frame = (report.sections ?? []).filter((s) => /^(header|footer)$/i.test(s.source) && s.score < PLATEAU.frame);
  if (frame.length) {
    return { settled: false, why: `the ${frame.map((s) => `${s.source.toLowerCase()} scores ${s.score}`).join(" and the ")}; on every page, they settle nothing below ${PLATEAU.frame}: rebuild them after the source's (src/components/shell/)` };
  }
  if (rounds.length <= needed) {
    return { settled: false, why: `${rounds.length} round(s) so far; a page this far from its target settles only after ${needed} rounds without a gain of ${PLATEAU.gain} point over its best, so ${needed + 1 - rounds.length} more at least. A round is a version of the theme (src/, public/) not compared before: changes to the store's data, running again and undoing a change add none` };
  }
  const before = Math.max(...rounds.slice(0, -needed).map((r) => r.score));
  const recent = Math.max(...rounds.slice(-needed).map((r) => r.score));
  if (recent >= before + PLATEAU.gain) {
    return { settled: false, why: `still rising: ${before} → ${recent} in the last ${needed} rounds; it settles after ${needed} rounds in a row without a gain of ${PLATEAU.gain} point over ${recent}` };
  }
  return { settled: true, rounds: rounds.length, best: Math.max(before, recent) };
}

/** The section types the starter comes with; a theme's own are the others. */
export const STARTER_SECTIONS = ["announcement-bar", "checkout-main", "collection-cards", "contact-main", "countdown", "faq", "featured-product", "footer", "header", "hero", "image-banner", "landing-images", "landing-order", "landing-product", "listing-main", "page-main", "product-benefits", "product-collapsible", "product-description", "product-details", "product-gallery", "product-grid", "product-main", "product-order", "product-price", "product-rating", "product-reviews", "product-stock", "product-text", "product-title", "related-products", "rich-text", "search-main", "steps", "testimonials", "thank-you-main", "track-order-main"];

/** Sections that fill a band with the store's data: products, collections, reviews. */
export const LISTINGS = ["product-grid", "collection-cards", "featured-product", "testimonials", "related-products"];

/** The floor of a home page made for its design: `references/design-sections.md`. */
export const HOME_DESIGN = { designed: 3, listingShare: 0.6, ownTypes: 2 };

/** What the home page's document still lacks to meet `HOME_DESIGN`: an empty list when it meets it. */
export function homeDesignGaps(document) {
  const types = (document?.sections ?? []).map((s) => s.type).filter((t) => t !== "header" && t !== "footer");
  const designed = types.filter((t) => !LISTINGS.includes(t));
  const listings = types.length - designed.length;
  const own = [...new Set(types.filter((t) => !STARTER_SECTIONS.includes(t)))];
  const gaps = [];
  if (designed.length < HOME_DESIGN.designed) gaps.push(`${designed.length} designed section(s); it needs ${HOME_DESIGN.designed} or more (anything but ${LISTINGS.join(", ")})`);
  if (types.length && listings / types.length > HOME_DESIGN.listingShare) gaps.push(`${listings} of its ${types.length} sections are listings; at most ${Math.round(HOME_DESIGN.listingShare * 100)}% may be`);
  if (own.length < HOME_DESIGN.ownTypes) gaps.push(`${own.length ? `one section type of the theme's own (${own.join(", ")})` : "no section type of the theme's own"}; it needs ${HOME_DESIGN.ownTypes} beyond the starter's, built for this design`);
  return gaps;
}
