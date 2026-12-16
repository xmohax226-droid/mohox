# Tokens, sections, content and motion

## Design values become tokens

Every value in the design becomes a named token, in the place the starter keeps it. Layout geometry (gaps, padding, margins, widths, heights, insets, grid tracks) stays in the stylesheets, next to the rules it belongs to.

| Value | Where it goes |
| --- | --- |
| Colours | Named once in `src/theme/palette.ts`. The colour schemes in `src/theme/settings.ts` (`colorSchemes`) set seven roles each: `background`, `text`, `heading`, `accent`, `button`, `buttonText`, `border`. Keep the four scheme ids; add an id only for a band colour the design needs |
| Colour-dependent tokens | In the `:root, .wc-scheme` block of `src/styles/tokens.css`, so they resolve on each section that sets a scheme. A token in the plain `:root` block that reads a scheme colour resolves on the page, not the section |
| Corners | `--r-xs`, `--r-sm`, `--r`, `--r-lg`, `--r-pill`. The `corners` setting picks the set: `soft` is the root set; `round` and `square` are `html[data-corners=…]` |
| Shadows | `--shadow-sm`, `--shadow`, `--shadow-lg` |
| Type | Body size and leading (`--body-size`, `--body-leading`), the weights (`--weight-medium` to `--weight-heavy`), headings (`--heading-weight`, `--heading-tracking`), display type (`--display-weight`, `--display-tracking`). The `[dir="rtl"]` block holds Arabic's own values |
| Any other size, line height, letter-spacing, motion, opacity, border, surface, shape or filter | A new token named for its place (below), in `src/styles/tokens.css` |
| Buttons and badges | `--btn-*`, `--sale`, `--sale-ink`, `--sticker-*` |
| Widths and room | The `style` scale in `src/theme/theme.ts` (`widths`, `spacing` `s0` to `s12`). A section's default room is its `styleField(sectionStyle(…))` (`src/theme/fields.ts`) |
| Product cards | The `cardRatio` and `cardButton` settings; `src/components/ui/ProductCard.astro` |

**Naming a new token.** Its name says where it is used: `--<category>-<role>`, with an optional modifier. The category is one of `text`, `leading`, `tracking`, `motion`, `opacity`, `shape`, `border`, `surface`, `shadow`, `radius`, `filter`. The role is the class of the rule (`--text-product-title`). The modifier names the media context: `-narrow` for a phone rule, `-wide` for a wide-screen one, `-touch` for touch screens, `-reduced` for reduced motion.

Search `tokens.css` first. A name is never reused for another value, and it never ends in a number: a second value for a role gets a role name, never `-2`. The phone modifier is `-narrow`, never `-phone`.

**Photos and their boxes.** A photo's crop ratio and its box's aspect ratio are one value. Crop on the server to the ratio the box shows, and keep the ratio in one place: a token for the box, and the component's ratio read from the same value.

The guard `tests/unit/design-values.test.ts` finds every literal design value in a stylesheet, every timer a script sets with a literal, and every inline style that carries a number of its own. Each failure names the file and the line. Run `npx vitest run tests/unit/design-values.test.ts -t "names every design value"`.

## Sections

Use an existing section when it fits. Restyle its component, or add a field or a `layout` option to it. The starter offers these section types:

