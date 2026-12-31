[Aura wiki](../index.md) · [Chrome overview](overview.md)

# Contract

What the kit reads from the gallery, what it adds, and where it departs from the brief.

## Changes to the brief

Two large ones: the header's transition name (see [Chrome decisions](decisions.md), 6) and search (12). Three
small ones in the room's parts, at the end of this section (15).

**`view-transition-name: masthead` moves off the header root.**
A named element is a backdrop root: glass inside it cannot see the page, so the islands
would not frost. In its place:

| Element | `view-transition-name` |
| --- | --- |
| wordmark | `masthead-mark` |
| search trigger | `masthead-search` |
| Redlines toggle | `masthead-redlines` |
| theme toggle | `masthead-theme` |

All four share `view-transition-class: masthead`. The root keeps
`transition:persist="masthead"`.

What the gallery needs to do:

- Anything that targets `::view-transition-group(masthead)`, `-old(masthead)` or
  `-new(masthead)` targets `(*.masthead)` instead.
- Put `is-theming` on `:root` **before** calling `document.startViewTransition()`. While it
  is present the islands have no name and are part of the page, so the circular reveal on
  `root` sweeps over them and needs no second animation for the header.

No token has been added, renamed or removed.

**Search is a field of cards (`SearchField`), not a palette of rows.** `SearchField.astro`
and `scripts/field.ts` take the place of `SearchPalette.astro` and `scripts/search.ts`, and
`--chrome-search-w`, `-h`, `-dur` and `-ease` the place of the palette's variables.

- In search a card is solid, with the glass card's shape, rims and shadow. A window full
  of glass cards, each filtered again on every frame the field moved, cost a quarter to a
  third of the frame rate in a real browser (90 frames a second where the page ran at
  120, 44 where it ran at 67); solid, the field runs at the page's own rate. It is the
  owner's pick. The cards keep the page's own scheme when the field opens out
  of a trigger that wears the other one: the bar and its buttons follow the trigger. A
  card in a room's grid is still a glass frame round a render, which uses glass for
  content. The brief keeps glass for chrome.
- A render inside a card does not take the pointer, and the wheel over the open field moves
  the field: the whole card is the link. The brief says not to intercept pointer or wheel
  events over a host. Every other host rule is kept: the host (`data-tile-host`) is sized,
  `position: relative`, `overflow: hidden`; the glass is the card's `::before`, behind it;
  no ancestor has a filter, a scale, a zoom or a perspective. Cards and track move by
  translation only.
- A host changes size when a few results grow. A live render must follow its host's size.
- Results are not grouped by on-view and not-on-view; a card not on view is muted in place
  and is not a link.
- Results keep the collection's order and are not put in `rank()` order: the best match is
  brought to the middle of the window and takes the ring.
- `SearchItem` gains an optional `size`: `'1x1' | '2x1' | '1x2' | '2x2'`.
- Ranking includes the name and summary automatically. Use `terms` for extra
  lowercased vocabulary such as aliases and token identifiers. This keeps the
  embedded catalog smaller on every page. Existing lists can keep repeated terms.
