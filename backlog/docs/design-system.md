---
id: doc-6
title: "Design system"
type: guide
---

The shared look of the portfolio, the tool sites (Snap Carousel, No Thanks, Core Blocks Enhancer, Restyle for Twitch) and the stream overlay. Backlog Hub and macOS Start Menu keep their own design: they are apps, not web tools. Lives in `design-system/`, published at `https://corentingautier.dev/design-system/`, with a demo page there (`design-system/index.html`).

## Files

| File | What |
| --- | --- |
| `ds.css` | Tokens, base, grid and components, in cascade layers `ds.tokens`, `ds.base`, `ds.components` |
| `lines.js` | ES module that draws the line art into empty SVGs on import; `draw(root)` redraws a subtree |
| `sign-wordpress.js` | The official WordPress W and its offsets, loaded by `lines.js` only when a page shows that sign |
| `tools/sign-wordpress.py` | Rebuilds `sign-wordpress.js` (usage in its header) |
| `tools/figcraft/build.sh` | Rebuilds the FigCraft mockup `design/portfolio.figcraft` from the site itself: a Design system page (colour variables bound to every layer, text styles, signs, hero drawings, components) and a Portfolio page at 1440 and 390, as editable layers. Run it after a design change. `design/` is gitignored. |

The build minifies them into `dist/design-system/`; `tools/` is not published.

## Use

```html
<link rel="stylesheet" href="https://corentingautier.dev/design-system/ds.css">
<link rel="stylesheet" href="site.css">
<script type="module" src="https://corentingautier.dev/design-system/lines.js"></script>
```

- A site's own CSS is unlayered, so it beats the system without specificity: override tokens on `:root`, restyle any component.
- Same origin for every site: the files are cached once.
- Dark only. Fonts are the system's: nothing downloaded.

## Rules

- One 12-column `[grid]`, content capped at `--page` (84rem); `[grid="band"]` for a full-width background.
- Secondary content sits on the column 7 axis: menu, section intros, row texts, the second card.
- `.sec-head`, `.rows`, `.cards`, `.split` reuse the parent grid's columns (subgrid).
- Titles (`h1`) in one typeface, the sans; the marked word is the only emphasis. The serif is for section titles.
- Five type sizes (`--t-display`, `--t-title`, `--t-card`, `--t-body`, `--t-small`) plus 12 px mono (`[tag]`). Section titles (`[section-title]`) in the serif italic.
- Keywords are `.chips` (framed mono capitals), never plain mono text.
- One accent element per drawing; the marked word `[mark]` (lime, in a thin lime frame like a design-tool selection) for one word per page at most.

## Utilities and components

A site's own CSS holds only what no other site has: before adding a rule, check `ds.css` for the component or attribute that already does it.

Utilities are attributes, components are classes, so the markup stays short: `<section class="tools" grid="band" section band>`, `<ul class="chips" flex="wrap">`, `<p muted small>`, `<span accent>`. Above all for the layout CSS repeated across components (flex, wrap, alignment).

| Attribute | Effect |
| --- | --- |
| `flex`, `flex="inline wrap center column"` | flex layout, tokens combined; the `gap` stays in the component's class |
| `grid`, `grid="band"` | 12-column grid capped at `--page`; `band` runs full width |
| `section` | section padding |
| `band` | one tone lighter background |
| `display`, `title`, `section-title`, `subtitle` | type styles |
| `tag` | 12 px mono label |
| `mark` | the marked word, lime in a thin frame |
| `accent`, `muted`, `small` | lime, muted colour, 15 px |
| `chip` | one keyword in the chip style (a button, a label, an output); with `accent`, a lime border |
| `numbered` | on `main`: each section title gets 01, 02… above it |

## Components

`.site-header` (`.wordmark`, `.nav`, `.site-header__end`), `.sec-head`, `.voice-design`, `.voice-code` (kept as classes: the stream overlay builds them), `.chips`, `.cta`, `.button` (`--ghost`), `.links`, `.rows` (`.row__head`, `.row__title`, `.row__body`, `.row__year`), `.cards` (`.card__media`, `.card__title`), `.list`, `.facts`, `.split`, `.prose`, `.frame`, `.rule`, `.hero` (`__kicker`, `__title`, `__facts`, `__text`, `__waves`), `.actions`, `.index` (a list, or a nav holding one), `.steps`, `.note`, `.support` (the Ko-fi band, right after the hero: `.support__lead` with `.support__cup` and a `.subtitle`, `.support__body` with the text and a `.button`), `.site-footer`, `.skip-link`, `.visually-hidden`.

## Line art

`data-waves` (a hero's drawing, `class="hero__waves"`, placed right after the `h1`: stacked waves for the portfolio, `data-waves="noise"` Restyle for Twitch, `"cookie"` No Thanks, `"blocks"` Core Blocks Enhancer, `"snap"` Snap Carousel (lines snapping step by step); behind the title on the right on desktop, a band under it on phones), `data-rule` (section separator, add `class="rule"`), `data-rings` (arcs from the bottom edge), `data-sign="…"` (64 px sign: design, wordpress, hexagon, phone, leaf, sun, ripple, triangle, diamond).
