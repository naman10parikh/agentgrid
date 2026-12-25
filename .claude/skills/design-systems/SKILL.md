---
name: design-systems
description: The full design process - brief, direction, type, colour, components, audit. Use when designing or reviewing a page, brand or design system, not for small CSS fixes.
---

# Design systems

For repositories with a user interface. The aim is agency-level work with a clear point of view for one named user. A brain, plan or report made for a person to read follows `.claude/rules/reading-pages.md`, not this process.

The brand file (BRAND.md or identity/BRAND.md) and `.claude/rules/design.md` win over this process and its files. The files named below are in `archive/2026-12-25-lean-harness/claude/skills/design-systems/`. Open only the ones the step needs.

## 1. Brief

No brief, no design. Answer these from the request, the repository and research. `discovery/brief-template.md` has the form.

- **User:** one named person, with age, role, company and daily frustration. "Marcus, 42, portfolio manager at a mid-size hedge fund", not "finance professionals".
- **Market:** upper end, middle or mass.
- **Goal:** the one action this page is for.
- **Feeling:** what the user feels in the first three seconds.
- **Taste:** three products this person already loves.
- **Voice:** three words.
- **Rivals:** three, and how we differ from each.

If an answer is missing, make the best call from the evidence, say it is an assumption, and go on. Ask only for a business decision.

## 2. Order of reading

For each section, write what the eye meets first, second and third. At most three levels. Size, weight, colour and space must tell the same story. See `knowledge/info-hierarchy.md`.

## 3. Direction

Read `knowledge/visual-directions.md` and the matching file in `verticals/`. Pick one direction and say why. Do not blend two.

## 4. One component first

Choose the part that carries the page: social proof for a business buyer, code for a developer, the headline and button for a consumer, the data table for finance. Finish it completely, with default, hover, active, focus, disabled, loading, error and empty states, on phone and desktop. See `knowledge/dfs-methodology.md` and `knowledge/micro-details.md`.

Write down each value you settle and the reason, and use the same values for the rest. If the finished page shows that an early choice was wrong, change it.

## 5. Values

Pick one value from each range.

| Level   | Size    | Weight  | Tracking | Line height |
| ------- | ------- | ------- | -------- | ----------- |
| display | 56-72px | 400-500 | -0.03em  | 1.05-1.1    |
| h1      | 40-48px | 500-600 | -0.025em | 1.1-1.15    |
| h2      | 30-36px | 500-600 | -0.02em  | 1.15-1.2    |
| h3      | 24-28px | 500-600 | -0.01em  | 1.2-1.25    |
| body    | 16px    | 400     | 0        | 1.5-1.6     |
| small   | 14px    | 400     | 0.01em   | 1.5         |
| caption | 12px    | 400-500 | 0.02em   | 1.4         |
| label   | 12px    | 500-600 | 0.04em   | 1.3         |
| code    | 14-15px | 400     | 0        | 1.6         |

- Colour is written in OKLCH, with an 11-step scale from one brand hue. One brand moment per page, and at most three brand-coloured elements in view. Green is kept for success.
- Space on a 4px base. Text at `max-w-2xl`, grids at `max-w-5xl`, layout at `max-w-7xl`.
- One radius scale. Outer radius equals inner radius plus padding. Shadows in layers.
- `text-wrap: balance` on headings, `tabular-nums` on numbers.

## 6. The page

A landing page moves through recognition, awe, trust, continuity, conviction, action. Cut a section that repeats the hero or has nothing to show. Never invent the data. See `knowledge/page-composition.md`.

## 7. Audit

Look at screenshots at 390 and 1280 wide. Then score with `council/scoring-rubric.md`: 12 dimensions, each pass or fail with the measurement. Ship at 10 or more passes and no red flag. Fix each fail, or say why it stays. Also check:

- every async action shows what is loading, and errors read like plain words
- Enter submits, Escape closes, and there is no dead end
- nothing appears twice, and empty states say what to do next
- text contrast of at least 4.5:1, every button has a name, every input has a label

## Where the older files disagree

- Tokens are CSS variables, in `@theme` for Tailwind 4. The rubric's TypeScript token files are not required.
- Motion needs a purpose. Not every section moves. Feedback uses ease-out.
- Lucide by default. Phosphor only where icon weight carries meaning.
- Browser checks use the `playwright-cli` skill, not a browser MCP server.

## Reference

- `knowledge/`: typography-systems, color-theory, oklch-color-system, layout-patterns, visual-minimalism, animation-philosophy, scroll-interactions-2026, ux-principles, anti-patterns, frontend-bible-2026 (long; for a new page or brand)
- `pipelines/`: landing-page, component-design, brand-generation, logo-svg, wireframe
- `verticals/`: fintech, health, creative, devtools, consumer, enterprise, education, ecommerce
- `council/personas.md`, `council/iteration-protocol.md`, `discovery/leading-questions.md`, `templates/design-brief.template.md`