- Hosts can supply `specHref` on a searchable item with a written reference.
  Type `Button spec` or `Button specification` to open it. The same card keeps
  its illustration and selection. Removing the qualifier restores the example.
  [Ranking](../../chrome/scripts/rank.ts) keeps the original item and returns the
  alternate URL on the match. The [field](../../chrome/scripts/field.ts) updates
  the actual link before activation. A host with its own result view can use
  `match.specHref ?? match.item.href`. Lists without reference URLs keep ordinary
  text matching. Use `compactNote` for a short destination label when a host hides
  the full note at phone widths. See the [Gallery example](../reference/site.md#find-a-page).
- `SearchItem` gains optional `tags`, and `SearchField` takes `groups`: one `SearchGroup`
  (`tag`, `label`, `icon`, `placeholder`, `emptyText`) for each round button at the end of
  the search box. A chosen group narrows the field to the items that carry its tag, and
  what is typed is looked for among those; pressing it again, or shutting the field, lets
  it go. With no `groups` there are no buttons. The buttons stand beside the box, and under
  it in a window narrower than 68em. They share one piece of glass, cut to their circles
  (`clip-path: shape()`), and wear no lens: a blurred backdrop for each was a tenth of the
  open field's cost on the graphics card. Where the shape cannot be cut, each keeps its own.
  The gallery shows names below the buttons on narrow screens. Its masthead can pass
  an initial group to [openField](../../chrome/scripts/field.ts) before the first layout.
  Opening search normally starts with all groups available.
- All four arrow keys are used inside the open field, as the brief allows inside search.

**In the room's parts.**

- **A tile is a glass frame, in the grid as in search.** The brief's tile is an opaque
  well with a glass chip for a caption, and keeps glass for chrome. Chosen on 2026-12-09,
  with both side by side, to stay consistent with search ([Chrome decisions](decisions.md), 15): `BentoTile`
  is the one card everywhere, its name and note under the render. The brief's tile is kept
  as `surface="quiet"`, with its caption a small lensed capsule, concentric with the tile's
  corner. A tile written to the brief (`span`, `label`, `note`) gets the glass frame.
  **Glass shows what is behind it.** Over a flat, quiet page a glass tile reads as a plain
  card. The demo brings its backdrop's colours up behind the grid as the hero scrolls out
  of view (demo only: `backlight` in `site/lib/canvases.ts`; [Chrome decisions](decisions.md), 14). The
  gallery's grid wants something of the kind behind it: colour, edges, a little movement.
  **A card is clear glass round a solid well.** Chosen on 2026-12-09 from sliders
  ([Chrome decisions](decisions.md), 15): a card's blur is 1.5 px and it keeps half of the glass's tone
  (`--chrome-tile-blur`, `--chrome-tile-frost`), in either scheme alike; its well is
  opaque, the page's sunken surface (`--chrome-card-well`). The glass's tone is what holds
  text at 4.5:1 over anything, so a card holds it only over a ground that suits its ink.
  A card's name and note are both in full ink for that reason. Measured from pixels over
  the demo's grounds: light, the note is at 7.4:1 or better; dark, it is at 5.5:1 in the
  room, and over the word at full strength in search its median is about 6:1 and its
  lowest 4.3:1 (under 4.5:1 at two or three moments of twenty). Over a ground as bright
  and busy as that one, or more, set `--chrome-tile-frost` to 1 on that grid: measured
  there it is 5.3:1 at the lowest. Values between 0.5 and 0.7 did not clear it.
- A card's well is opaque: a tile's stage and the loupe's. The brief's loupe has its grid
  in `--chrome-line`; here it is `--chrome-line-strong` at 60%, which is what shows on the
  sunken surface. Draw what goes in a well for the page's theme, not for glass: the well
  does not follow `data-glass-scheme`.
- `SpecList` takes one more prop, `swatches`, and `Callout` one, `anchor`. Both are optional.

## Tokens read

From `tokens/chrome.placeholder.css`, unchanged:

- Colour: `--chrome-surface-raised`, `--chrome-ink`, `--chrome-ink-2`, `--chrome-line-strong`,
  `--chrome-accent`, `--chrome-alert`, `--chrome-on-inverse`, `--chrome-scrim`, `--chrome-shadow`
- Type: `--chrome-font`, `--chrome-font-mono`, `--chrome-text-xs`, `--chrome-text-sm`,
  `--chrome-text-md`
- Space: `--chrome-space-1` to `--chrome-space-9`
- Radius: `--chrome-radius-xs`, `--chrome-radius-lg`, `--chrome-radius-xl`,
  `--chrome-radius-pill`
- Motion: `--chrome-dur-fast`, `--chrome-dur-base`, `--chrome-dur-slow`, `--chrome-ease-out`,
  `--chrome-ease-emph`

The rest of the token file is not used yet; later pieces will use it.

Two things the adapter should know:

- `--chrome-on-inverse` is treated as pure light, and `--chrome-shadow` and `--chrome-scrim`
  as pure dark, in both themes. The rim, the tint and every shadow are mixed from them, and
  glass that takes its scheme from what is behind it uses `--chrome-on-inverse` as its light
  ink and `--chrome-scrim` as its dark ink.
- The legibility band assumes `--chrome-ink` is close to the placeholder: darker than about
  #2a2a2a in light, lighter than about #e0e0e0 in dark. Run `node tools/measure.mjs contrast`
  after mapping real tokens.

## Variables the kit derives

Set on `:root`, all computed from tokens:

| Variable | Value with placeholders | For |
| --- | --- | --- |
| `--chrome-masthead-h` | 60px | the stage lays out against this |
| `--chrome-control-h` | 36px | height of a capsule control |
| `--chrome-target` | 44px | minimum hit target |
| `--chrome-focus-w`, `--chrome-focus-gap` | 2px, 3px | focus ring |
| `--chrome-masthead-inset`, `--chrome-masthead-pad` | 16px, 12px | header spacing |
| `--chrome-icon` | 16px | icon box |
| `--chrome-z-masthead` | 100 | header stacking |
| `--chrome-track-tight`, `--chrome-track-caps` | -0.01em, 0.08em | letter-spacing |
| `--glass-hairline` | 1px, or 0.5px on dense screens | every rim and edge |
| `--glass-lo`, `--glass-hi` | 0.56 and 1 in light, 0.1 and 0.4 in dark | legibility band |
| `--glass-saturate`, `--glass-tint`, `--glass-tint-a` | per theme | body of the glass |
| `--glass-blur-gain`, `--glass-blur-rim` | 0.25, 1.25 | how strong the blur is, and how far in from the edge the glass stays clear, in bezels |
| `--glass-guard` | 1 | over a picture, how much of its fine detail text is guarded against, 0 to 1 ([Chrome decisions](decisions.md), 10) |
| `--glass-ink`, `--glass-ink-quiet`, `--glass-divider` | ink; ink at 88%; ink at 12% | text and rules on glass. They follow the scheme of the glass, not the page theme |
| `--glass-ink-faint` | ink at 72% | hint in a large, empty search box. Opaque sheets use `--chrome-ink-2`. Increased contrast uses full ink. |
| `--glass-accent` | `--chrome-accent` | caret and selected filter on glass. For light glass over a dark site, set `--chrome-accent-on-light` to a dark accent. It defaults to the glass ink. |
| `--glass-rim`, `--glass-specular`, `--glass-specular-far`, `--glass-sheen`, `--glass-edge` | per theme | rim |
| `--glass-shadow-contact`, `--glass-shadow-ambient`, `--glass-press` | per theme | shadow |

Set per element by `.glass` and its variants, and safe to override on one element:
`--glass-radius`, `--glass-blur`, `--glass-frost`, `--glass-frost-reach`, `--glass-bezel`,
`--glass-depth` (after changing one of these at run time, call `refreshLens()`), `--glass-floor-lo`, `--glass-floor-hi` (the band one surface is
guaranteed), `--glass-shadow-y`, `--glass-shadow-blur`, `--glass-sheen-size`.

Internal, do not set: `--glass-fill`, `--glass-tone`, `--glass-filter`, `--glass-rims`,
`--glass-shadows`, `--glass-lens`, `--glass-band-lo`, `--glass-band-hi`.

For the search field, on `:root` and safe to override:

| Variable | Value with placeholders | For |
| --- | --- | --- |
| `--chrome-field-rows` | 4; 3 under 50em of height; 2 under 36em | rows of cells |
| `--chrome-field-gap` | 12px | between cards, and at the ends of the track |
| `--chrome-field-top`, `--chrome-field-bottom` | under the search box, or under the group buttons where they stand under it; 48px | where the field starts and stops |
| `--chrome-field-cell` | 183px at 1440 by 900 | the side of a cell: what fits the rows, within limits |
| `--chrome-field-veil-a` | 52% | how much the page is washed out behind the field |

Internal to `scripts/field.ts`, do not set: `--chrome-field-x`, `--chrome-field-size`,
`--chrome-field-rows-now`, `--chrome-field-wrap`, `--chrome-field-period`,
`--chrome-field-in`.

For the loupe and the bento grid, on `:root` and safe to override:

| Variable | Value with placeholders | For |
| --- | --- | --- |
| `--chrome-loupe-w` | 504px | the widest the panel gets. It is as wide as its place allows, up to this |
| `--chrome-loupe-ratio` | 3 / 2 | the stage's shape, and so the host's |
| `--chrome-loupe-stage-h` | `auto` | a height for the stage in place of the ratio, for a page that has to fit a window. The demo's room uses it |
| `--chrome-loupe-cell` | 16px | the side of a square of the measurement grid |
| `--chrome-loupe-dur`, `--chrome-loupe-ease` | 720ms, `--chrome-ease-emph` | the panel's clock, coming and going. Fade the stage's words by the same two |
| `--chrome-loupe-travel` | 56px | how far from the start side it comes |
| `--chrome-bento-gap` | 12px | between tiles |
| `--chrome-tile-frost` | 0.5 | how much of the glass's tone a glass card keeps, 0 to 1: the lift under light glass, the dimming under dark, by the same share. 1 is the glass as it is everywhere. Raise it on a grid over a ground busier than the demo's (see above) |
| `--chrome-tile-blur` | 1.5px | a glass card's blur. A panel's is 5px |
| `--chrome-card-well` | `--chrome-surface-sunken` | what every card's well is filled with: opaque, in the page's theme |

One geometry for every card (the loupe, a tile, a card in search), on `:root`:

| Variable | Value with placeholders | For |
| --- | --- | --- |
| `--chrome-card-r` | 28px (`--chrome-radius-xl`) | a card's corner |
| `--chrome-card-gap` | 8px | from a card's edge to a well in it, on every side the well faces |
| `--chrome-card-well-r` | 20px | a well's corner: the card's, less the gap, so the two are concentric |
| `--chrome-card-inset` | 16px | from a card's edge to text in it, and from a well to that text |
| `--chrome-card-label-r`, `--chrome-card-label-h` | 14px, 28px | a capsule that floats in a card's corner (a quiet tile's caption) and a callout |
| `--chrome-card-label-inset` | 14px | how far in that capsule sits: the card's corner less its own, so the two are concentric |

