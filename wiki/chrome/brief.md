[Aura wiki](../index.md) · [Chrome overview](overview.md)

> **Note.** This is the record from when the kit was first built. The demo folder `demo/` has
> since become `site/`, and `SearchPalette` is now `SearchField`. Where this file disagrees with
> [Chrome overview](overview.md) or the code, those win.

# Brief: Liquid Glass chrome for a live component gallery

You're building the **chrome** for a design-system gallery website: the header, site search,
toggles, carousel controls, inspect panel, bento tiles and other surfaces that frame the content.
You won't have access to the gallery's source, its design system or its data, and you don't need
them. You'll build a self-contained kit that gets dropped into the gallery later. Everything you
need to make it fit is in this brief: the stack, the token contract, the DOM hooks and the
constraints.

Work in small steps and show screenshots often. Visual quality is the point.

---

## 1. What the gallery is

- A static website that shows a UI component library **live**. Each component has its own
  "room". A room is a full-viewport stage: on the **start side**, the component's name with its
  variant name huge beneath it, a one-line caption and a pager. On the **end side**, a **phone**
  (a device frame drawn in CSS) running the live component in a realistic screen. Each variant is
  one slide of a horizontal carousel. Only the phone slides; the words crossfade.
- Live renders are **Flutter Web views** (WebGL canvases) mounted into sized `<div>` hosts. One
  engine drives every view on the page.
- **Inspect mode** ("Redlines" toggle): the words dissolve, and a **loupe panel** forms on the
  start side. It shows a magnified live render of the component with measurement annotations and a
  spec list. A thin leader line runs from the component on the phone to the loupe.
- Below the fold: a **bento grid** of tiles. Each tile holds a live render of a less important
  variant, with a short label.
- There's a **light and a dark theme**. The dark room is a near-black, quiet space with a faint
  particle "dust" field. The light room is a bright, quiet studio.
- Navigation is search-first: a **search palette** opens from anywhere.

### Design direction (from the product owner, verbatim intent)

- **Apple aesthetic. Liquid Glass for surfaces** (iOS 26 / macOS 26 era): translucent material
  that refracts and blurs what's behind it, a specular rim lit from one point, capsule shapes,
  concentric radii, controls floating above content, and minimal chrome.
- **No gradients. None.** No `linear-gradient`, `radial-gradient` or `conic-gradient`, and no
  gradient fills or strokes in SVG. Get depth from flat translucent tints, blur, inset and outer
  shadows, and 1px rims. (An SVG displacement map used *only* to bend the backdrop is fine, as long
  as nothing on screen reads as a gradient.)
- **Smooth animation and transitions are welcome**, and particles too. **Nothing gimmicky.** No
  bounce for its own sake, no shimmer loaders, no autoplay.
- **Refined, not a kitchen sink.** Visuals lead and words support. Fewer controls, better made.
- **Copy:** plain speech, terse, contractions, one reader. Placeholder copy in your demo should
  follow that too ("Search components", "Nothing matches “toggle”.").

---

## 2. Stack you must target

| Thing | Version / rule |
| --- | --- |
| Node | ≥ 22.23 |
| Astro | **7.4.x**, `output: 'static'`, `build.format: 'directory'` |
| TypeScript | 6.x, `astro/tsconfigs/strict`, must pass `astro check` (`@astrojs/check` 0.9.x) |
| Routing | Astro `<ClientRouter />` (view transitions). Pages swap client-side, and the engine must survive navigation. |
| CSS | Plain CSS with custom properties. **No Tailwind, no CSS-in-JS, no preprocessors.** |
| JS | Vanilla TS modules. **No runtime dependencies** beyond `astro`. No UI frameworks. |
| Icons | Inline SVG you draw yourself: 16 or 20 viewBox, 1.5px stroke, round caps and joins, `currentColor`. No icon packages. |
| Fonts | None bundled. Use `var(--chrome-font)` only. |
| Network | No CDNs, analytics, external images or webfonts. Nothing fetched at runtime. |
| Browsers | Latest Chrome and Edge, Safari 18+, latest Firefox. Desktop first, but phone widths must work. |

