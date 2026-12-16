# Measure the design

## Capture

```sh
npm run design:capture -- https://the-site.example/
```

It reads the site's sitemap and links, chooses up to 10 pages (the home page
and one or two of each kind: product, collection, about, contact…) and, for
each, at 1440 px and 390 px, saves into `design/pages/<slug>/`:

- `desktop.png`, `phone.png`: the whole page, after scrolling (lazy photos loaded, reveals played);
- `desktop.json`, `phone.json`: the sections, type, buttons, colours, fonts, corners, widths, photos and, on desktop, the motion;
- `notes.md`: the same values, readable. **Read it first for every page.**

It takes about 20 seconds a page. Sections are named by their visible
heading, or `header`, `footer` or `block N` with its photo count. The photos
each page shows are listed in `desktop.json` (`images`, with their sizes):
those are the ones to download as test data (`store.md`).

Choose the pages yourself with `--pages /,/products/x,/pages/about`, or more
with `--max-pages 15`. It works on any public site: Shopify, Framer, Webflow,
WordPress or hand-written. Given a Shopify theme listing
on themes.shopify.com, it captures the theme's demo store, which
the listing links to. A page that fails to load is listed with its
error; capture it again or leave it out of the map with a reason.

## Read the notes

For each page, in `notes.md`:

- **Sections**: the bands top to bottom, with their height at both widths and their background. Each becomes a section of the theme, in the same order.
- **Type**: each role's family, size, weight, line height, letter-spacing and case. These become the type tokens.
- **Buttons**: background, colour, corners, height, padding, case.
- **Colours**: most used first, as text, background or border. These become `palette.ts` and the colour schemes.
- **Fonts**: the families the page loaded. Use the same family when it has an open licence; otherwise the closest open one.
- **Motion**: what reveals on scroll (from → to), what hover changes, the transitions and their easing. See "Motion" in `tokens-sections-content.md`.

The capture is the record of what the site does. Values read off a
screenshot are estimates; values in the JSON are measured.

## From an image

With a screenshot and no site, there is no capture. Put the image at
`design/pages/home/desktop.png`, list its sections top to bottom in a table
(role, what it shows, design or content), and read colours and sizes by eye:
say in the report that they are estimates. Compare with
`npm run design:compare -- --reference design/pages/home/desktop.png --page http://localhost:4321/en/`,
which scores the whole page's height, colours and tone: without a capture
there are no sections to pair, so it gives no "Fix first" list.

## Map each page

`design/map.json` says which theme page recreates each captured page:

```json
{
  "pages": [
    { "slug": "home", "theme": "/en/" },
    { "slug": "products-trail-runner", "theme": "/en/products/trail-runner" },
    { "slug": "collections-running", "theme": "/en/collections/running" },
    { "slug": "pages-wishlist", "skip": "The platform has no shopper accounts or wishlist." }
  ]
}
```

- Every captured slug is either mapped to a theme path or skipped with its reason (20 characters or more). `theme:next` lists the ones missing.
- Map a page only to the Wocart page that does its job: the home page, a product, a collection, all products, search, contact. A blog or an article, an about or team page and a cart page have none: skip them with the reason. A store page (`/en/pages/<slug>`) shows one text body the merchant writes, so `theme:next` refuses it as the theme path of a designed page.
- Use the `/en/` (or `/fr/`) path: a left-to-right page compares with a left-to-right source. Arabic is checked by QA and by eye.
- A path may carry a query: a search page maps to `/en/search?q=<a whole word of a product's name in the store>` (search matches whole words), so it shows results, even when the source's capture shows none (the results page is the one shoppers see).
- A product or collection path names a product or collection that exists in the local store (`store.md`).
- The theme's page paths come from the SDK's routes: look them up with `wocart-docs` (`storefrontPath`).

## Map each section

Each section of a page becomes one of:

- a starter section, restyled through tokens, or given a field or a `layout` option (`tokens-sections-content.md`);
- a new section, when nothing fits;
- for a feature the platform lacks (an account, a newsletter, a blog): a Wocart section in its place that keeps the source's look (`tokens-sections-content.md`, "When the source has what Wocart lacks"), listed in the report.
