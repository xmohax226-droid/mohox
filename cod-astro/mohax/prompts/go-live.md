# Go live: your store and this theme on your own account

Your AI coding agent puts a Wocart store online on your own Cloudflare
account (the dashboard and the storefront on Cloudflare or Vercel, as you
choose), with this theme as the storefront. Wocart's own setup guide for
agents does the work; it asks you only what it cannot know: your Cloudflare
account, your domain, and where your photos live.

## Copy this into your agent

```text
Read prompts/go-live.md in this theme and follow it.
My domain: example.com
```

You need a Cloudflare account with your domain on it, Node.js 22.12 or
newer, and git. Vercel is optional.

---

## For the agent: the brief

1. Find this theme's Wocart. A project made by `npm create wocart-theme`
   holds it: the theme is in `cod-astro/<name>/`, and Wocart is the folder two
   levels up (`../..`), with `.agents/skills/wocart-setup/`. A theme made with
   `--theme-only` has none: clone Wocart into a folder the developer keeps,
   beside this theme, never inside it and never into `~/.wocart/platform`
   (that copy belongs to `npm run store:setup`):

   ```sh
   git clone https://github.com/bighadj22/Wocart.git ../wocart
   ```

   If that folder already holds a Wocart the developer set up, use it.
2. Read that Wocart's `.agents/skills/wocart-setup/SKILL.md` and follow it
   from that folder. It is the current guide: it comes with the code it sets
   up.
3. **The storefront is this theme**, not Theme-00. Where the guide deploys
   the storefront, follow its "a theme of your own" steps with this theme's
   folder.
4. Finish with the guide's checks and hand-over.

Later updates follow that Wocart's `.agents/skills/wocart-update/SKILL.md`,
and then the theme is deployed again the same way.

The local store of `npm run setup` (or `npm run store:setup`) is only for
building the theme: its products, photos and keys are test data, and nothing
of it goes online.
