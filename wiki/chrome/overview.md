[Aura wiki](../index.md)

# The glass chrome

The gallery's own material and controls. Paths here are relative to `chrome/`;
`site/` and `tools/` sit beside it at the repository root, and commands run from the root.

Glass chrome for a live component gallery: a material, and the header, search, pager, loupe
and tiles built from it. Astro components, plain CSS, vanilla TypeScript, no runtime
dependencies.

**Status: in progress.** Against the brief's inventory:

| | |
| --- | --- |
| Built, and reviewed in a browser | the material (`styles/glass.css`, `scripts/adapt.ts`, `scripts/lens.ts`); the header (`Masthead`, `SearchTrigger`, `Toggle`, `Kbd`); search (`SearchField`, a full-window field of cards, [Chrome decisions](decisions.md), 12, with `scripts/field.ts`, `morph.ts` and `rank.ts`) |
| Built, and in use on the site's pages | `Pager`, `BentoGrid`, `BentoTile` (the card search has; the brief's opaque tile is kept as an option: [Chrome decisions](decisions.md), 15), `Kicker`, `Colophon`; `Loupe` and `SpecList` on the typography page. All of them, `Callout` included, one by one at `/parts/` |
| Not yet checked | Safari and Firefox: everything here has been rendered in Chromium only |

## Run the site

```sh
npm install
ASTRO_TELEMETRY_DISABLED=1 npm run dev
```

Open <http://localhost:4321/sub/path/index.html>. The site is served under a sub-path on
purpose. The site is always dark: the glass chrome is pinned dark, and light and dark apply
only to the components it renders (`?theme=dark` sets those).

| Page | Shows |
| --- | --- |
| `/index.html` | the word in particles, with the search over it |
| `/components/<id>/index.html` | the [shared component page](../decisions/component-page.md) with live examples, section navigation and a full spec |
| `/foundations/<id>/index.html` | a foundation's page; `color` and `typography` have pages of their own |
| `/board/index.html` | every spec by layer, size and status |
| `/decide/index.html` | the owner's open decisions, options side by side, and the record |
| `/lab/backdrops/index.html` | one pinned set of samples, with the word in particles, a busy canvas, white, black, saturated colour and the room scrolling behind it; the measuring tools below work here |
| `/room/index.html` | the room of one test component, the probe, which reports what the page tells it; under it the colophon |
| `/parts/index.html` | the kit's parts one by one: pager, loupe, spec list, callout, the tile and its kept option, kicker, colophon; and one choice still open, labels over content as flat chips or lensed capsules |
| `/lab/index.html` | eight variations of the material side by side |
| `/field/index.html` | the search field: press `/`, type, narrow it to a group with the round buttons, walk it with the arrow keys, pull it along |
| `/logo/index.html` | logo studies: the fan of dots in six forms, the same name in eight treatments, and the earlier round set in type |

The [title menu](../../site/components/GalleryMenu.astro) at the top left opens **Home**,
**Playground** and **Tutorials**. The presentation menu at the top right switches between
Afterlight and Draft. Both menus support arrow keys and Escape.

For performance checks, add `?fps=1` to the page URL. The bottom-right gauge reports
the current frame rate, the lowest rate and longest frame over the last three seconds,
and a bar for every frame. It stops on navigation and only loads on pages that request it.
Other preview options include `?theme=dark`, `?glass=solid`, `?guard=0.5`, `?adapt=off`,
`?dir=rtl` and `?t=3` (freeze the canvas). In the room, `?redlines=on` opens the loupe
and `?act=2` starts on the third variant.

The home page's backdrop is the design system's name in particles ([Chrome decisions](decisions.md), 14), and other
pages have other particle scenes; the code is in `site/lib/` (`particles.ts`, `canvases.ts`). The shape of the word is in `site/lib/wordmark.ts`, which holds no
font: `node tools/wordmark.mjs <font file or font name> <word>` writes it from a font you
have, as a file or installed on the machine. The file in the repository was written from a brush
script that comes with macOS, on a Mac that has it. The header's mark is a fan of dots, drawn
from `site/lib/logo-fan.ts`; it holds no letter.

