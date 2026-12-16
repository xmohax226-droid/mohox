# Instructions for coding agents

This is a Wocart storefront theme: an Astro project on `@wocart/storefront`
(the store's data and commerce rules) and `@wocart/theme` (the contract Wocart
Studio edits). It sells cash on delivery in Algeria, in Arabic (right to left,
the default), French and English. Read this file before changing anything.

## Skills

Two skills ship with the theme, in `.agents/skills/`. Start from the row
that matches the request:

| The request | Start with |
| --- | --- |
| Recreate a website (a Shopify or Framer store, any public site) or a screenshot as this theme, or restyle it to match a design | **`prompts/kickoff.md`**, then **`wocart-theme-from-design`**. Run `npm run theme:next` after every step and stop only when it prints DONE |
| Any SDK name, field, platform behaviour, or a failing check | **`wocart-docs`**: find the answer in this theme's code, the installed declarations and the documentation. Never guess |
| A local store to run the theme on (its API and dashboard) | `npm run store:setup` (`.agents/skills/wocart-theme-from-design/references/store.md`) |
| Put a store online with this theme as its storefront | **`prompts/go-live.md`** |

## What it is made of

| Where | What |
| --- | --- |
| `src/theme/theme.ts` | The theme: 12 pages (surfaces), the header and footer (areas), settings, every section. What Studio reads (`/wocart-theme.json`) |
| `src/theme/sections/*.ts` | One definition per section or family: its fields, its data (`load`), its presets |
| `src/theme/documents/*.json` | The layout each page starts with, before a merchant edits it |
| `src/theme/content/*.ts` | Every word the shopper reads, ar/fr/en side by side, by area |
| `src/theme/labels.ts` | What Studio calls each page, section, field and option |
| `src/theme/palette.ts` | The starter's colors, written once: the only literal colors in the theme's code (with `tokens.css`) |
| `src/theme/settings.ts` | Store-wide settings: color schemes, corners, product cards, promises, social links |
| `src/theme/key.ts`, `locales.ts` | The theme's permanent key and version; its languages |
| `src/components/` | Presentation. A section renders through `src/components/ui/Section.astro`; product blocks live in `src/components/product/blocks/` |
| `src/pages/` | Thin routes: read the resource, `return notFound(Astro)` when missing, render the surface with `src/components/surface/Sections.astro` |
| `src/lib/` | Server-side glue, no business rules. `store.ts` is the only file that creates an SDK client |
| `src/scripts/` | Everything the browser runs. `order-form.ts` binds each order form and wires its parts in `src/scripts/checkout/`: `delivery`, `quote`, `coupon`, `otp`, `submit`, `tracking` |
| `src/styles/` | `tokens.css` is the design system; the other files style areas from its tokens |
| `src/middleware.ts`, `src/actions/` | Wiring only: `createStorefrontMiddleware` decides the store, the language, redirects, the preview and the order |
| `tests/` | Contract, guard, Studio, checkout and copy tests |
| `.agents/skills/` | The two skills above |
| `prompts/kickoff.md`, `prompts/go-live.md` | The messages that have an agent recreate a website as this theme, and put a store online with it |
| `src/assets/sections/` | Photos the theme ships for its sections, used when the store picked none (its README lists the names) |
| `scripts/wocart/` | The local store, the design capture and match, QA and the checks, run through `npm run` |
| `design/`, `.wocart/` | Written by those commands: captures, comparisons, the report, the local store. Never committed |

## Commands

```sh
npm install
npm run dev        # http://localhost:4321, needs .dev.vars (see .dev.vars.example)
npm run check      # astro check: 0 errors, 0 warnings
npm test           # contract, guard, Studio, checkout and copy tests
npm run build      # Cloudflare Workers build
npm run build:vercel # Vercel build
npm run store:setup  # a local Wocart store for this theme; writes .dev.vars
npm run theme:next   # the next step of recreating a design, until DONE
```

**Definition of done:** `npm run check`, `npm test`, `npm run build` and
`npm run build:vercel` pass, and every page you touched was looked at on a
phone (390 px) and a desktop, in Arabic and in one left-to-right language.

## Restyling this theme

The look is made of tokens, fonts and colour schemes, so one file restyles the
store and the theme can take any brand.

**Change freely:**
- `src/styles/tokens.css`: every design value (type, motion, shapes, borders,
  surfaces, corners, shadows) and the right-to-left values for Arabic.
- The fonts in `public/fonts/`: one Arabic and one Latin family, each limited to
  its script. A new file needs its `@font-face` rule in `tokens.css`, its
  preload in `src/layouts/StoreLayout.astro` and its licence line in
  `public/fonts/OFL.txt`; a test checks all three.
- The starter's colours in `src/theme/palette.ts`, and the default colour schemes
  in `src/theme/settings.ts` that use them.
