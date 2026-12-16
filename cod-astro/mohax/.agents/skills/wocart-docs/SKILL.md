---
name: wocart-docs
description: Where to find the truth about the Wocart SDKs and this theme's contract before you use or state any of it — the starter file that already does it, the installed declaration that defines it, the documentation page that explains it, and the rules the starter's tests enforce. Use before calling an SDK function, adding a field or a section, answering a question about how Wocart behaves, or when a check fails.
---

# Looking things up in a Wocart theme

`wocart-theme-from-design` sends you here before every SDK name, field or
platform claim, and whenever a check fails.
Return to the step that sent you once you have the answer.

## The rule

Look an answer up before any SDK call, field or claim about the platform.
Three sources agree, and you read them together:

1. **The installed declarations**, `node_modules/@wocart/*/dist/*.d.ts`: every
   export, field and type of the version this theme runs, with its
   documentation comment. They are the final authority.
2. **This starter**: its code under `src/`, its tests under `tests/`,
   `AGENTS.md` and `README.md`. It shows how each SDK piece is used, and each
   rule below is enforced by a test.
3. **The documentation** at `https://docs.wocart.store`, written from the SDKs
   and around this starter. It explains why things work as they do and how
   the pieces fit. Every page is also Markdown at its URL plus `.md`.

If the three ever disagree, the installed declarations win: say so to the
developer. If the answer is in none of them, stop and ask. Never guess an
export, a field, a store setting or a platform behaviour.

## Finding an export

The packages publish these entry points only (each package's
`package.json` `exports`):

- `@wocart/storefront`, `@wocart/storefront/server` (server only),
  `@wocart/storefront/astro` (server only), `@wocart/storefront/review-media`
- `@wocart/theme`, `@wocart/theme/astro`, `@wocart/theme/lifecycle`,
  `@wocart/theme/messages`, `@wocart/theme/preview`,
  `@wocart/theme/image-service`, and the four components
  `@wocart/theme/astro/InstanceView.astro`, `@wocart/theme/astro/Blocks.astro`,
  `@wocart/theme/astro/Block.astro` and `@wocart/theme/astro/ThemeStyles.astro`

To find a name and read its documentation comment:

```sh
grep -rn "createQuoter" node_modules/@wocart/storefront/dist/*.d.ts
grep -rn "type FieldKind" node_modules/@wocart/theme/dist/*.d.ts
```

Then find how the starter already uses it (`grep -rn "createQuoter" src`),
and do it the same way.

## SDK names the starter uses

Each name below is exported by that entry point in the installed version.
Check any other name the same way before you use it.

| Entry point | Names |
| --- | --- |
| `@wocart/storefront` | `storefrontPath`, `localizeHref`, `localeRouting`, `servedLanguage`, `unavailableStoreConfig`, `whatsAppContact`, `canonicalUrl`, `pictureOf`, `mediaImageUrl`, `mediaImageSrcset`, `createQuoter`, `bindCheckoutForm`, `Review`, `PickedImage` |
| `@wocart/storefront/server` | `createStoreClient`, `readPreviewRequest`, `readRevalidateRequest`, `StoreClient` |
| `@wocart/storefront/astro` | `resolveStoreRequest`, `resolvePreviewStore`, `runFormAction`, `executePlaceOrder`, `placeOrderInput`, `lookupOrder`, `orderLookupInput`, `notFound`, `trackingHead`, `conversionTag` |
| `@wocart/storefront/review-media` | `createReviewSession` |
| `@wocart/theme` | `defineTheme`, `defineComponent`, `defineCapabilities`, `resolveSurfaceDocument`, `resolveThemeSettings`, `schemeClass`, `styleClasses`, `richTextToHtml`, `formatMessage`, `pluralFormIssues`, `validateThemeDefinition`, `validatePageData`, `validateThemeManifest`, `themeManifest`, `diffThemeManifests`, `THEME_PREVIEW_PATH`, `SCHEME_MARKER_CLASS`, `FieldKind`, `ResolvedImage`, `StyleValue` |
| `@wocart/theme/astro` | `createReadCache`, `isPreview`, `themeManifestEndpoint`, `themeStylesEndpoint`, `previewTarget` |
| `@wocart/theme/lifecycle` | `bindEach`, `onEachPage` |

