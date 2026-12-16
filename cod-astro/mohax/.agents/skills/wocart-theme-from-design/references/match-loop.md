# The match loop

```sh
npm run design:compare -- home
```

It opens the theme page `design/map.json` names for `home`, at 1440 px and at
390 px, and scores it against the captured source, 0 to 100, section by
section:

- **Height**: how close each section's height is to the source's.
- **Colour**: the band's colours and their proportions.
- **Layout**: where photos, and text or controls (a field, a button), sit inside the section, on a grid, allowing one cell of difference.

Words and photos may differ (yours are neutral, the store's photos are test
data); the arrangement, the proportions and the colours may not. A missing
section costs what it weighs. The targets are **80 on desktop and 78 on a
phone** (`scripts/wocart/compare-targets.mjs`): recreations that matched
their source scored 85 to 90, and unrelated designs at most 64 and 69.

Each run writes `design/compare/<slug>-<width>/`: `compare.md` (the score,
the **Fix first** list and every section's three measures), `reference.png`
and `page.png`.

## One round

1. Run the comparison.
2. Open `compare.md`. Take the **Fix first** list, top to bottom.
3. Look at `reference.png` and `page.png` side by side at that section. Name the difference in words before you change code: "the source's grid has 4 columns, ours 3", "the source's band is 120 px taller".
4. Fix it in the theme: a token, a section's `layout` option, the section's markup or stylesheet.
5. Run `npm run check` and `npm test`, then compare again.

Stop only when `theme:next` moves on. When a section stops improving, follow
"When you are stuck" in `SKILL.md`: look, name the cause, change one thing,
escalate, and after three rounds without gain take the next section and come
back.

## A page that stops rising

Every comparison is added to `history.json` beside the report. A **round** is
a version of the theme (`src/`, `public/`) not compared before: running again,
undoing a change and changing only the store's data add none. A page below its target **settles**
when the rounds show a plateau (`PLATEAU` in
`scripts/wocart/compare-targets.mjs`):

- 3 rounds bring no gain of 1 point over the best before them, or 6 rounds when the page is more than 15 points below its target;
- the source's sections the theme has nothing for weigh at most a tenth of the source page: build a section for each first (`tokens-sections-content.md`, "When the source has what Wocart lacks");
- the header and the footer score 60 or more.

`theme:next` checks the pages in the order they were captured, and every
change to the theme makes every page's comparison old: after a round of
changes, `npm run design:compare -- --all` measures them all.

`theme:next` then asks for the reason, as `"approximate"` in the page's
`design/map.json` entry, and moves to the next page. The report's
"Approximate" list names the page, its scores and that reason. A page settles
only through real rounds: each one changes the theme at the cause the
comparison names.

## What each measure means

| Low measure | Usually |
| --- | --- |
| Height | Spacing (the section's `style` and the band tokens), photo proportions (aspect-ratio tokens), or a missing row |
| Colour | A photo that is not the source's (load the source's photos: `store:catalog`, `store:photos`), the band's colour scheme, or a dark band where the source is light |
| Layout | A section photo missing (`store:photos`), the column count, a photo on the other side, text alignment, a carousel where the source has a grid |
| "has no matching section" | A section of the source the theme lacks: build it, or say why it is left out |

## Motion

The score is measured on the settled page (animations at their end). Motion
is matched by reading `notes.md` → Motion and reproducing it: see "Motion" in
`tokens-sections-content.md`. Check it by eye in the running theme: scroll
the page, hover a button, a link and a product card.