The site's text is set in the design system's typeface when its files are in `site/fonts`
(Book, Medium and Bold); the layout loads whatever is there. They are licensed, so
`npm run pack` leaves them out, and without them the site is set in the system's font. The
kit itself loads no font: its text follows `--chrome-font`.

## Layout

```
tokens/chrome.placeholder.css   the token contract, with placeholder values
styles/glass.css                the material: .glass, and bar, capsule, panel, chip
styles/chrome.css               the components' own styles
styles/segments.css             shared selection surface and label states
components/                     Masthead, SearchTrigger, SearchField, Toggle, Kbd, Pager,
                                Loupe, SpecList, Callout, BentoGrid, BentoTile, Kicker,
                                Colophon
scripts/lens.ts                 edge refraction, where the engine can draw it
scripts/adapt.ts                light or dark glass, from what is behind it
scripts/field.ts, morph.ts      the search field, and its opening morph
scripts/masthead.ts             the header's behaviour
scripts/segments.ts             selection motion and keyboard handling
scripts/rank.ts                 matching and ranking, with tests
scripts/lens-field.ts           the maths behind the lens, with tests
../site/                        the gallery and docs site that uses the kit
screenshots/                    what to look at first. 01c and 02-header-floating-or-bar are
                                kept from earlier rounds, for the choices they record
../tools/                       screenshot and measuring scripts. Not part of the kit
```

[Chrome contract](contract.md) lists what the kit reads from the gallery and the one place it departs from
the brief. [Chrome decisions](decisions.md) gives the reasons.

## Gallery controls

Use the [Gallery controls](../../site/styles/gallery-controls.css) and
[Cool dark roles](../../site/styles/chrome-tokens.css) in the site shell. The
[layout](../../site/layouts/Demo.astro) loads them once. Glass supplies the material.
The [component specs](../catalog.md) define shape, type, spacing and states.
Changing the theme in a device must leave its surrounding controls legible.
The [review player](../../site/lib/playground/review-player.ts) loads the same
rules when a new review is published.

| Intent | Use in the Gallery |
| --- | --- |
| Run an action | Use a native button with `gallery-button`. Add `gallery-primary` for the main action. Small buttons are 36 high with soft 14 corners. Keep icon actions circular. |
| Enter or pick a value | Keep the native input, textarea or select. Fields use `controlH` (48 by default, 40 in the compact editor). Reserve the arrow space in [the picker rules](../../site/styles/gallery-select.css). |
| Select one or more items | Use labelled radio buttons or checkboxes. The 22 px mark supports keyboard focus and native forced colors. Stack 48 px checkbox rows without an extra gap between options. |
| Change a setting immediately | Use a labelled checkbox with `role="switch"` as in [the Inspector](../../site/lib/playground/inspector-panels.ts). Its 42 × 25 track has a 19 thumb. |
| Scrub through a value | Use a range input. Update `--progress` as a percentage whenever its value changes, including during playback. |

Keep device renders, specimen artwork and data grid cells separate from the shell.
For a new surface, extend the shared rules and keep layout in the page stylesheet.
After a release build, run `node --test tools/gallery-desktop.test.mjs` to exercise
the controls in Chrome. Check narrow layouts, keyboard focus and forced colors
when changing the shared rules.

### Preview toolbars and editor dialogs

Use the [shared device picker](../../site/components/DevicePicker.astro) in feature previews and Playground. Keep Fold or Rotate beside the device and Compact beside text size. [Preview actions](../../site/styles/devices.css) match the 44 px glass track and pill radius. When space runs out, keep the icon, accessible name and keyboard hint. Let the [stage](../../site/styles/playground.css) wrap whole groups and reserve the second row when fitting the device.

Let the measured table columns set the width of Data up to the viewport limit. Move navigation above the grid on laptops. The grid owns horizontal scrolling when columns still cannot fit. [Editing forms](../../site/styles/playground-library.css) pair related fields on wide screens and stack them on phones. Keep dialog actions reachable while the body scrolls. Test a linked form, a long field name and a grid wider than the window. Check the compact layout at 320 px and the transition to side panels at 871 px.