Text in a card is trimmed to the top of its capitals and its baseline (`text-box: trim-both
cap alphabetic`), so these distances are to the letters. An engine without `text-box`
keeps the same paddings to the line's box. Anything the gallery puts in a card should take
its corner and its inset from these.

Set by the kit, do not set: `--chrome-loupe-from`, `--chrome-bento-cols`,
`--chrome-bento-cell`, `--chrome-callout-dot`, `--chrome-spec-swatch`,
`--chrome-spec-swatch-size`.

## What the kit reads from `<html>`

| | |
| --- | --- |
| `data-theme="light" \| "dark"` | theme, as in the brief |
| `class="is-theming"` | every transition in the chrome is switched off while present |
| `dir="rtl"` | layout mirrors; the rim light does not |
| `data-glass="solid"` | optional. Forces opaque sheets, as reduced transparency does |
| `data-redlines="on" \| "off"` | the loupe is up while it is `on`. Read in CSS only: the kit never writes it |

## What the kit writes on glass

`scripts/adapt.ts` runs on every `.glass` ([Chrome decisions](decisions.md), 10).

| | |
| --- | --- |
| `data-glass-scheme="dark" \| "light"` | written when a surface should differ from the page theme, removed when it should not. Set it by hand, on a surface or around one, and the script keeps to it |
| `style="--glass-band-lo; --glass-band-hi"` | written over still pictures, removed elsewhere |
| `data-glass-adapt="off"` | yours to set, on a surface or around one: the script leaves it alone |

