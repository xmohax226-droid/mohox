# QA, checks and the report

## Page QA

With the store and the theme running:

```sh
npm run theme:qa
```

It visits every page the home page links to, plus the not-found page,
checkout and track-order, at 1440 px and 390 px, in ar, fr and en. It fails
on an element wider than the viewport (outside a swipe row), a broken image, a
translation key printed as text, a console error, and text below WCAG AA on
the surface it is read from. It warns about a grid whose last row leaves
empty columns: that is fine when the number of cards is the store's (a
collection with 6 products in rows of 4); fix it when the theme sets a
column count where the card grid rule in `AGENTS.md` (`auto-fit`) would fill
the row. Results: `design/qa/<lang>.json`. One
language: `npm run theme:qa -- --lang fr`. Frames per scroll step, to look at:
`npm run theme:qa -- --frames`.

Then check by hand what no script names:

- **Order flow**: add a product to the cart; one drawer opens and nothing covers its first line. Change a quantity; the total follows. Place a cash-on-delivery order to the thank-you page.
- **Arabic**: the layout mirrors, nothing is cut at an edge, Arabic is never letter-spaced, names and numbers read in order.
- **Motion**: scroll each page and hover a button, a link and a card; compare with the source.

## The four checks

```sh
npm run theme:verify
```

It runs `npm run check`, `npm test`, `npm run build` and `npm run build:vercel`,
stops at the first failure, and records the result in `.wocart/checks.json`.
Fix a failure at its cause (`wocart-docs` names the test behind each rule),
then run it again.

## The report

`design/REPORT.md`, written after the last `theme:verify`, with these headings:

1. **Matches the design**: each mapped page, with its score at desktop and phone.
2. **Approximate**: values estimated, a font replaced by an open one, each page that settled below its target (its scores and the reason from `design/map.json`).
3. **Designed beyond the source**: the phone layout, right to left, hover and empty states, each Wocart section put where the source had a feature Wocart lacks, and why.
4. **Placeholders**: the neutral names and words that replaced the source's.
5. **Left out**: source pages and features the platform lacks, with the reason.
6. **Needs the developer**: exact colours, font licences, the logo, real photos and words, contact details.
7. **Checks**: the output of `theme:verify`, the QA counts per language, the comparison scores.
8. **Not checked**: what was not run, and why.

## Unattended builds

When the developer leaves the build to run alone:

- follow `npm run theme:next` to DONE; stop earlier only when a rule cannot be kept or the site cannot be reached, and say why in the report;
- commit the theme after each gate, naming the gate in the message (`design/` and `.wocart/` are not committed);
- a check that fails three times: read its output again, find the cause and fix it there; `theme:next` moves on only when it passes;
- finish by stopping the store (`npm run store:stop`) and the theme (`npx astro dev stop`).