| Section type | What it holds |
| --- | --- |
| `hero` | Up to five slides, each an `image`, a title, an accent word, a subtitle, a button and its link. It is already a slider: a second slide is a second entry, not new code |
| `collection-cards` | Cards that lead to collections. Layouts: tiles or large. Each card: a `collection`, an optional `image` (else the collection's photo), a custom label |
| `product-grid` | A collection's products, as a grid or a carousel, with a limit, columns and a "view all" link |
| `featured-product` | One product, large, with its order button |
| `image-banner` | One wide `image` with a heading, a subtitle and a button. A call to action is this section with a scheme |
| `testimonials` | The store's own published reviews only. A review has a customer name, rating, text, date and verified purchase; no city, no photo |
| `rich-text` | A title, formatted text and an optional button |
| `faq` | Questions and answers |
| `steps` | Up to four items, each an icon, a title and a line. An icon row without numbers is a style of this section. Defined in `src/theme/sections/landing.ts`, it goes on the home, product and landing pages |
| `countdown` | A countdown to the end of an offer |
| `announcement-bar` | The header's top bar: short messages with an icon and a link |
| `header` | The merchant's menu, logo, search and language menu |
| `footer` | The merchant's menus, an "about" text, contact details and pages, and social links |

The page-specific sections (`product-main`, `listing-main`, `checkout-main` and the others) are in `src/theme/sections/index.ts`.

**Never rename** a section type, a field key, an instance id or `THEME_KEY`. Adding is safe. Removing a section, a field or a copy key needs a new major version (`THEME_VERSION` in `src/theme/key.ts` and `version` in `package.json`).

**A new section** is needed when nothing above fits. Follow the starter's pattern:

1. A definition in `src/theme/sections/<name>.ts` with `defineComponent`: `type`, `component`, `label` and `group` from `src/theme/labels.ts`, `placement: "section"`, `capabilities` (`ANYWHERE` or `WITH_LANDING`, from `src/theme/sections/shared.ts`), and fields ending with `schemeField()` and `styleField()`. Data is read in `load`, through `reads.get(…)`.
2. Register it in `src/theme/sections/index.ts`.
3. A component in `src/components/sections/<Name>.astro` that renders through `src/components/ui/Section.astro`. A heading goes through `src/components/ui/SectionHeading.astro`. With nothing to show, it renders nothing for a shopper, and `EditorPlaceholder.astro` with a hint from `src/theme/content/editor.ts` in Studio's preview.
4. Its editor labels in `src/theme/labels.ts`, in ar, fr and en, and a help text for each choice that is not obvious.
5. Its place in the page's default document, with a new unique instance id.
6. Its styles in `src/styles/`, from tokens.

Every element of the design becomes a field:

| In the design | Field |
| --- | --- |
| A heading: title, accent word, line under it | `headingFields(prefix)` from `src/theme/fields.ts` |
| Any other visible word | A `text` or `textarea` field with a `contentKey`, the key in `src/theme/content/` in ar, fr and en |
| Prose | `richtext` |
| A photo | `image`, with no default |
| A count | `number` with `min` and `max` |
| A product, collection, category or menu | `product`, `collection`, `category`, `menu` |
| Repeated items | `list` with a `max` |
| A choice (layout, height, alignment) | `select` with `options` and `optionLabels` |
| A link | `url` |

The field kinds are the `FieldKind` union in the `@wocart/theme` declarations.

A new section passes the editability guard: every field reaches its component, every select has labels, every number and list is bounded, every label and help text is in each language, and every section starts from a preset that renders in each language and in Studio's preview. Run `npx vitest run tests/unit/editability.test.ts`.

## Content and claims

- **Never copy** brand names, logos, photos, prices, discounts, ratings, reviews, names of people, cities, phone numbers, addresses, guarantees, delivery reach or periods, percentages or payment logos. Write neutral copy that is true of any store, in ar, fr and en. The copy test (`tests/unit/copy.test.ts`) fails on a delivery reach, a period, a percentage, opening hours or a promised phone call.
- **The store supplies its facts:** products, prices, stock and discount badges (the catalogue), reviews (the `testimonials` section), the logo and name, contact details, the WhatsApp button (`src/lib/whatsapp.ts`), menus, legal pages, and the delivery fee (the order form quotes it). Show them where the design puts them; never write them into the theme.
- **Words of the store, in every language.** A store's products, categories, collections and menu labels are its own data, translated in the store. A design's language is not a reason to write those words into the theme.
- **Features the platform does not have.** The storefront has no shopper accounts, no wishlist and no online card payment; orders are cash on delivery. Leave out an account icon, a heart or card logos, and say so in the report. Where such a feature fills a band of the page, see the next section.

## When the source has what Wocart lacks

A source made for another platform has bands Wocart has no feature for. Never leave the gap and never fake the feature: put a Wocart section in the band, with the source's height, colours and arrangement, doing something true for a cash-on-delivery store. The page then looks complete, and the comparison pairs the band.

| The source's band | The Wocart section in its place |
| --- | --- |
| Newsletter or email sign-up | `image-banner` or `rich-text` on the band's scheme: a heading and a button to a collection, or to the WhatsApp contact |
| Blog posts, journal, articles | `collection-cards` (photo, title and link per card, the same columns), or a new editorial section of photo and text |
| Recently viewed, "you may also like" | `product-grid` on a collection, in the same columns |
| Logo strip, "as seen in", brand logos | `steps` as an icon row of the store's promises, kept neutral (copy rules above) |
| Instagram or social grid | `collection-cards` in tiles, or a new photo-grid section with `image` fields |
| Gift card, wishlist, compare | Left out, with nothing in its place when it is a single icon or link |
| Account and sign-in | A link to the order tracking page (`storefrontPath("trackOrder")`) in the header, where the source has an account icon |
| Currency or country selector | The header's language menu |
| Contact form | The `contact` page's ways to reach the store (WhatsApp, phone, email, address), laid out where the form was: the platform has no contact form |
| A feature with nothing that fits | A new section built for the band (above), in the theme's own words |

Every section of a page accepts `scheme` (its colours) and `style` (spacing and size) in a page document, besides its own fields (the header and footer areas take `scheme` only), so the band's colours and height are set in `src/theme/documents/<page>.json`. Write each replacement in the report's "Designed beyond the source".

Run `npx vitest run tests/unit/copy.test.ts -t "states no fact about a store"` to check the copy.

## Images

An `image` field has no default: the merchant picks the photo for their store. Until then a section shows its own fallback, in this order:

1. a photo file of the theme's own in `src/assets/sections/` (`hero-1.jpg` for the hero's first slide, `image-banner.jpg` for an image banner; `src/assets/sections/README.md` lists the names), shipped with the theme, so only photos the developer may ship;
2. otherwise the section's plain layout.

