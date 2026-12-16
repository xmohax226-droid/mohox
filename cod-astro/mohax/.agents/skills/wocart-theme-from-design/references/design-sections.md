# Designed sections

A store looks made for its brand through its **designed sections**: the
hero, the promotional bands, the story, the split banner, the row of promises.
A **listing** (products or collections from the store) fills a band with the
store's data; a designed section is what makes the page this theme's. Build
the page the way the source composes it: listings where the source lists
products, designed sections everywhere else.

## Every designed section is editable

A designed section is a section type with fields, never markup with words or
colours in it:

- every word is a field (`text`, `textarea`, `richtext`, or `headingFields`), with its default in the page's document, `src/theme/documents/<page>.json`, in ar, fr and en; that document is the page as a new store gets it, and the merchant edits it from there;
- every photo is an `image` field with no default; the local store gets the source's photo as test data through `design/section-photos.json` and `npm run store:photos`, and `src/assets/sections/` holds a fallback the theme may ship;
- every repeated thing (tiles, slides, promises, logos) is a `list` with a `max`, each item with its own fields;
- every choice the design makes (columns, which side the photo sits, height, alignment) is a `select` or a `number`, and every colour and space comes from the section's `scheme`, its `style` and the tokens.

Then a merchant changes the words, the photos and the arrangement without
touching code, and every language has its own words. Build each section as
"A new section" in `tokens-sections-content.md` says, and run
`npx vitest run tests/unit/editability.test.ts`.

## Read the source's bands

For each band of each mapped page, in `notes.md` and the screenshot, decide:

| The band shows | Build |
| --- | --- |
| Products the store sells | A listing: `product-grid` or `featured-product`, restyled to the band |
| Links to collections, drawn as plain tiles | A listing: `collection-cards` |
| Photos with words and a link of their own (promo tiles, a mosaic, "shop the look") | A designed section: a list of tiles, each an `image`, a title, a line and a link |
| A photo beside words (a split banner, a story) | A designed section: `image`, heading fields, text, a button, the photo's side as a `select` |
| A quote, a promise, numbers, a row of icons or names | A designed section, or `steps` restyled |
| Something Wocart has no feature for | A designed section in its place (`tokens-sections-content.md`, "When the source has what Wocart lacks") |

## The hero

The hero is the first thing a shopper sees: build the source's own. A mosaic
of three tiles, a photo split with a headline, a full-width photo with words
on it, a product placed large: each is a hero of its own, as a new section
type (`mosaic-hero`, `split-hero`) or a `layout` option on `hero`. Its tiles or
slides are list items with an `image`, words and a link each. Match its height
at both widths, and design its phone layout: tiles stack or swipe, the
headline stays readable.

## The header and the footer

They are on every page. Rebuild them after the source's, in
`src/components/shell/` and their sections in `src/theme/sections/shell.ts`:

- **Header**: the source's rows (a top strip, the main row, a row of categories), its search (a field across the row, or an icon), the buttons it shows, and its colours. A row of categories is a second `menu` field, so the merchant picks its links. The logo, the cart and the language menu stay.
- **Footer**: the source's columns, each a `menu` field or the store's contact details, the about text, the social links, a photo or a band above it when the source has one (an `image` field), and the "cash on delivery" line.

Every option is a field (`select`, `boolean`, `menu`, `image`), never a
choice made in code.

## The order form and the product gallery

Their look is the theme's to design; their behaviour is the platform's.

- **The order form** (`src/components/checkout/OrderForm.astro`) may take the source's style: field shapes, labels above or inside, a card or an open form, step headings, the summary's look, the button. It keeps its fields, their order, the wilaya and commune pickers, the phone check, the delivery quote, offers and the one confirm button, all through `@wocart/storefront`. Run `npx vitest run tests/unit/checkout.test.ts`.
- **The gallery** (`src/components/product/Gallery.astro`) may take the source's arrangement: thumbnails beside or under, a grid of photos, photos stacked as the page scrolls, as a `layout` option of `product-gallery`. It keeps the swipe and the counter on a phone, thumbnails on a phone, and the jump to a variant's photo. Run `npx vitest run tests/unit/rules.test.ts -t "phone gallery"`.

## The bar `theme:next` checks

On the home page's document, before the comparison:

- at least 3 designed sections (anything but a listing);
- listings at most 60% of its sections;
- at least 2 section types of the theme's own, beyond the starter's.

These are the floor. The source decides the rest: every band of it gets its
section.
