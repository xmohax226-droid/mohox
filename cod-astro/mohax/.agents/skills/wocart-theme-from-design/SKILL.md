---
name: wocart-theme-from-design
description: Recreate a website, a Shopify or Framer store, a screenshot or any design as a Wocart theme, and prove it matches. Use for a new theme from a URL or an image, for one section or one look, and for a restyle. Drives the whole loop with npm run theme:next, from capturing the design and filling a local store with its products and photos to measuring the match and the final checks. Look SDK names up with wocart-docs.
---

# Recreate a design as a Wocart theme

You rebuild a design with this theme's own tokens, sections and code, on a
local Wocart store that holds the source's products and photos as test data,
until a measurement says it matches. The design is measured, never copied:
no code, font file, photo or word of the source ships in the theme.

## The loop

```sh
npm run theme:next
```

It checks every gate in order and prints **one next step** with its command
and the reference to read. Do that step, then run it again. **The work is
finished only when it prints DONE.** Never stop earlier, and never report a
step as done that `theme:next` still lists.

| Gate | Read when you reach it |
| --- | --- |
| The brief: the site and who owns its content | `references/inputs-and-rights.md` |
| Capture the design, map each page | `references/measure-the-design.md` |
| A local store with the source's products and section photos | `references/store.md` |
| Designed sections: the hero, the bands, the header and footer, the order form and gallery | `references/design-sections.md` |
| Tokens, sections, words, fonts and motion | `references/tokens-sections-content.md` |
| Right to left and the phone | `references/layout-rtl-and-phone.md` |
| Each page matches at 1440 px and 390 px | `references/match-loop.md` |
| QA in ar, fr and en, the four checks, the report | `references/verify-and-report.md` |

Read `AGENTS.md` in the project first: its rules are what `npm test` enforces.
For any SDK name, field, platform behaviour or failing check, use
`wocart-docs`. Never guess an export.

## Rules at every step

1. **Measure, never copy.** Read values from the capture (`design/pages/*/notes.md`) and write them as this theme's tokens. The source's CSS, scripts, fonts, logos, photos and words never enter `src/` or `public/`.
2. **Test data makes the comparison fair.** The source's products and photos go into the local store (`npm run store:catalog`, `npm run store:photos`), never into the theme.
3. **The platform is the SDK's.** Import `@wocart/*` through published entry points. Prices, stock, delivery and orders come from the store. A feature the platform lacks is never faked: its band gets a Wocart section in the source's look (`tokens-sections-content.md`), and the report lists it.
4. **Every design value is a token** in `src/styles/tokens.css`; colours are named once in `src/theme/palette.ts`. Layout is logical (`margin-inline-start`), so Arabic mirrors.
5. **Designed, and editable.** The hero and every band that is not a list of products or collections is a section built for this design, with fields: its words in the page's document (`src/theme/documents/<page>.json`) in ar, fr and en, its photos `image` fields, its choices `select` fields. No word or colour is written in markup.
6. **Nothing a merchant saved breaks.** Keep `THEME_KEY`, section types, field keys and instance ids. Only add.
7. **A failing check is fixed at its cause.** Never weaken, skip or delete a test, a guard or a target.
8. **Done is shown.** Quote the commands' output in the report and list what was not checked.

## When you are stuck

You decide what to try next; nobody will answer during the run. Work like
this, every time something does not move:

0. **The header and the footer first.** They are on every page, so their score counts on every page, and a page never settles while either scores under 60. Rebuild them after the source's (`src/components/shell/`): its rows, the search field, the buttons and icons it shows, its columns. A second row of categories is the merchant's menu.
1. **Look.** Open the two screenshots (`reference.png`, `page.png`) at the section that scores lowest, and the source's `notes.md` for it. Say in one sentence what differs: a column count, a height, a photo's shape, a band's colour, text alignment.
2. **Find the cause.** Is it test data (a missing photo, too few products, a collection without products), a token (spacing, a size, a colour), or structure (the section's markup, its layout option, a missing section)?
3. **Change one thing**, the cause you named, then run `npm run check`, `npm test` and the comparison again.
4. **Escalate the change when a small one does not work:** a token, then a `layout` option on the section, then the section's markup, then a new section built for this design (`tokens-sections-content.md`).
5. **Move on and come back.** After three rounds with no gain on one section, take the next lowest one; a later change often fixes the first.
6. **A band the theme has nothing for** ("has no matching section"): build a Wocart section in its place, with the band's height, colours and arrangement (`tokens-sections-content.md`, "When the source has what Wocart lacks"). This is usually the largest gain on a page.
7. **A page that stops rising** settles only through rounds of real changes (`match-loop.md`); then `theme:next` asks for the reason and moves on.

A command that fails: read its last lines, fix the cause it names, run it
again. A rule you cannot keep: that is the one reason to stop and ask.

## Be a designer, not a tracer

The source is a direction. Keep its character: the rhythm of spacing, the
weight of type, how photos meet text, how things move. Where it is silent
(a phone layout, right to left, an empty state, hover), design the answer it
implies. A page made only of product and collection rows is a catalogue, not
a design: the hero, the header, the footer and the bands between the rows
are where the theme becomes the source's.

## Commands

| Command | What it does |
| --- | --- |
| `npm run theme:next` | The next step. Run it after every step |
| `npm run design:capture -- <url>` | Screenshots and measured values of the source's pages (about 30 seconds a page; it prints each page as it finishes, so run it in the background and read its output) |
| `npm run store:setup` | A local Wocart store for this theme: its API and dashboard, running, with `.dev.vars` set |
| `npm run store:catalog -- design/catalog.json` | Products, photos, collections and reviews into that store |
| `npm run store:photos` | The source's section photos (hero, banners) into the store's pages |
| `npm run store:start` / `store:stop` / `store:status` | The local store's API and dashboard |
| `npm run dev` | The theme, on the local store. Started by an AI agent, it returns at once and keeps running in the background; `npx astro dev stop` stops it |
| `npm run design:compare -- <slug>` | The match score of one page at both widths; `-- --all` scores every mapped page |
| `npm run theme:qa` | Overflow, broken images, printed keys, console errors and contrast, in ar, fr and en (about 5 minutes: run it in the background) |
| `npm run theme:verify` | `check`, `test`, `build` and `build:vercel`, recorded |

Every command runs the same on Windows, macOS and Linux.