## Where to look

| Question | The starter file that answers it | The declaration to check | Documentation |
| --- | --- | --- | --- |
| How is this project laid out, and how does a request become a page? | `AGENTS.md`, `README.md` | | https://docs.wocart.store/sdk/theme/project |
| How does the theme reach the store? | `src/lib/store.ts` (the only `createStoreClient()`), `src/lib/context.ts`, `src/middleware.ts` | `@wocart/storefront/server`, `@wocart/storefront/astro` | https://docs.wocart.store/sdk/storefront/how-it-works |
| What does a page know about its store? | `src/lib/context.ts` (`Astro.locals.store`) | `StoreConfig` in `@wocart/storefront` | https://docs.wocart.store/sdk/storefront/config |
| How is an order placed? | `src/components/checkout/OrderForm.astro`, `src/scripts/order-form.ts`, `src/scripts/checkout/`, `src/actions/index.ts` | `executePlaceOrder`, `placeOrderInput` | https://docs.wocart.store/sdk/storefront/checkout |
| How are prices, offers and delivery fees shown? | `src/scripts/checkout/quote.ts`, `src/scripts/cart.ts`, `src/pages/api/cart/validate.ts` | `createQuoter` | https://docs.wocart.store/sdk/storefront/basket |
| Wilayas, communes, delivery types? | `src/scripts/checkout/delivery.ts`, `src/pages/api/communes/[wilayaId].ts` | `@wocart/storefront` | https://docs.wocart.store/sdk/storefront/delivery |
| Images? | `src/lib/images.ts`, `src/components/ui/Photo.astro` | `pictureOf`, `mediaImageUrl`, `mediaImageSrcset` | https://docs.wocart.store/sdk/theme/images |
| WhatsApp? | `src/lib/whatsapp.ts` (`storeWhatsApp()`) | `whatsAppContact` | https://docs.wocart.store/sdk/storefront/presentation |
| Reviews? | `src/components/product/ProductReviews.astro`, `src/scripts/reviews.ts`, `src/pages/api/reviews/` | `createReviewSession` | https://docs.wocart.store/sdk/storefront/reviews |
| Studio's preview and the revalidation after a publish? | `src/pages/wocart-preview.astro`, `src/pages/wocart-revalidate.ts`, `src/lib/store.ts`, `routeRules` in `astro.config.mjs`, `tests/unit/studio.test.ts` | `readPreviewRequest`, `readRevalidateRequest` | https://docs.wocart.store/sdk/theme/preview |
| The manifest Studio reads? | `src/theme/theme.ts`, `src/pages/wocart-theme.json.ts` | `themeManifestEndpoint`, `validateThemeManifest` | https://docs.wocart.store/sdk/theme/manifest |
| Sections, fields, page documents? | `src/theme/sections/`, `src/theme/fields.ts`, `src/theme/documents/`, `src/components/surface/Sections.astro` | `defineComponent`, `FieldKind`, `resolveSurfaceDocument` | https://docs.wocart.store/sdk/theme/fields, https://docs.wocart.store/sdk/theme/composition, https://docs.wocart.store/sdk/theme/pages |
| Restyling, words, a new field or section? | `src/styles/tokens.css`, `src/theme/settings.ts`, `src/theme/content/`, `src/theme/sections/index.ts` | | https://docs.wocart.store/sdk/theme/customize |
| Words, translations and plurals? | `src/theme/content/`, `src/lib/i18n.ts`, `src/lib/browser-copy.ts` | `formatMessage`, `pluralFormIssues` | https://docs.wocart.store/sdk/theme/settings-copy |
| Settings, colours and the look? | `src/theme/palette.ts`, `src/theme/settings.ts`, `src/styles/tokens.css`, `src/components/ui/Section.astro` | `resolveThemeSettings`, `schemeClass`, `styleClasses` | https://docs.wocart.store/sdk/theme/style |
| Languages and links? | `src/lib/context.ts`, `src/lib/nav.ts` | `storefrontPath`, `localizeHref`, `localeRouting`, `isSingleLanguagePage` | https://docs.wocart.store/sdk/storefront/content |
| Building and deploying? | `package.json` scripts, `astro.config.mjs`, `wrangler.jsonc`, `README.md` | | https://docs.wocart.store/sdk/theme/starter, https://docs.wocart.store/sdk/theme/production |
| Testing? | `tests/unit/` | `validateThemeDefinition`, `validatePageData` | https://docs.wocart.store/sdk/theme/testing |
| Something renders wrong? | The server log: `src/components/surface/Sections.astro` warns about each document issue and section error, and `src/lib/store.ts` warns about each failed store read, both prefixed with the theme key | `RendererIssue` in `@wocart/theme/astro` | https://docs.wocart.store/sdk/theme/troubleshooting |

