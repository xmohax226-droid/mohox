# Kickoff: recreate a website as a Wocart theme

Give your AI coding agent the address of a site you like (a Shopify store or
a Shopify theme's page, a Framer site, any public website) and it rebuilds the
look as a Wocart theme: measured from the site, written with this theme's own
code, run on a local Wocart store filled with the site's products and photos
as test data, and compared with the site until it matches.

## Copy one of these into your agent

**No theme yet.** In an empty folder:

```text
Create a Wocart project with `npm create wocart-theme@latest my-theme -- --yes`,
run `npm run setup` in the my-theme folder, then open my-theme/cod-astro/my-theme,
read prompts/kickoff.md there and follow it.
Site to recreate: https://example.com
Rights: design only (I do not own the site's photos or words).
```

**Inside this theme already:**

```text
Read prompts/kickoff.md and follow it.
Site to recreate: https://example.com
Rights: design only (I do not own the site's photos or words).
```

Replace the address, and `my-theme` (all three times) with your theme's name: a word of your
own, never the site's brand (it becomes the theme's permanent key). If the photos and words are yours, write
`Rights: I own the site's photos and words.` instead. A screenshot works too:
put it in the project and name its path instead of a site.

You need Node.js 22.12 or newer and git. Windows, macOS and Linux all work.
The first run downloads Wocart and installs it (a few minutes, once).

---

## For the agent: the brief

You recreate the site named in the message as this Wocart theme, and you work
until it is finished. You are the one who figures things out: read, measure,
try, measure again.

1. Read `AGENTS.md`, then `.agents/skills/wocart-theme-from-design/SKILL.md`.
2. Write `design/brief.json` from the message: the site's address as `url`
   (or a screenshot's path as `image`), a `name` for the theme (the one the
   message gives, or a neutral word for the look, never the site's brand),
   and `rights`: `"design-only"`, or `"owner-content"` only when the message
   says the photos and words are the developer's.
3. Run `npm run theme:next`. Do exactly the step it prints, reading the
   reference it names, commit the theme, and run it again.
4. **Do not stop until `npm run theme:next` prints DONE.** A step is done
   when `theme:next` stops asking for it, not when you think it is. When a
   score stops rising, change your approach (the skill's "When you are
   stuck"), never the target.
5. Then give the developer `design/REPORT.md`.

Rules for the whole run, with the reasons in the skill:

- The local store holds the site's products and photos as test data, so the comparison is fair. The theme itself (`src/`, `public/`) never holds the site's code, fonts, photos, logo or words.
- Use the published `@wocart/storefront` and `@wocart/theme`; look every name up with the `wocart-docs` skill.
- The theme is a complete Wocart store for cash on delivery. Where the site has something Wocart lacks (accounts, a newsletter, a blog), create a Wocart section in its place with the site's look, so no page has a gap. The SDKs provide every Wocart feature: look in `wocart-docs` for what a band can use before you build it.
- Design it: the site's own hero, header and footer, and a section built for each band of photos and words, each editable by the merchant (words in the page's document in three languages, photos as fields). Products and collections fill only the bands where the site lists them. The order form and the product gallery may take the site's look; their behaviour stays the SDK's.
- Fix a failing check at its cause; never weaken, skip or delete a test, a guard or a target.
- Stop and ask only when a rule cannot be kept or the site cannot be reached.