### Hosting constraint (important)

The site is served from a **sub-path on object storage that serves exact keys only**: no directory
index and no rewrites. So:

- **Never hard-code a URL** in a component. Every link comes in as a prop (`href`, `homeHref`,
  `searchHref`, an item's `href`). The host app builds them, and they end in `index.html` in
  production.
- No `fetch('/…')` and no root-relative asset paths. Inline your SVGs.
- Navigate in code with `navigate(href)` from `astro:transitions/client`, **never**
  `location.href = …` (a full reload kills the live engine).

### ClientRouter rules

- Component `<script>`s are bundled and run **once per visit**, not once per page. Bind
  page-specific behavior on `document.addEventListener('astro:page-load', init)`, and tear down
  on `astro:before-swap` (use an `AbortController` for listeners).
- The **header persists** across navigations (`transition:persist="masthead"`), so its listeners
  bind once and must survive swaps.
- The header has `view-transition-name: masthead`. The theme switch runs a page-wide view
  transition (a circular reveal), and during it `:root` carries the class `is-theming`. Your
  chrome must not run its own color transitions while `:root.is-theming` is present.

---

## 3. The token contract (the seam back into the gallery)

Your components may read **only** these custom properties, plus any `--glass-*` / `--chrome-*`
variables you derive from them. **No literal colors, sizes or durations in component CSS.**

Put placeholder values in `tokens/chrome.placeholder.css`. The gallery replaces that file with an
adapter that maps each name to its real design tokens, so **don't add, rename or remove names**
without listing the change in [Chrome contract](contract.md).

Theme switching works through attributes on `<html>`: `data-theme="light" | "dark"`. Define dark
values under `:root[data-theme='dark']`.

```css
/* tokens/chrome.placeholder.css — placeholder values only. Replace freely to test. */
:root {
  /* Color */
  --chrome-surface: #f3f3f4;        /* the room / page background */
  --chrome-surface-raised: #ffffff; /* opaque sheets and cards; also the reduced-transparency fallback */
  --chrome-surface-sunken: #ebebed; /* wells, inputs, quiet tiles */
  --chrome-ink: #141518;            /* primary text and icons */
  --chrome-ink-2: #43464e;          /* secondary text */
  --chrome-ink-3: #6e727b;          /* tertiary text, placeholders, kbd */
  --chrome-line: #dcdde1;           /* hairlines */
  --chrome-line-strong: #c3c5cb;    /* control borders */
  --chrome-accent: #2f6fed;         /* focus rings, links, selection */
  --chrome-accent-soft: #e6eefe;    /* selection background */
  --chrome-alert: #e5484d;          /* redline / measurement color; "Redlines" on-state */
  --chrome-on-inverse: #ffffff;     /* pure light: rims, specular highlights */
  --chrome-scrim: #141518;          /* base for modal backdrops (use with alpha) */
  --chrome-shadow: #0b0c10;         /* base for shadows (use with alpha) */

  /* Type */
  --chrome-font: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --chrome-font-mono: ui-monospace, 'SF Mono', Menlo, monospace;
  --chrome-text-xs: 11px;  /* kickers, kbd, meta */
  --chrome-text-sm: 13px;  /* controls */
  --chrome-text-md: 15px;  /* body, list rows */
  --chrome-text-lg: 20px;  /* captions, palette input on phones */
  --chrome-text-xl: 28px;  /* palette input on desktop */

  /* Spacing: 4-pt scale */
  --chrome-space-1: 4px;  --chrome-space-2: 8px;  --chrome-space-3: 12px;
  --chrome-space-4: 16px; --chrome-space-5: 20px; --chrome-space-6: 24px;
  --chrome-space-7: 32px; --chrome-space-8: 40px; --chrome-space-9: 56px;

  /* Radii */
  --chrome-radius-xs: 6px;  --chrome-radius-sm: 10px; --chrome-radius-md: 14px;
  --chrome-radius-lg: 20px; --chrome-radius-xl: 28px; --chrome-radius-2xl: 36px;
  --chrome-radius-pill: 999px;

  /* Motion */
  --chrome-dur-fast: 120ms; --chrome-dur-base: 180ms;
  --chrome-dur-medium: 220ms; --chrome-dur-slow: 320ms;
  --chrome-ease-out: cubic-bezier(0.2, 0.7, 0.2, 1);   /* standard UI easing */
  --chrome-ease-emph: cubic-bezier(0.16, 1, 0.3, 1);   /* long, expressive moves */
}
:root[data-theme='dark'] {
  --chrome-surface: #111216;
  --chrome-surface-raised: #1b1d23;
  --chrome-surface-sunken: #0c0d10;
  --chrome-ink: #f2f2f3;
  --chrome-ink-2: #d3d5da;
  --chrome-ink-3: #9a9ea8;
  --chrome-line: #34363e;
  --chrome-line-strong: #474a53;
  --chrome-accent: #8fb0ff;
  --chrome-accent-soft: #1d2640;
  --chrome-alert: #ff9b96;
  --chrome-scrim: #050608;
  --chrome-shadow: #000000;
}
```

Notes:

- The real font is a **geometric sans** with tight tracking at display sizes. Don't depend on
  font metrics: no fixed text widths, and test with a wide fallback.
- The real palette is a **cool neutral** with one blue reserved for links and focus. Keep accent
  use sparing: focus rings and the active search row, not decoration.
- `--chrome-alert` is the redline color. The "Redlines" toggle wears it when on.

---

## 4. DOM hooks the gallery's scripts already use (keep them exactly)

The gallery owns the **state and behavior** for theme, redlines and the carousel. Your chrome
supplies the **markup and styling**, and must carry these hooks unchanged. For your demo, write a
small stub (`demo/stub.ts`) that imitates the behavior. Don't ship it as part of the kit.

| Hook | Element | Owned by the gallery |
| --- | --- | --- |
| `data-toggle="theme"` + `aria-pressed` | `<button>` | Click flips `html[data-theme]`, sets `aria-pressed`, runs the reveal transition from the button's center. |
| `data-theme-label` | `<span>` inside the theme toggle | Text set to `Dark` (in light mode) or `Light` (in dark mode). |
| `data-toggle="redlines"` + `aria-pressed` | `<button>` | Click flips `html[data-redlines="on"\|"off"]` and sets `aria-pressed`. |
| `data-step="-1"` / `data-step="1"` | pager `<button>`s | Click steps the carousel. The gallery sets `disabled` at the ends. |
| `data-act-no` | `<span>` | Text set to the current slide number, `01`. |
| `data-act-progress` | `<span>` | Inline `--p` set from 0 to 1 (progress). Style it with `--p`; never write to it. |
| `data-act-label`, `data-act-context`, `data-act-caption` | text nodes in the stage words | Text swapped per slide (they're the gallery's; you only style the panel they sit in, if any). |
| `data-loupe-host` | `<div>` in the loupe panel | The gallery mounts a live Flutter view here. |
| `data-tile-host` | `<div>` in each bento tile | Same, for tiles. |

You own the search behavior completely (section 5.2), including the `/` and ⌘K / Ctrl+K
shortcuts. **The gallery reserves ← / → for the carousel** and captures horizontal wheel/trackpad
gestures on the stage. Don't bind them, except inside the open search palette.

### Rules for any element that hosts a live render (`data-loupe-host`, `data-tile-host`)

- The host must be **sized** (non-zero width and height), `position: relative` and
  `overflow: hidden`. Give it the radius you want; the canvas is clipped to it.
- **No `filter`, `zoom`, scale/rotate transforms, `perspective` or `will-change: transform` on the
  host or any ancestor.** They break pointer mapping or force costly re-rasterization. Translate
  transforms and opacity are fine.
- Draw the glass as a **sibling layer behind the host** (for example the panel's `::before`), not
  as `backdrop-filter` on the host's own ancestor chain.
- Don't intercept pointer or wheel events over the host.
- In your demo, stand in for a live render with a `<canvas>` that draws something animated with
  WebGL or 2D. Glass over real moving canvases is the case to get right.

---

## 5. Inventory: what to build

Build each item as an Astro component (`components/*.astro`) with typed `Props`, styles in
`styles/` and behavior in `scripts/`. Use logical properties throughout
(`inset-inline-start`, `margin-inline`, `padding-block`), and make sure it works with
`dir="rtl"`.

### 5.1 Glass material (`styles/glass.css`)

A small set of primitives every other piece uses:

- **Variants:** `bar` (header), `capsule` (controls, chips), `panel` (loupe, palette, captions),
  `chip` (tiny labels, kbd).
- **Recipe, without gradients:** a translucent tint from `--chrome-surface` via `color-mix`;
  `backdrop-filter: blur() saturate()`; an inner rim (inset 1px, `--chrome-on-inverse` at low
  alpha); a **one-point specular edge** (inset 1px 1px highlight from the top-left); a faint inner
  shade on the opposite edge; a soft outer shadow from `--chrome-shadow`. Concentric radii: inner
  radius = outer radius − padding.
- **Optional lensing:** refraction near the edges with an SVG filter (`feDisplacementMap`) in
  `backdrop-filter: url(#…)`, which only works in Chromium. It must be progressive enhancement:
  other browsers get blur only, with no broken rendering.
- **Adaptive legibility:** text on glass must hold **WCAG 2.2 AA (4.5:1)** over the worst
  backdrop in your demo (white, black, and a busy colorful screen). Use an opacity floor and tint
  as needed.
- **Accessibility preferences:**
  - `prefers-reduced-transparency: reduce` → opaque `--chrome-surface-raised` with a
    `--chrome-line-strong` border.
  - `prefers-contrast: more` → the same, plus stronger ink.
  - `prefers-reduced-motion: reduce` → no morphs; instant state changes or short fades.
- **States:** hover (the rim brightens slightly), pressed (a slight inset, never a scale on host
  ancestors), `focus-visible` (2px `--chrome-accent` ring, 3px offset), on (`aria-pressed="true"`),
  disabled (≈35% opacity, no hover).
- **Performance:** no rAF loops when idle, no blur animation on scroll, and at most ~3 glass layers
  overlapping in any viewport. Measure: 60 fps while the demo canvas animates under the header.

### 5.2 Search: `SearchPalette.astro` + `SearchTrigger.astro` (+ `scripts/search.ts`)

- **Opens** from the trigger in the header, `/` (when focus isn't in a field), or ⌘K / Ctrl+K.
  **Closes** on Esc, a click on the backdrop, or choosing a result. Focus returns to the trigger.
- Use a native `<dialog>` with `showModal()`: top layer, inert page, scroll lock. The glass panel
  sits over a scrim (`--chrome-scrim` at low alpha plus a light blur).
- **The morph:** the trigger capsule grows into the palette, and back on close. Use FLIP or a
  scoped View Transition, but skip yours if a document view transition is already running.
- **Data:** a prop `items: SearchItem[]`, serialized into
  `<script type="application/json" data-search-items>`. No fetching.

  ```ts
  export interface SearchItem {
    name: string;        // "Button"
    href: string | null; // null = in the collection but not on view yet (not a link)
    group: string;       // tier, e.g. "Atoms"
    summary: string;     // one line
    terms: string;       // lowercased search text: name, summary, variant labels, prop names
  }
  ```

- **Ranking:** a pure, exported `rank(query, items)` in `scripts/rank.ts`, unit-tested with
  `node --test` (Node runs `.ts` directly). Order: exact name, then name prefix, then a word start
  in the name (camel-case aware: `tb` and `text but` both find `TextButton`), then `terms`
  contains. Ties: on view first, then alphabetical. Highlight the matched part of the name with
  `<mark>`.
- **Results:**
  - Rows show the name, the group as a quiet tag, and the summary on one line, truncated.
  - Items not yet on view appear under a quiet subhead ("In the collection, not yet on view"),
    muted and not clickable.
  - Empty query: show everything on view, grouped. No matches: `Nothing matches “{q}”.`
- **Keyboard (ARIA combobox + listbox):** ↑ / ↓ move the active row (`aria-activedescendant`),
  Enter opens it with `navigate(href)`, Esc closes, Home / End jump. The active row scrolls into
  view without moving the page. Pointer hover sets the active row too.
- **Scale:** it must feel instant with **150 items**. Test with 150 fake
  items using generic names (Button, Toggle, DatePicker, Sheet and so on).

### 5.3 Header: `Masthead.astro`

- Props: `homeHref`, `searchHref`, `title` (default `"Gallery"`), `subtitle?`.
- Contents: the wordmark (text: `title` in heavy weight plus a small tracked `subtitle`), then
  `SearchTrigger` (label "Search" plus a `/` kbd chip), the **Redlines** toggle and the **theme**
  toggle (a small half-filled disc icon plus `data-theme-label`).
- The root element carries `transition:persist="masthead"` and `view-transition-name: masthead`.
- Decide **bar or floating** (a full-width glass bar, or floating glass capsules over the room)
  and justify the choice with screenshots. Either way, expose its height as
  `--chrome-masthead-h` on `:root`; the stage lays out against it.
- It's sticky. It must stay legible over the light room, the dark room, the phone and the busy
  demo canvas.

### 5.4 Toggles: `Toggle.astro`

- Props: `kind: 'theme' | 'redlines'`, `label`. Renders `<button type="button"
  data-toggle={kind} aria-pressed="false">`. A glass capsule, with a clear on state; Redlines on
  wears `--chrome-alert`. Minimum target 44×44 (the visual can be smaller, but the target can't).

### 5.5 Carousel pager: `Pager.astro`

- Props: `total: number`, `labelPrev = 'Previous variant'`, `labelNext = 'Next variant'`.
- Renders the previous button (`data-step="-1"`), `<span data-act-no>01</span> / {total}`, a
  progress rule (`<span data-act-progress style="--p:…">`, drawn from `--p`), and the next button
  (`data-step="1"`). Round glass buttons, 44×44, with a quiet disabled state.

### 5.6 Inspect panel: `Loupe.astro` + `SpecList.astro`

- `Loupe`: a glass `panel` that holds a **live render** (`<div data-loupe-host>`, filling a
  stage area with a faint measurement grid drawn from `--chrome-line` hairlines; no gradients),
  a small kicker slot (`Inspecting · Primary`) and a `SpecList` slot below.
- `SpecList`: props `rows: { label: string; value: string; token?: string; swatch?: string }[]`
  (`swatch` is any CSS color, shown as a small chip). Tabular numerals, values aligned, tokens in
  mono and quiet: for example `Height · 48 · control-height`, `Fill · #2f6fed · accent`.
- **Enter / exit choreography** (stub it with a button in your demo): the panel forms from the
  start side as the stage words fade, and leaves in reverse. Give it **long, calm motion**
  (`--chrome-ease-emph`, 600–900 ms) and no overshoot.
- `Callout.astro`: a tiny glass label with an anchor dot, used where the leader line from the
  phone ends. The gallery draws the line itself in SVG; your job is the label.

### 5.7 Bento grid: `BentoGrid.astro` + `BentoTile.astro`

- `BentoGrid`: a CSS grid with tile spans `1x1`, `2x1`, `1x2` and `2x2`, collapsing gracefully
  to one column on phones.
- `BentoTile`: props `span`, `label`, `note?`. A content-first surface (quiet, mostly opaque
  `--chrome-surface-sunken` or raised; glass is for chrome, not content) with a `<div
  data-tile-host>` filling it and a small glass `chip` caption floating at the bottom start. The
  hover lift is subtle: shadow and rim only, never a scale on the host.

### 5.8 Smaller pieces

- `Kbd.astro` (a glass chip, mono), `Kicker.astro` (11px tracked uppercase, `--chrome-ink-2`),
  `Colophon.astro` (a footer row: left text slot, right text slot, hairline above).
- **The phone's frame is out of scope.** The gallery already draws it. Don't restyle it.

---

## 6. The demo you build alongside (not shipped)

Use an Astro sandbox with `<ClientRouter />` and at least two pages, so you can prove the
persisted header and clean teardown:

- **`/`**: the hero search capsule plus 150 fake items in the palette.
- **`/room/`**: a mock stage. Start side: a kicker, `Button`, then a huge `Primary` and a caption,
  plus the `Pager`. End side: a rounded 393×852 phone-shaped `<div>` scaled to the viewport and
  holding an animated canvas of fake UI blocks. Below the fold: a `BentoGrid` with six tiles, each
  an animated canvas. Add a toggle that shows the `Loupe` in place of the words.
- Backdrop torture tests: a page-wide slowly drifting particle canvas, and areas of pure white,
  pure black and saturated color.
- Use `demo/stub.ts` for the theme, redlines and pager behavior (section 4).

---

## 7. Deliverables

Return one folder, `gallery-chrome/`, zipped, with no `node_modules` or build output:

```
gallery-chrome/
  wiki/chrome/overview.md  how to run the demo; integration notes for each component
  wiki/chrome/contract.md  the token list (section 3) and hooks (section 4), plus any changes you made, with reasons
  tokens/chrome.placeholder.css
  styles/glass.css
  styles/chrome.css      component styles (or one file per component, imported by each component)
  components/*.astro
  scripts/*.ts           search.ts, rank.ts, and anything else, as ES modules, no globals
  scripts/*.test.ts      node --test
  demo/                  the sandbox (pages, stub.ts, fake data, canvases); not shipped
  screenshots/           every component, light and dark, over quiet and busy backdrops, plus reduced transparency and RTL
  package.json           astro 7.4.x, typescript 6.x, @astrojs/check 0.9.x only
```

### Acceptance checklist

- [ ] `astro check` passes, `node --test scripts/` passes, and `astro build` succeeds.
- [ ] Component CSS uses only `--chrome-*` tokens and derived variables, with no literal colors,
      sizes or durations. `grep -E "gradient\(" -r styles components` finds nothing.
- [ ] No hard-coded URLs. All links come from props, and code navigation uses `navigate()`.
- [ ] The header persists across a client-side navigation with no duplicate listeners (verify by
      counting handler calls).
- [ ] Text on glass is ≥ 4.5:1 over every demo backdrop, and axe reports no violations.
- [ ] Works in Chrome, Safari and Firefox. Lensing degrades to blur cleanly.
- [ ] Reduced transparency, increased contrast, reduced motion and RTL all verified, with
      screenshots.
- [ ] Idle CPU is flat with nothing animating. The demo canvas holds 60 fps under the header.
- [ ] The palette opens in < 50 ms and ranks 150 items per keystroke in < 2 ms.
- [ ] Nothing in the kit names a company, product or real design system. Placeholders are
      generic.

---

## 8. Working style

- Start with `glass.css` and the header over the busy demo backdrop, light and dark. Send
  screenshots before building further. The material sets the tone for everything else.
- Then the search palette (with the morph), the pager and toggles, then the loupe, then the bento
  grid.
- When you have to choose between two good options, build both small and show them side by side
  rather than guessing.
- Keep a short [Chrome decisions](decisions.md) log: what you chose, what you rejected, and why.