## The rules the starter relies on

Each rule is enforced by a test you can run on its own.

| # | Rule | Check |
| --- | --- | --- |
| 1 | Import `@wocart/*` through the published entry points only, and find every name in the installed declarations. | `npx vitest run tests/unit/guards.test.ts -t "published entry points only"`, then `npm run check` |
| 2 | Only `src/lib/store.ts` creates an SDK client, with the theme key. Everything else reads `Astro.locals.store.client`. | `npx vitest run tests/unit/guards.test.ts -t "creates SDK clients in one place only"` |
| 3 | A store that cannot be read renders the SDK's unavailable store (`unavailableStoreConfig`), built once in `src/middleware.ts`. | `npx vitest run tests/unit/guards.test.ts -t "unavailable store"` |
| 4 | Every platform page type is a surface with one required main section (twelve surfaces), plus the header and footer areas. | `npx vitest run tests/unit/contract.test.ts -t "every page the platform defines"` |
| 5 | The product and landing pages always hold an order form, and the theme definition is valid with every content key. | `npx vitest run tests/unit/contract.test.ts -t "is a valid catalog"` and `-t "guarantees an order form"` |
| 6 | Pages render their saved document, or the theme's default, through `src/components/surface/Sections.astro` (`resolveSurfaceDocument`), and settings through `resolveThemeSettings` (`src/lib/context.ts`). | `npx vitest run tests/unit/contract.test.ts -t "every page, rendered through the SDK"` |
| 7 | Every word is a copy key in ar, fr and en. A count is a plural message with each language's forms (Arabic has six). No key goes unread. | `npx vitest run tests/unit/copy.test.ts` |
| 8 | No copy, default or preset states a fact about a store (delivery reach, periods, percentages, hours, phone calls). | `npx vitest run tests/unit/copy.test.ts -t "states no fact about a store"` |
| 9 | Every link to a platform page uses `storefrontPath` and `localizeHref`, never a hand-written path. | `npx vitest run tests/unit/guards.test.ts -t "storefrontPath"` |
| 10 | Every WhatsApp link comes from `storeWhatsApp()` in `src/lib/whatsapp.ts`. No file writes a `wa.me` link. | `npx vitest run tests/unit/guards.test.ts -t "is reached one way"` |
| 11 | Colours come from colour schemes: every section has a `scheme` field, tokens derive from `--wc-color-*` on the SDK's marker class, and every brand value lives in `src/styles/tokens.css`. | `npx vitest run tests/unit/contract.test.ts -t "colour scheme"`, then `npx vitest run tests/unit/guards.test.ts -t "keeps every brand value in tokens.css"` and `-t "scheme marker"` |
| 12 | A photo a merchant picks is an `image` field, drawn from the store's media delivery (`src/lib/images.ts`). Never type a URL into it, and never hot-link a photo. | `npx vitest run tests/unit/contract.test.ts -t "never type an image URL"`, then `npx vitest run tests/unit/images.test.ts` |
| 13 | Layout uses logical properties. A physical left or right appears only in a rule that names one direction or the WhatsApp widget's side. | `npx vitest run tests/unit/guards.test.ts -t "logical properties"` |
| 14 | Browser behaviour binds through `bindEach` and `onEachPage` (`@wocart/theme/lifecycle`), so Studio's preview can swap a section. | `npx vitest run tests/unit/guards.test.ts -t "binds every behaviour through the SDK's lifecycle"` |
| 15 | Browser code never imports Zod, a schema or a server-only module, and takes only `/lifecycle` and `/messages` from `@wocart/theme`. | `npx vitest run tests/unit/guards.test.ts -t "the theme's browser code"` |
| 16 | The browser never decides a price, a fee, a discount or an order. The order form posts to the `placeOrder` action, which calls `executePlaceOrder`, and quotes come from `createQuoter`. | `npx vitest run tests/unit/guards.test.ts -t "binds every order form through the SDK's door"` |
| 17 | The theme writes nothing to the store's documents, settings or text. Its only routes are the shopper's API calls the browser makes, and Studio's revalidation. | `npx vitest run tests/unit/guards.test.ts -t "mounts a route file at every API path"`, then `npx vitest run tests/unit/studio.test.ts -t "answers only POST"` |
| 18 | A missing product, collection, category, page or landing page answers with `notFound(Astro)`, never cached. | `npx vitest run tests/unit/guards.test.ts -t "through the SDK's notFound"` |
| 19 | Every cached page carries the `pages` tag, so a publish shows at once. | `npx vitest run tests/unit/studio.test.ts -t "caches every composed route"` |
| 20 | The theme builds for Cloudflare Workers and for Vercel from the same code. Never remove a host or a feature. | `npx vitest run tests/unit/guards.test.ts -t "builds for Cloudflare Workers and for Vercel"`, then `npm run build` and `npm run build:vercel` |
| 21 | No design value is a literal in a stylesheet: sizes, line heights, letter-spacing, weights, colours, radii, shadows, borders, surfaces, filters, aspect ratios, motion and opacity are tokens in `src/styles/tokens.css`. Layout geometry stays in the stylesheets. | `npx vitest run tests/unit/design-values.test.ts -t "names every design value"` |
| 22 | A script reads every timing it runs from a motion token (`motionMs` in `src/lib/motion.ts`), except the behaviour timers the guard names. | `npx vitest run tests/unit/design-values.test.ts -t "reads every timing"` |
| 23 | An inline style carries data only (an index, a merchant's value), never a design number of its own. | `npx vitest run tests/unit/design-values.test.ts -t "keeps inline styles"` |
| 24 | Every motion token a script reads is defined in `tokens.css` with a value. | `npx vitest run tests/unit/design-values.test.ts -t "gives every motion value"` |
| 25 | A token that reads a colour of the colour scheme is defined in the `:root, .wc-scheme` block, never in the plain `:root` block. | `npx vitest run tests/unit/design-values.test.ts -t "keeps colour-dependent tokens"` |
| 26 | Done means `npm run check` (0 errors, 0 warnings), `npm test`, `npm run build` and `npm run build:vercel` pass, and you quote their output. | Run all four. |
| 27 | Every colour scheme keeps its text, headings and accents at WCAG AA (4.5:1) on its background, and its button words on its button. A light band takes dark ink. | `npx vitest run tests/unit/contrast.test.ts` |
| 28 | A person's name (a reviewer, a testimonial) carries `dir="auto"`, so a Latin name's full stop stays after it. | `npx vitest run tests/unit/rules.test.ts -t "own direction"` |
| 29 | The add-to-cart confirmation shows only when no cart drawer opens with it, so it never covers the drawer. | `npx vitest run tests/unit/rules.test.ts -t "drawer"` |
| 30 | A phone-width token is named `-narrow`, never `-phone`; a row of testimonials or reviews fills its row (`repeat(auto-fit, …)`). | `npx vitest run tests/unit/rules.test.ts -t "phone-width"`, then `-t "fills a row"` |

A new rule gets a guard test in `tests/unit/`, and you prove the guard by
breaking the code once and watching it fail.

## Stop and ask instead of going on when

- the export, field or option you need is not in the installed declarations;
- the only way forward is a deep import (`@wocart/*/dist/…`), copying SDK
  code into the theme, a `@ts-ignore`, or a cast that hides an SDK type error;
- a change would rename `THEME_KEY`, a section type, a field key or a shipped
  instance id, or remove a section, a field or a copy key merchants may have
  edited (that needs a new major version);
- a check fails and fixing it would mean changing the SDK;
- a design or a request asks the theme to state a fact about a store;
- a design asks for a feature the platform does not have (shopper accounts,
  a wishlist, card payments, a blog, a newsletter): leave it out and say so;
- you cannot run the checks. Say so, and never claim the work is done.