- The layout rules in the stylesheets, and the markup of presentational
  components.

**Keep working:**
- **No design value is a literal.** Every size, line height, letter-spacing,
  weight, colour, radius, shadow, border, surface, filter, aspect ratio, motion
  and opacity is a token (`var(--…)`). A colour inside a rule, in `tokens.css`
  or in `palette.ts` only. Layout geometry (gaps, padding, margins, widths,
  insets, grids, z-index) stays in the stylesheets. `design-values.test.ts`
  names each literal that breaks this.
- **Token names say where they are used:** `--<category>-<role>` with an
  optional `-narrow`, `-wide`, `-touch` or `-reduced`. A phone rule is always
  `-narrow`, never `-phone`, and a name never ends in a number: a second value for
  a role gets a role name. Search before you add one. A name is never reused for
  another value.
- **Text is readable on its band:** every colour scheme keeps its text, headings
  and accents at WCAG AA (4.5:1) on its background, and its button words on its
  button. A light band takes dark ink: white words on sand are 2.3:1. `contrast.test.ts`
  names each failing pair, and the offer ribbon's words are checked on its fill.
- **Names keep their own direction:** a reviewer's or customer's name carries
  `dir="auto"`, so a Latin name's full stop stays after it. `rules.test.ts` checks it.
- **Card rows fill their row:** a grid of cards uses
  `repeat(auto-fit, minmax(min(100%, 340px), 1fr))`, not a fixed column count. Two
  cards in a three-column grid then fill the row, and six make two even rows.
- **A confirmation never covers a drawer:** the add-to-cart confirmation shows only
  when no cart drawer opens with it. `rules.test.ts` checks it.
- **Colour-dependent tokens** (one that reads a colour of the scheme) live in the
  `:root, .wc-scheme` block, so they resolve on each section that sets a scheme.
- **Timings:** a script reads each timing from a motion token through
  `motionMs()` in `src/lib/motion.ts`. A behaviour timer (a debounce, a clock
  tick) stays literal, and the guard names it.
- **Inline styles carry data only**: an index, a merchant's value, never a
  design number.
- **Colours a merchant picks:** `.wc-scheme` derives the tokens from
  `--wc-color-*`; an element wearing a scheme carries `schemeClass(id)` only.
- **Every part is editable through the SDK:** each field reaches the component
  that renders it (or its `load`); every select says what its options mean; every
  number is bounded; every list has a bound and a title per item; every label and
  help text is in each language. Every insertable section starts from a preset, or
  `NO_PRESET` in `editability.test.ts` says why it does not. A preset is rendered
  for a shopper and in the editor's preview in every language. Use the SDK's
  validators (`validateThemeDefinition`, `validateThemeManifest`, `validatePageData`)
  as they are. Never invent a field kind or a rule the SDK does not have.
- **Help where a choice is not obvious:** `HELP` in `labels.ts`, shown as a field's
  `description`. A field that depends on another is hidden with `visibleIf`.
- **Right to left:** logical properties (`margin-inline-start`,
  `inset-inline-end`), never `left` or `right` for layout, except in a rule that
  names one direction or the WhatsApp widget's side (a test checks it).
  Directional icons carry `icon-directional`. Phone and order numbers stay left
  to right.
- **Layouts that mirror:** a split section is a two-column grid with the photo
  first; text on a photo sits in its own panel; a grid that replaces a flex row
  sets its own `justify-content`.
- **What scripts and forms rely on:** every `name="…"` in the order form, every
  `data-*` attribute a script reads, the `#order` anchor, and the form's `action`.
- **Text:** never write visible words in markup; use the copy files.
- **Studio:** never remove `Sections.astro`, `Area.astro` or `PreviewBridge.astro`.
  Keep `class` and `style` from a section's props on its outer element, through
  `Section.astro`.

## Rules

**Both hosts, every feature.** The theme builds for Cloudflare Workers and
for Vercel (`DEPLOY_TARGET` in `astro.config.mjs`), so Wocart Cloud can deploy
it wherever a merchant chooses, and it supports every feature the platform
has (reviews, the basket, the phone check, codes…), each shown only when the
store turns it on. Never remove a host or a feature; a test checks the hosts.

**The platform is the SDK's.** Import `@wocart/*` through published entry
points only. Prices, offers, delivery fees, coupons, stock and order validity
are the server's: show what the SDK and the server's quote say, never compute
them. A missing capability is an SDK change, never a second implementation
here.

**One client per request.** Only `src/lib/store.ts` creates an SDK client;
everything else reads `Astro.locals.store.client`. The API key never reaches
browser code.

**No validator in the browser.** Browser code never imports Zod or a schema.
From `@wocart/theme` it takes only `./lifecycle` and `./messages`.

