# Layout, right to left and phones

Arabic is the default language, so every section is checked right to left. Layout uses logical properties (`inset-inline-start`, `margin-inline-end`), so Arabic mirrors without extra rules. A physical left or right appears only in a rule that names one direction, or the WhatsApp widget's side.

## Patterns that came from real layouts that broke

- **A split (photo beside text)** is a two-column grid with the photo first. The browser mirrors it. Never place a photo under text with absolute positioning: in one direction the text lands on the photo's busy part.
- **Text on a photo** sits in its own panel with a background. Text never sits directly on a photo.
- **Optional blocks in a grid.** A grid with a fixed count of tracks leaves an empty track at one edge when a block is missing. Lay out only the blocks that render, or let the tracks repeat to fit.
- **A grid that replaces a flex row** must set its own `justify-content`. Flex's `space-between` pins a single grid track to the start edge.
- **Decorative corners and quotes** use `inset-inline-end`, so they mirror.
- **Names keep their own direction.** A Latin name in an Arabic card takes the card's direction, and its full stop jumps to the start (`.Nadia K`). Every name and free text carries `dir="auto"`. Run `npx vitest run tests/unit/rules.test.ts -t "own direction"`.
- **Card rows fill their row.** A grid of cards uses `repeat(auto-fit, minmax(min(100%, 340px), 1fr))`, not a fixed count of columns. A fixed count leaves an empty column beside the last card. Six cards make two even rows of three.
- **Text on a band is readable.** Every scheme keeps its text at WCAG AA (4.5:1) on its own band, and its button words on its button. A light band takes dark ink: white words on sand measured 2.3:1, and a page can pass its tests and still fail this. Run `npx vitest run tests/unit/contrast.test.ts`, which names each pair.
- **A word on a soft band takes the accent's text colour**, not the accent itself: the accent is tuned for fills, and it can fall below 4.5:1 on a pale background. Use `--accent-text`.
- **Overlays never stack.** An add-to-cart confirmation shows only when no drawer opens with it, or it covers the drawer's first line on a phone. Run `npx vitest run tests/unit/rules.test.ts -t "drawer"`.
- **The brand stays on one line** in the phone header: `white-space: nowrap` and the `-narrow` brand size. Two lines push the icons out of their row.
- **Quantity sits beside the order button** when a product has no offer tiers, inside the order form. A quantity above the form is a second control for the same value.
- **Icons match.** Accordions either all carry an icon or none does. One lone icon reads as a missed setting.
- **Directional icons** carry the `icon-directional` class.
- **Numbers and phone numbers** stay left to right: wrap them in `dir="ltr"`.
- **Arabic is never letter-spaced.** The `[dir="rtl"]` block resets tracking and sizes it on its own.

## The phone layer

Write the phone layer last, in one `@media (max-width: 759px)` block:

- **Hero:** nearly full height; the words at the foot over a fade of the band's colour; a full-width button.
- **Swipe rows** for side-by-side content: one row that scrolls and snaps, bleeds to the screen's edge, and mirrors in Arabic.
- **Product grids** stay two columns. **Icon rows** become 2 × 2. **Primary buttons** span the width. **Tap targets** are at least 40 px.
- **Header:** the brand stays on one line (`white-space: nowrap`, the `-narrow` brand size); the icons keep their row.
- **Overlays:** a confirmation or toast never covers an open drawer, a sticky purchase bar or a form field.
- **Galleries:** a product's thumbnails stay on a phone, beside the photo or under it, as the merchant sets them. Only the arrows are hidden. Run `npx vitest run tests/unit/rules.test.ts -t "phone gallery"`.
- **Pickers:** on a touch screen, a long list (the wilayas, for example) opens as a themed list, not the phone's own wheel. The native select stays in the form, hidden, and the script reads and changes it. Run `npx vitest run tests/unit/checkout.test.ts -t "themed list"`.

Right to left, check every new section against these patterns.