While recreating a design, the source's section photos go into the local store with `npm run store:photos` (`store.md`), never into `src/assets/sections/`. Photos are drawn through `src/components/ui/Photo.astro` and `src/lib/images.ts`, which ask the store's media delivery for each size. Never hot-link a photo, and never put a store photo in `public/`.

## Fonts

The starter has two families, one Arabic and one Latin, each limited to its script with `unicode-range`. The guard expects exactly two `@font-face` families, self-hosted in `public/fonts/` as `.woff2`, and rejects third-party font hosts.

- A new font needs its `@font-face` rule in `src/styles/tokens.css`, its licence line in `public/fonts/OFL.txt`, and its preload in `src/layouts/StoreLayout.astro`. The Arabic file's name contains `arabic`, the Latin file's name contains `latin`.
- **Getting an open font file.** Fontsource publishes open fonts on npm, one package per family, licence in its `package.json`. Without adding a dependency:

  ```sh
  npm pack @fontsource-variable/inter     # or @fontsource/inter for fixed weights
  ```

  The tarball's files folder holds one file per script and weight: for Inter, inter-latin-wght-normal.woff2 (fixed weights: inter-latin-400-normal.woff2), and Arabic families also have files with -arabic- in the name; its licence is in its package.json (`"license": "OFL-1.1"`). Extract the one file you need (`tar -xzf <tarball> package/files/<file>`), copy it into `public/fonts/`, delete the tarball, and add the family's licence line to `OFL.txt`. It needs network access. A family Fontsource lacks: the closest open one, named in the report.
- When the design pairs a serif heading with a sans text, give the Latin family to `--font-display` (headings) and let body text take the system sans through `--font-body`.

## Motion

- Each duration, delay, distance, scale and easing is a token. A script reads a timing with `motionMs("--motion-…")` from `src/lib/motion.ts`. A behaviour timer (a debounce, a clock tick) stays literal, and the guard's allowlist names it. Run `npx vitest run tests/unit/design-values.test.ts -t "reads every timing"`.
- **Sections reveal on scroll** through one script (`src/scripts/site.ts`): every section's frame carries `data-reveal`, and four tokens drive it. The starter ships them still (`--motion-reveal: 0s`); set them from `notes.md` → Motion → "reveals on scroll". A source block that goes from `opacity 0, translate(0, 28px)` to `opacity 1, none` in 0.8 s with `cubic-bezier(0.2, 0.7, 0.1, 1)` becomes:

  ```css
  --motion-reveal: 0.8s;
  --motion-reveal-shift: translateY(28px);
  --opacity-reveal-hidden: 0;
  --ease: cubic-bezier(0.2, 0.7, 0.1, 1);
  ```

  A scale-in is `--motion-reveal-shift: scale(1.06)`. The script runs only when `--motion-reveal` is longer than zero; content is never hidden without it. `--ease` is the whole theme's easing: give a reveal its own easing by writing it into `--motion-reveal-transition` instead.
- **Hover** from `notes.md` → "hover button / nav link / card": the property that changes and its transition become tokens (`--motion-collection-card-media` and `--motion-collection-card-media-hover` are the collection card photo's zoom). Hover effects go under `(hover: hover)`. On touch, a press scale on `:active` takes their place.
- **A ticker or marquee** in the source is the starter's announcement ticker or a section of the same kind, its speed a motion token.
- Everything stops under `prefers-reduced-motion`.
