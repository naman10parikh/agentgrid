---
paths:
  - "**/*.tsx"
  - "**/*.jsx"
  - "**/*.css"
---

# Product interfaces

This is for product screens. A brain, plan or report made for a person to read follows `reading-pages.md` instead.

## House style

The brand file (BRAND.md or identity/BRAND.md) decides fonts and colours where it exists. These are the defaults for what it leaves open.

- Warm black (#141312) backgrounds, not pure black (#000) or near-black (#09090b). Dark by default.
- One accent colour. Never the old purple (#6b21a8, #581c87, #8B5CF6), and no purple or pink gradients.
- Instrument Serif for display and headings, Poppins for body. Never one sans for everything.
- Tokens are CSS variables. With Tailwind 4 or later they go in `@theme`, not in a config file.
- Asymmetric layouts, such as a 3+2 bento split. No uniform card grids.
- Start from shadcn/ui, then raise it.
- Lucide icons. Phosphor only where icon weight carries meaning.
- Generated or curated images, never stock photos.
- Tool calls show as cards that move from loading to active to done, not as plain text badges.

## Motion

- Animate only where motion explains, confirms or guides. Only `transform` and `opacity`.
- Feedback to a click: under 300ms, ease-out. Page and hero moves: 200 to 500ms.
- Use the lowest layer that works: CSS, Lenis, GSAP ScrollTrigger, Motion, Rive, Three.js.
- Respect `prefers-reduced-motion`.

## Never

- Emoji as working icons.
- Pure white text on dark. Use zinc-100 or zinc-200.
- A spinner that does not say what is loading. Write "Searching restaurants...", for example.
- A modal for an inline action. Use an inline card, a toast or a slide-up.
- Grey boxes as placeholders. Use a gradient or an icon.

## Check before handing over

- Focus is visible when you move by keyboard. Clickable things have `cursor-pointer`.
- Touch targets are at least 44px on a phone. No text under 11px.
- No sideways scroll at 390px wide.
- Loading, empty and error states exist and read well.

A new page, brand or design system: use the `design-systems` skill if this repository has it.
