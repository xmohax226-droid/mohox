# Inputs and rights

## The brief

`design/brief.json` holds what the developer asked for:

```json
{ "url": "https://the-site.example/", "name": "Theme name", "rights": "design-only" }
```

- `url`: the site to recreate. A screenshot instead of a site: see "From an image" in `measure-the-design.md`.
- `name`: the theme's name, if the developer gave one; otherwise a neutral word for the look. Never the source's brand: `theme:next` refuses a theme key or package name that carries a word of the source's address, and the key is permanent once a store edits the theme.
- `rights`: `design-only` unless the developer said they own the site's photos and words; then `owner-content`.

Ask once, at the start, only for what you cannot take as a default, and say
in the report which defaults you took:

| Ask | Default |
| --- | --- |
| The site or image | None: there is no build without it |
| Whether the photos and words belong to the developer | No: `design-only` |
| The theme's name | A neutral word for the look, never the source's brand |
| Brand colours and font files | Measured from the site; open-licence fonts only |

## Rights

You may measure a site's design: layout, colours, type, spacing and motion.
You never copy its code.

- **The theme** (`src/`, `public/`) gets only code you wrote and values you measured. Never the source's CSS, scripts, fonts, logo, photos or words, whatever `rights` says.
- **The local store** is test data, and it holds the source's photos: download the product and section photos the source shows and load them with `npm run store:catalog` and `npm run store:photos`, so the comparison measures the design and not the pictures. They stay in `design/` and `.wocart/` (both git-ignored), never in the theme. With `design-only`, write the products' names and descriptions yourself (neutral, in the same spirit); with `owner-content`, the store may also use the site's words.
- **Brand and product names** of the source are not reused in the theme's copy, presets or documents.
- **A font** ships only under its own open licence, self-hosted, with its licence line in `public/fonts/OFL.txt`. A commercial font is replaced by the closest open one, and the report says so.

## The platform

Wocart sells cash on delivery in Algeria, in Arabic (right to left, the
default), French and English. It has no shopper accounts, no wishlist and no
card payment. A source feature the platform lacks is never faked: its band
gets a Wocart section in the source's look, and the report lists it
(`tokens-sections-content.md`, "When the source has what Wocart lacks"). Look
each one up with `wocart-docs` before you decide.