### Choose the pattern by intent

Keep navigation, decisions and feedback distinct. Read the [component catalog](../catalog.md)
before adding a control. In particular, an action changes something, a link takes
someone somewhere, and a switch takes effect immediately.

| Designer task | Aura pattern and Gallery behavior |
| --- | --- |
| Go to a different page | Keep real links and `aria-current` in the top navigation and review navigation. Browser history and link actions still work. |
| Change how the same content is displayed | Use [SegmentedControl](../../specs/components/02-inputs-and-forms/segmented-control.md). Give each option an equal share. |
| Narrow a list | Use the [FilterBar](../../specs/components/04-chips-badges-avatars/filter-bar.md) options pattern on the [Board](../../site/optional/board/index.astro). Preserve status, show the result count and make clearing the filter easy. The arrow keys use the same handler as single-choice segments. |
| Pick a row or inspect a layer | Show selection with a check or a linked-step icon, text and programmatic state. Keep A and B labels on both sides of a comparison. |
| Read a decision | Show comment, approval or rejection with an icon and the written outcome. Keep author, time and associated step together. |
| Recover from a local problem | Use [InlineAlert](../../specs/components/05-banners-and-alerts/inline-alert.md) alongside the relevant field, action or recorded step. Connect a field to its help via `aria-describedby`. Preserve other help when the problem clears. |
| Understand a page-wide condition | Use [Banner](../../specs/components/05-banners-and-alerts/banner.md) as on the [Quality page](../../site/optional/quality/index.astro). A routine count or progress update only needs a status. |

The [message styles](../../site/styles/gallery-messages.css) use `gallery-banner` or
`gallery-inline` and `data-tone` for neutral, info, success, warning or danger.
The [glyph helper](../../site/lib/gallery-icons.ts) resolves icon names from the
generated Aura catalog for the site and retained review player. Keep the meaning
in text and use icons for the visual cue. Keep card edges free of decorative
stripes. Structural dividers, focus rings, active tab underlines and geometry in
decision illustrations have separate purposes.

## Segmented controls

Use `<aura-segments>` for a single selection in the gallery. The [gallery layout](../../site/layouts/Demo.astro) loads the [controller](../../chrome/scripts/segments.ts) and [styles](../../chrome/styles/segments.css) once. Keep the choices as direct children. Give the group an accessible name and have the page update `aria-pressed` when the selection changes.

```html
<aura-segments role="group" aria-label="Preview device" class="glass glass--capsule">
  <button type="button" aria-pressed="true">iPhone</button>
  <button type="button" aria-pressed="false">iPad</button>
</aura-segments>
```

The [device picker](../../site/components/DevicePicker.astro) and [device handler](../../site/lib/preview/devices.js) show how to keep the page in control of the selected value. The element gives the selected button one tab stop. Arrow keys wrap and respect reading direction. Home and End choose the first and last enabled buttons. For section navigation use links with `aria-current`, and for forms use labels containing native radio inputs. Both retain their native keyboard behavior.