**Sections read data in `load`, never in the component.** A definition's
`load` reads through `reads.get(key, …)` so sections share one read per page.
A section reads its page's product or landing page through `routeProduct` /
`routeLanding` (`src/theme/sections/shared.ts`).

**Every section is editable the same way.** A `scheme` field
(`schemeField()`), a `style` field
(`styleField()`), rendered through `Section.astro`; a test checks that every
section has both. A photo a merchant picks
is an `image` field, never a `url`; prose is `richtext`. A section with
nothing to show renders nothing for a shopper and an `EditorPlaceholder` in
Studio (`isPreview(blocks)`).

**The style classes win.** Never set padding or width on what a `style` field
controls.

**Every behaviour survives the preview.** Browser scripts bind with
`bindEach()` / `onEachPage()` from `@wocart/theme/lifecycle`, so Studio can
swap a section and the script binds the new markup once.

**The browser asks through the SDK.** Every order form is bound with
`bindCheckoutForm` (the basket checkout passes its basket): it keys the
checkout, credits the visit's landing page, lets the order close the
checkout it recorded, and records an unfinished checkout for a callback. The
theme adds only its `checkoutStarted` calls. The form quotes with
`createQuoter`, and the review form runs a `createReviewSession`. The head
renders `trackingHead(config, tracking)`: a page tells it what it is (a
landing page, the thank-you page's order), never which pixel to load. Their paths are the SDK's `STOREFRONT_API_PATHS`
(`storefrontApiPath` fills a parameter), each mounted by a one-line file
under `src/pages/api/`; a test checks both ways and that no other file
writes an `/api/` path.

**Words come from the copy.** Every key exists in ar, fr and en; a count is a
plural message with each language's CLDR forms (Arabic has six); no key that
nothing reads. The browser gets only the keys listed in
`src/lib/browser-copy.ts`.

**The theme states no fact about a store.** Delivery reach, delivery or
exchange periods, guarantees, percentages, opening hours, phone calls,
prices, phone numbers and addresses are the store's: they come from its data
(the catalog, its contact details, the order form's quote) or from a field
the merchant fills in. Copy, section defaults, presets, settings and page
documents say only what is true of every store; a test checks them.

**A store that cannot be read still renders.** The middleware falls back to
the SDK's `unavailableStoreConfig`, in this one place.

**Links go through the SDK.** Platform pages are `storefrontPath()` +
`localizeHref()`; a shopper on `/fr/…` stays in French. A landing page
(`/lp/…`) is the exception: one campaign in the store's primary language,
so it has no language prefix, menu or alternate links: the SDK redirects
`/fr/lp/…` and its `isSingleLanguagePage` empties the language menu
(`pageLanguages` in `src/lib/context.ts`).

**A not-found is never cached.** Return `notFound(Astro)`.

**Every cached page carries the `pages` tag** in `astro.config.mjs`
`routeRules`, as `PAGES_CACHE_TAG` (never the literal), so a Studio publish
shows at once; `src/pages/wocart-revalidate.ts` is the SDK's
`revalidateEndpoint`.

**The WhatsApp widget is the merchant's.** Every WhatsApp link comes from
`storeWhatsApp` (`src/lib/whatsapp.ts`); no file writes a `wa.me` link.

**The theme key is permanent.** `THEME_KEY` names every merchant's saved
edits; never change it once a store uses the theme. `THEME_VERSION` equals
`package.json` `version`; a change that removes a section, a field or a copy
key merchants may have edited needs a new major version.

## Testing

- `tests/unit/contract.test.ts` renders every page and area through the SDK's
  renderer, for a shopper and in Studio's preview, from store answers in
  `tests/fixtures/`.
- `tests/unit/guards.test.ts` enforces the rules above on the source
  (`tests/unit/source.ts` is the one walker every guard reads).
- `tests/unit/design-values.test.ts` enforces the token rules: no literal design
  value in a stylesheet, no literal timing in a script, data-only inline styles,
  and colour-dependent tokens on the scheme.
- `tests/unit/studio.test.ts` checks the manifest, the preview and the publish
  revalidation with real Ed25519 keys, and that every composed route is cached.
- `tests/unit/checkout.test.ts` maps order outcomes and checks the order form's
  delivery fields against the store's checkout settings.
- `tests/unit/copy.test.ts` checks every key in every language, the plural forms,
  no unused key, no store fact, and the browser's key list.
- `tests/unit/footer.test.ts` checks that the logo, social links and contact
  details come from the store's settings.
- `tests/unit/middleware.test.ts` checks the SDK's middleware, wired to this
  store: a 404 keeps the shopper's language.
- `tests/unit/languages.test.ts` checks that landing pages are single-language.

A new rule gets a guard, and a guard is proven by breaking the code once and
watching it fail.
