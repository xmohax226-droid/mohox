# Mohax

A Wocart storefront theme: an Astro project for a store that sells cash on
delivery. It reads the store through
[`@wocart/storefront`](https://docs.wocart.store/sdk/storefront) and describes
itself to Wocart Studio through [`@wocart/theme`](https://docs.wocart.store/sdk/theme).
It is plain on purpose: its look is tokens, fonts and colour schemes, so it
takes any brand. It speaks Arabic (right to left, the default), French and English.

**Built on** `@wocart/storefront` 4.9.1 and `@wocart/theme` 4.5.0. **Needs** a
Wocart store on platform v9.0.0 or newer.

## Recreate a website as this theme

Give your AI coding agent [`prompts/kickoff.md`](prompts/kickoff.md) and the
address of a site you like: a Shopify store, a Framer site, any public site.
The agent measures it, runs a local store, rebuilds the look with this
theme's own code and compares the two until they match, at desktop and phone
widths, in Arabic, French and English. The file has the message to copy.

## Put it online

When the theme is ready, [`prompts/go-live.md`](prompts/go-live.md) has the
message that has your AI agent put a Wocart store online on your own
Cloudflare account, with this theme as its storefront (the dashboard and the
storefront on Cloudflare or Vercel).

## Requirements

- Node.js 22.12 or newer.
- A Wocart store to read. `npm run store:setup` runs one on your machine, on
  the open-source Wocart API (it needs git). Or use your own: a self-hosted
  Wocart or a Wocart Cloud store gives its API address and a store API key.
  Without a reachable store, every page renders as the SDK's unavailable
  store (`unavailableStoreConfig`): the layout and the words, with nothing to buy.

## First run

```sh
npm install
npm run store:setup     # a local Wocart store (API and dashboard) for this theme; writes .dev.vars
npm run dev             # http://localhost:4321
npm test
```

With your own store instead, copy `.dev.vars.example` to `.dev.vars` and set
`COD_SERVER_URL` and `STORE_API_KEY`.

## Environment variables

| Name | Required | Local value | In production |
| --- | --- | --- | --- |
| `COD_SERVER_URL` | yes | Set by `npm run store:setup` | The store's API address |
| `STORE_API_KEY` | yes | Set by `npm run store:setup` | A secret on your host |
| `WOCART_PREVIEW_KEY` | no | Set by `npm run setup` in a Wocart project | Studio's Ed25519 public key (a JWK on one line). Unset, `/wocart-preview` and `/wocart-revalidate` answer 404 |

Locally they go in `.dev.vars`, which is never committed. In production they
are the host's secrets. The API key stays on the server.

## Project map

```
src/
  theme/            what Studio reads
    theme.ts        the theme: pages, header and footer, settings, sections
    key.ts          the permanent theme key and the version
    sections/       one definition per section: fields, data (load), presets
    documents/      the layout each page starts with
    content/        every word a shopper reads, in ar, fr and en
    labels.ts       what Studio calls each page, section, field and option
    palette.ts      the starter's colours, written once
    settings.ts     store-wide settings and the default colour schemes
  components/       presentation; surface/ renders a page's sections
  pages/            thin routes, plus the manifest, preview and revalidate routes
  layouts/          StoreLayout.astro: the document head, header, footer, cart
  lib/              server-side glue; store.ts is the only SDK client
  scripts/          everything the browser runs
  styles/           tokens.css is the design system; one file per area
  middleware.ts     the store, the language, redirects and preview
  actions/          placing an order and looking one up, through the SDK
tests/unit/         contract, guards, design values, Studio, checkout, copy
scripts/wocart/     the local store, the design capture and match, QA and checks
prompts/kickoff.md  the message that has an AI agent recreate a website as this theme
.agents/skills/     two skills for coding agents (see below)
```

`design/` (what a design capture and comparison write) and `.wocart/` (the
local store) are created by the commands and never committed.

A new section is a definition in `src/theme/sections/`, a component in
`src/components/sections/`, its words in `src/theme/content/` and its editor
labels in `src/theme/labels.ts`. A new word is a copy key, never text in markup.

## The theme contract in five rules

1. **The theme key is permanent.** `THEME_KEY` names every merchant's saved
   edits. Renaming it after a store edits the theme loses them.
2. **Definitions are code; documents are data.** Sections and their fields are
   TypeScript; a page's starting layout is a JSON document.
3. **Sections read data only in `load`**, through `reads.get`, so a page reads
   each thing once.
4. **Every string is in `src/theme/content/`**, in every language, with each
   language's plural forms.
5. **Every cached page carries the `pages` tag** (the SDK's `PAGES_CACHE_TAG`),
   so a publish in Studio shows at once.

`AGENTS.md` has the full rules, and `npm test` enforces them.

## Skills

Two skills for coding agents live in `.agents/skills/`. `AGENTS.md` says when
to use each:

- **`wocart-theme-from-design`**: recreate a website, a Shopify or Framer
  store or a screenshot as this theme, and prove it matches. `npm run
  theme:next` drives it step by step until DONE.
- **`wocart-docs`**: where each SDK name, field and platform rule is defined,
  and the test that checks each rule.

## Make it your brand

Three places restyle the whole store:

1. **`src/styles/tokens.css`** holds every design value. Change a value there,
   and every stylesheet that uses it follows. `npm test` rejects a literal
   value anywhere else.
2. **The fonts** in `public/fonts/`: one Arabic and one Latin family, each
   limited to its script. A new file needs its `@font-face` rule at the top of
   `tokens.css`, its preload in `src/layouts/StoreLayout.astro`, and its licence
   line in `public/fonts/OFL.txt`. A test checks all three.
3. **The starter's colours** in `src/theme/palette.ts`, which the default colour
   schemes in `src/theme/settings.ts` use: what a store starts with before the
   merchant picks colours in Studio.
4. **Section photos** in `src/assets/sections/` (`hero-1.jpg`, `image-banner.jpg`…):
   a section uses its file when the store has not picked a photo for it.
   `src/assets/sections/README.md` lists the names. Ship only photos you may.

Keep four things while restyling: colours through tokens (merchants recolour
sections with schemes), text readable on its band (`contrast.test.ts` checks
every scheme at WCAG AA), logical properties (`margin-inline-start`, never
`left`) for right to left, and every `name` and `data-*` attribute that the
order form and the scripts use.

## Commands

```sh
npm run dev           # the dev server, against the store in .dev.vars
npm run check         # astro check: 0 errors, 0 warnings
npm test              # the contract, guard, design-value, contrast, rules, Studio, checkout and copy tests; no network
npm run build         # the Cloudflare Workers build (dist/)
npm run preview       # the Cloudflare build, served locally by Wrangler
npm run build:vercel  # the Vercel build (.vercel/output/)

npm run store:setup   # a local Wocart store for this theme, running, .dev.vars set
npm run store:catalog -- design/catalog.json   # products, photos, collections, reviews
npm run store:photos  # photos for the sections of the local store's pages
npm run store:start   # also store:stop and store:status
npm run design:capture -- https://example.com  # measure a website's pages
npm run design:compare -- home                 # how closely a page matches it
npm run theme:qa      # overflow, images, keys, console errors, contrast; ar, fr, en
npm run theme:verify  # check, test, build and build:vercel, recorded
npm run theme:next    # the next step until the theme is finished
```

## Deploying

**Cloudflare Workers.** `npm run build`, then `npx wrangler deploy`.
`wrangler.jsonc` holds the Worker's mechanics only: add your own routes or a
custom domain, and set each variable with `npx wrangler secret put <NAME>`.

**Vercel.** `npm run build:vercel` writes `.vercel/output/`. Deploy it with the
Vercel CLI (`vercel deploy --prebuilt`, from a project linked to Vercel). The
CLI is not one of this project's dependencies. Set the variables in the
project's environment variables.

Each page route that can be cached has a rule and tags in `astro.config.mjs`
(`routeRules`), served by the host's cache provider. Every one carries the
`pages` tag. With `WOCART_PREVIEW_KEY` set, a signed request from the platform
to `/wocart-revalidate` drops that tag, so a publish in Studio shows at once.
Without it, a page refreshes when its cache rule lets it.

## Studio

"Studio-ready" means Wocart Studio can read the manifest (`/wocart-theme.json`,
built with the site), frame a draft at `/wocart-preview`, and refresh the store
after a publish through `/wocart-revalidate`. `npm test` checks those three the
way Studio uses them, with real Ed25519 keys (`tests/unit/studio.test.ts`).

The editability tests (`tests/unit/editability.test.ts`) check the rest of what
Studio shows: each field reaches its component, every section starts from a
preset, and every preset renders for a shopper and in the editor's preview.

In a project made by `npm create wocart-theme`, the local store starts with
Studio: open **Design** in its dashboard while `npm run dev` runs, and it
edits this theme, previews it and publishes to it. `npm run setup` gives the
store and the theme their preview keys and sets the store's address to
`localhost:4321`.

Every page renders the document and settings the store has saved for this
theme's key. When it has none, it renders the theme's defaults in
`src/theme/documents/` and `src/theme/settings.ts`.

## Upgrading

Update `@wocart/storefront` and `@wocart/theme` together, to the versions a
release pairs, as exact versions. Each package's `CHANGELOG.md`
(`node_modules/@wocart/*/CHANGELOG.md`) says which platform it needs and what a
theme changes in its "Theme migration" section. Then run `npm run check`,
`npm test` and `npm run build`.

A theme release that removes a section, a field or a copy key merchants may have
edited is a new major version (`THEME_VERSION` and `package.json`).

## Links

The documentation is written from the SDKs and around this starter. The
installed declarations (`node_modules/@wocart/*/dist/*.d.ts`) are the final word
on every name and type.

- This starter, file by file: https://docs.wocart.store/sdk/theme/project
- Make it your own: https://docs.wocart.store/sdk/theme/customize
- Theme SDK: https://docs.wocart.store/sdk/theme
- Storefront SDK: https://docs.wocart.store/sdk/storefront