The track and handle use `radius.pill` on every radius scale. A 3 px inset separates the 44 px track and 38 px handle. Leave the handle fill and shadow to the [chrome kit](../../chrome/styles/segments.css) so the glass highlight stays visible. The highlight follows the selected element through size changes and interruptions. Keep the track positioned so the highlight can measure from its padding edge. Motion uses the [segmented control tokens](../../specs/components/02-inputs-and-forms/segmented-control.md#motion). Reduced motion skips the slide.

Keep the controller and stylesheet together when updating the kit. Existing tracks need no markup changes. Before the first measurement, the selected label supplies the fallback fill. The controller places the glass handle and then enables transitions, so the fill and shadow appear once. Leave `data-segment-ready` to the controller. On direct entry, check that only one handle is visible, hover still changes the next choice smoothly and a selection moves the handle.

The [presentation menu](../../site/components/Presentation.astro) uses a native popover. Its [transitions](../../site/styles/presentation.css) follow the open state, so Escape, outside clicks and theme selection share the same exit. After a build, run `node --test --test-name-pattern="first glass thumb|segmented controls|presentation menu" tools/gallery-desktop.test.mjs` to check both interactions in Chrome.

## Gallery choreography

The [Motion foundation](../../specs/foundations/motion.md) supplies the timings. [Shared styles](../../site/styles/choreography.css) give the gallery controls immediate contact, a short release and a visible keyboard focus ring. The glyph can move while the hit area and Prism glass stay in place. Both presentations use the same timing.

- Give an icon button an accessible name. Add `data-hint` for the [shared label](../../site/lib/hints.ts) to show that name on hover and keyboard focus. Use `data-hint="…"` for a shorter visual label or a shortcut. Leave off the native `title` to avoid two tooltips.
- When replacing content, call [`reveal(element)`](../../site/lib/choreography.ts) after the new content is ready. Use `'label'` for a short caption or `'screen'` to fade a live surface in place. Repeat inputs retarget the current animation. The [inspector](../../site/lib/preview/indicator.js) moves a single highlight behind the selected row.
- Stage, feature and In the wild previews automatically show a status after one visible second. The first `aura:ready` clears it. Keep the same Flutter host and let the [view pool](../../site/lib/aura-views.ts) manage its surface.

Check with both the operating system's reduced motion preference and `?motion=reduced`. After building, run `node --test --test-name-pattern="gallery choreography|component previews" tools/gallery-desktop.test.mjs` for [Chrome coverage](../../tools/gallery-desktop.test.mjs).

## Using the material

```html
<button class="glass glass--capsule" type="button">Next</button>
<div class="glass glass--panel">…</div>
```

| Variant | For |
| --- | --- |
| `glass--capsule` | controls |
| `glass--panel` | loupe, search box, cards, captions. Thicker; secondary text holds |
| `glass--chip` | small labels |
| `glass--bar` | a full-width strip |
| `glass--layer` | add to any of the above when the element holds a live render: the material moves to `::before` |

There is one glass: clear and bending at the edge, a light blur in the middle.
`<html data-glass="solid">` turns it into opaque sheets.

Glass is light or dark by what is behind it, not by the page theme, and over a still picture
it clears as far as its text allows. `data-glass-scheme="dark"` or `"light"` on a surface
holds it to one; `data-glass-adapt="off"` leaves it on the page theme with its full band.

Three rules:

- Text on glass uses `--glass-ink`, or `--glass-ink-quiet` on a panel. Nothing fainter, but
  for the hint in a large, empty search box: `--glass-ink-faint`.
- No glass inside glass. Inside a glass surface use a flat well, as `Kbd flat` does.
- Do not put glass inside anything with `opacity`, `filter`, `mask`, `clip-path` or a
  `view-transition-name`. It will have nothing to frost. Animate the glass element itself.

Call `startLens()` from `scripts/lens.ts` and `startAdapt()` from `scripts/adapt.ts` once.
The header already does.

## Checks

```sh
npm run check     # astro check
npm test          # node --test, the kit's script tests
npm run build
npm run verify    # every gate in one run, these three among them (node tools/gates.mjs --list)
grep -E "gradient\(" -r chrome/styles chrome/components   # must print nothing
```

The tools need their own install (`cd tools && npm install`), use the Chrome already on the
machine, and expect the dev server to be running:

```sh
node tools/measure.mjs contrast   # worst-case text contrast on glass, from pixels
node tools/measure.mjs fps        # frame pacing with the canvas moving under the header
node tools/measure.mjs idle       # nothing runs when nothing moves
node tools/persist.mjs            # the header survives navigation, nothing bound twice
node tools/axe.mjs                # accessibility scan: search shut, open, with results, with none
node tools/fit.mjs                # nothing runs out of its box: six widths, both reading directions
sh tools/checkpoint.sh            # re-render everything in screenshots/
```
