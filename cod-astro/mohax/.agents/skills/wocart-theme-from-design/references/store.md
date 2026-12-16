# A local store

The theme reads a real Wocart store. This project runs one on your machine,
on the open-source Wocart API, with its merchant dashboard, and with its own
database, photos, keys and dashboard sign-in in a folder of your home,
outside the project (`~/.wocart/stores/<project>-<id>/`, readable by you
alone; `npm run store:setup` prints it). Nothing of it can be committed.

## Set it up

```sh
npm run store:setup
```

It needs Node.js 22.12 or newer and git. It finds Wocart, in this order:

1. `--platform <dir>` or the `WOCART_PLATFORM` variable: a Wocart checkout;
2. the Wocart this theme sits in: a project made by `npm create wocart-theme` (the theme in `cod-astro/<name>/`), or the Wocart repository. There `npm run store:setup` runs the project's own `npm run setup` at its root, which installs Wocart and every theme, creates the store, starts it, and points each theme at it; `store:start`, `store:stop` and `store:status` are the root's too;
3. otherwise a copy of https://github.com/bighadj22/Wocart (or the git address in `WOCART_REPOSITORY`, for a fork) in `~/.wocart/platform`. The first run downloads it and installs the API's and dashboard's dependencies (a few minutes); each later run updates it (`git pull`) and installs again only when its dependencies changed.

Then it creates the store (menus, collections, legal pages, delivery prices
and an admin), starts its API and its dashboard on free ports in the
background, publishes Arabic, French and English, and writes `COD_SERVER_URL`
and `STORE_API_KEY` into `.dev.vars`. An existing `.dev.vars` that pointed
elsewhere is kept as `.dev.vars.before-local-store`. Running it again keeps
the store's data and keys.

- **Studio**: in a Wocart project (2), the store starts with Studio, the theme editor. **Design** in the dashboard edits this theme as `npm run dev` serves it (http://localhost:4321): its sections, settings and text, with a preview, then **Publish**. Use it to check that every section is editable.
- **The dashboard**: its address is printed (and in the store folder's `store.json` as `dashboardUrl`). Sign in with the admin's email and password from that file to see the products, orders and settings as a merchant does.
- `npm run store:status` says whether both answer; `npm run store:start` brings them back after a restart; `npm run store:stop` stops them. Their logs are `api.log` and `dashboard.log` in the store folder. To remove the store, run `npm run store:stop` and delete that folder.
- Restart `npm run dev` after `store:setup`, so the theme reads the new `.dev.vars`.

A checkout given with `--platform` must have its dependencies installed
(`npm ci` at its root) and be recent enough to have
`cod-server/scripts/theme-store.mjs`; the command says so when it is not.

## Fill it with the source's products

Write `design/catalog.json` with products that fit the design: the same
kind of products, as many as the source's grids show, the collections its
pages name, prices in whole dinars. The format is at the top of
`scripts/wocart/catalog.mjs`.

```sh
npm run store:catalog -- design/catalog.json
```

- **Photos: the source's own**, as test data. Take their addresses from `design/pages/*/desktop.json` (`images`) or the product pages, and put them in `photos` (an `https://` address is downloaded by the command). A photo the store refuses (AVIF, over 10 MB) is skipped with its reason: use the same photo's JPEG or PNG address.
- **At least 6 products with photos** and **one with reviews**. `theme:next` checks it.
- **Names and descriptions in ar, fr and en.** With `rights: design-only`, write them yourself; never the source's brand or product names.
- **Options**: sizes or colours as `options`; each combination becomes a variant with the product's price and stock.
- **Collections**: the handles the home page's sections name (`new-arrivals`, `best-sellers`…); a product listed in a collection is added to it, also when the product was already in the store.

A product whose handle the store already has is kept, so add to the file and
run it again. A product that fails halfway is removed, and the command says why.

## Give the sections their photos

The source's hero, banners and feature blocks show photos that are not
products. Download those too, and name them per section in
`design/section-photos.json` (the format is at the top of
`scripts/wocart/photos.mjs`):

```json
{ "home": [
  { "section": "hero", "item": "slide-welcome", "photo": "https://…/hero.jpg" },
  { "section": "story", "photo": "design/photos/story.jpg" }
] }
```

```sh
npm run store:photos
```

`section` and `item` are the ids in `src/theme/documents/<page>.json`. The
command puts the photos into the local store's copy of each page, as a
merchant would pick them, for this theme only. The store's copy is built from
the theme's current default document. Only the pages named in
`design/section-photos.json` get a store copy; every other page shows the
theme's default document as it is. **After you change the default document of
a page that has a store copy, run `npm run store:photos` again**:
`design:compare` refuses to measure a page whose store copy is older than the
theme's document. When the design's sections show no photos of their own,
write `{}`.

## When it fails

| It says | Do |
| --- | --- |
| Node.js 22.12 or newer is needed | Install Node.js from https://nodejs.org |
| git is needed | Install git from https://git-scm.com |
| `git clone` failed | Check the connection; behind a proxy, clone it yourself and pass `--platform <dir>` |
| The checkout has no dependencies installed | `npm ci` at that checkout's root |
| The store's API or the dashboard did not answer | Read the log it prints; `npm run store:setup` again |
| `.dev.vars` does not point at the local store | `npm run store:setup`, then restart `npm run dev` |
| A photo is refused | JPEG, PNG, WebP or GIF, under 10 MB |
| No section with id … | Use an id from `src/theme/documents/<page>.json`; the command lists them |