Use `--glass-ink`, `--glass-ink-quiet`, `--glass-accent` and `--glass-divider` on the glass
element itself. This lets the adapter choose the scheme and respects opaque fallbacks.
The masthead switches its ink and legibility band in the same frame so they keep their
contrast when a white section scrolls behind it. Custom controls can follow the
[segmented control](../../site/styles/gallery-controls.css) and use `currentColor` for
icons. Check [rendered contrast](../guides/quality.md#check-contrast-on-glass) after changes.

A `<canvas>` or a `<video>` behind glass is read about once a second while glass is over
it, and each read holds the page for about 20 ms in Chromium ([Chrome decisions](decisions.md), 10). A still
`<img>` is read once. Two ways to spare a render that must not drop a frame: make a 2D
canvas with `getContext('2d', { willReadFrequently: true })`, which reads in 0.1 ms, or put
`data-glass-adapt="off"` on the glass that sits over it, with a `data-glass-scheme` by hand
if it should be dark.

## Hooks, kept as given

`data-toggle="theme" | "redlines"` with `aria-pressed`, `data-theme-label`. The kit renders
these and does not bind them: the gallery's scripts own theme and redlines. The toggles show
a glyph only. The label is in the page, clipped: it is the button's name, so keep writing
the theme's name to `data-theme-label`.

**The host can replace the home link.** The optional `wordmark` slot in
[Masthead](../../chrome/components/Masthead.astro) accepts the whole title control.
The [Gallery](../../site/components/GalleryMenu.astro) supplies a button and navigation
popover there. Keep the `.gc-wordmark` class on the button for the shared glass and
transition. The header persists, so refresh page-specific labels and links on
`astro:page-load`. Hosts that omit this slot keep the `homeHref` link and `mark` slot.

**The header takes a mark.** `Masthead` has an optional slot, `mark`, for the gallery's own
logo: `<Masthead …><svg slot="mark" …></svg></Masthead>`. It goes inside the wordmark link,
before the title, in `.gc-wordmark__mark`, centred on the capsule's height; the title and
subtitle sit where they do without one. The kit ships no mark and sets no size or colour on
it. Four things are the gallery's to see to. Size it to stand inside the capsule
(`--chrome-control-h`, 36px with the placeholder tokens; the demo's is 20px tall). Give the
link one name: hide the mark from assistive technology (`aria-hidden="true"`) when the
title says it all, or name the mark and let the title carry the rest, as the demo does (its
mark is the name "Aura", its title "Design", and the link reads "Aura Design"). Follow the
glass for colour: `data-glass-scheme` on the capsule is `dark` or `light` by what is behind
it, whatever the page's theme (see "What the kit writes on glass"), so a mark with its own
colours needs a set for each. And if the mark is a word that the title carries on from, it
is the gallery's to stand it on the title's baseline and to keep the two in reading order
on a right-to-left page (the mark comes first in the page's direction); `site/demo.css`,
`.demo-lockup`, does both. The title stays on the capsule's centre line. Beside a word with
a tall capital that can leave the pair riding high; padding at the top of `.gc-wordmark`
lowers what is in it by half as much, which is how the demo lowers its pair by 2px.

**The Redlines toggle shows on a component's page only.** Pass `redlines` to `Masthead`
there: `<Masthead … redlines />`. On every other page the button is still in the document,
with the `hidden` attribute, so a script that looks for `[data-toggle="redlines"]` always
finds it. The header is kept across client-side navigation, so the kit copies `hidden` from
the incoming page's header on `astro:before-swap` (`scripts/masthead.ts`). It does not touch
`html[data-redlines]`: whether redlines stay on when a reader leaves a component's page is
the gallery's to decide.

Added by the kit: `data-search-trigger` on the search link, with `data-size="lg"` on the
large one; `data-search-lead` on the root (`in`, `past` or `ahead`: where a page's large
trigger is, from which the header's trigger and the large one take turns to show; the kit
sets it, and it is absent on a page with no large trigger); `data-glass-lens` and
`data-glass-defs`, which `scripts/lens.ts` manages. `data-glass-lens` is on an element only
while it wears a lens, which is while it is on or near the screen.

`data-tile-host` is on the well of every `BentoTile`, with `data-item` naming the artifact
it is for. The kit leaves it empty; the gallery puts the render in it (the slot, or a script).

Added by the search field: `data-search-field` on its dialog, `data-field-bar`, `-input`,
`-close`, `-groups`, `-view`, `-track`, `-empty` and `-status` on its parts,
`data-field-group` on a group's button, holding its tag, `data-tile` and
`data-tile-label` on a card. Written while it runs: `data-search-open` on a trigger that has
become the search box, `data-leaving` on a card on its way out, `data-state` on the dialog.

**The pager.** `Pager` renders `data-step="-1"` and `data-step="1"` on its two buttons,
`data-act-no` on the count and `data-act-progress` with an inline `--p` on the rule, and
binds none of them. It reads `--p` and `disabled`, and writes nothing. When the gallery
disables the button that has the keyboard's focus, at either end, send the focus to the
other one, or it is lost to the page. The gallery uses [syncPager](../../site/lib/pager.ts)
to keep the current number, progress and focus together. A pager marked
`data-local-pager` belongs to its own exhibit. The page carousel skips it.
On Color, step the rules forward and check that the wheel stays on the same group.

**The stage's words.** `data-act-label`, `data-act-context` and `data-act-caption` are the
gallery's and the kit has no part in them. `Kicker` is there for a short line that names
what follows it, where nothing beside it says the same; it is written as it is, without
capitals (the Type page puts `data-act-context` on one). One thing found in the demo: if the words are
hidden while the loupe is up (`visibility: hidden`, `display: none`), the page loses its
only `h1`. Fade them and leave them in the page, as `site/demo.css` does.

**The loupe.** `Loupe` has three slots: `kicker` (the line at its top), the default slot
(what goes in the host) and `specs` (a `SpecList`, or several with all but one `hidden`).
`data-loupe-host` is on the stage's well: sized by the panel, `position: relative`,
`overflow: hidden`, with its own radius. The glass is the panel's `::before`, behind it,
and the grid is a sibling under it, so a render with a clear background shows the grid.
The panel is up while `html[data-redlines="on"]`, or always with `open`. It comes from the
start side by translation and by the opacity of its glass and of what it holds, each by
itself: the panel is never scaled, filtered or faded as a whole, so the host rules hold
while it moves. `data-loupe` is on the panel. `scripts/adapt.ts` looks again when
`data-redlines` changes.

**The callout.** `Callout` is the label only: a glass capsule with the lens, the size of
a tile's caption. `anchor` is the edge its dot is on (`start`,
`end`, `top`, `bottom`), at the middle of that edge and half off it: end the leader line
at that point. It takes no pointer. To fade one in, fade the label itself, not something
around it.

**The bento grid.** `BentoGrid` is four square cells across, two when the grid is under
56em wide and one under 26em, by the grid's own width and not the window's. `BentoTile`
takes `span` (`1x1`, `2x1`, `1x2`, `2x2`), `label`, `note`, an optional `href`, and
`surface` (`glass`, the default, or `quiet`). Give every tile in a grid a note, or none: a
tile with one has a shorter well than a tile without, and the wells in a row stop lining
up. On one column every tile is the full width and a tall one is two cells deep.
The hover lift is shadow and rim only, and only on a tile that is a link.

## Scripts

`scripts/lens.ts` exports `startLens()` (the header calls it; safe to call again),
`refreshLens()`, `lensSupported()`, and `holdLens(el, size?)` / `releaseLens(el)` to freeze
one surface's lens while it is being resized by an animation: given a size it wears the lens
for that size meanwhile, given none it wears the plain blur. A lens goes on within the same
turn of the event loop, not within the call. It listens for `astro:before-swap` and
`astro:after-swap` to carry its filters across a navigation.

`scripts/field.ts` exports `startField()` (`SearchField` calls it; safe to call again),
`openField(trigger?)` and `closeField()`. It binds on `astro:page-load` and lets go on
`astro:before-swap`. The dialog emits `field:opening` before taking focus so a
host can finish an interrupted transition and release the field. A frame
loop runs only while a field that was let go is coasting, and for the 0.9 s the drift takes
to gather or lose speed. `scripts/morph.ts` holds the pieces of its opening morph.

`scripts/adapt.ts` exports `startAdapt()` (the header calls it; safe to call again) and
`refreshAdapt()`, for after the gallery changes what is behind the glass without a scroll,
a load or a resize. It listens, passively, for scroll, load, resize, `astro:page-load`,
visibility, the theme attribute and `data-redlines`, and does nothing while the page is at rest.

## Engines

| | Material | Lens |
| --- | --- | --- |
| Chromium | yes | yes |
| WebKit, Gecko | yes | no; a plain light blur |
| No `backdrop-filter`, reduced transparency, more contrast, `data-glass="solid"` | opaque sheet with a border | no |
