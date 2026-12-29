---
id: radii-elevation-surfaces
kind: foundation
name: "Radii, elevation and surfaces"
summary: "Corner sizes, shadows, card looks, dimmed backgrounds and the paper-cut look."
status: spec
---
# Radii, elevation and surfaces

> Corner sizes, shadows, card looks, dimmed backgrounds and the paper-cut look.

Related: [color](color.md) for surface and hairline colors, [theming](theming.md) for the radius and card axes, [composition-and-containment](composition-and-containment.md), [motion](motion.md).

## Radius

The radius axis has three scales (default `soft`). A component cites `radius.<step>`; the scale decides the pixels. `pill` (999) is constant on every scale.

| Token | sharp | soft (default) | pill |
|---|---:|---:|---:|
| `radius.xs` | 2 | 6 | 999 |
| `radius.sm` | 4 | 10 | 999 |
| `radius.md` | 6 | 14 | 999 |
| `radius.lg` | 8 | 20 | 28 |
| `radius.xl` | 10 | 28 | 32 |
| `radius.2xl` | 12 | 36 | 40 |
| `radius.pill` | 999 | 999 | 999 |

The `xxl` step is written `radius.2xl` in the token export and CSS. On the `pill` scale `xs`, `sm` and `md` are 999 (fully round) while `lg`, `xl`, `xxl` stay bounded (28, 32, 40) so large containers keep a corner.

### Semantic use of each step

Derived from which components draw each step.

| Step (soft px) | Used for |
|---|---|
| `xs` (6) | Small marks and bars: chart bars, selection-control marks, capsule and header details |
| `sm` (10) | Small interactive elements and rows within a container: action-menu rows, choice-picker options, comments, ratings, tabs, selects, skeletons, text-button press shape, timeline, week-picker label press wash |
| `md` (14) | Controls and fields: buttons, text fields and search field, binary choice, banners, list rows, calendar and date cells, stats, time picker |
| `lg` (20) | Cards and containers: card, action row, rail card, section container, confirm dialog, toast surface, sheet top corners, paper glass card |
| `xl` (28) | Paper-glass tray |
| `xxl` (36) | Largest step; reserved (no component reads it directly) |
| `pill` (999) | Badges, FABs, switches, progress bars, page indicator, composition bar track, segmented control track and thumb, selection controls, toast action, quick links |

Pick the step by the role of the element, not by its measured size. Nested-corner rules are in composition.

## Elevation (shadow levels)

Shadow color is a cool blue-black tint (`#0F121A`) at low alpha, never pure black, in both brightnesses. Layers are listed top to bottom; spread is 0 for all layers. Blur radius equals the CSS `blur-radius`.

| Token | Layers (offset x, offset y, blur, color @ alpha) | Use |
|---|---|---|
| `shadow.0` | none | Flat: no shadow |
| `shadow.1` | (x 0, y 1, blur 2, `#0F121A` @ 3.92%); (x 0, y 1, blur 3, `#0F121A` @ 3.92%) | Subtle: cards and soft chrome (default card style) |
| `shadow.2` | (x 0, y 2, blur 4, `#0F121A` @ 5.10%); (x 0, y 6, blur 18, `#0F121A` @ 5.88%) | Elevated: popovers, sheets, elevated card style |
| `shadow.3` | (x 0, y 6, blur 14, `#0F121A` @ 5.88%); (x 0, y 18, blur 40, `#0F121A` @ 10.20%) | Overlay: modals, drawers |

Navigation-specific shadows (component-owned, same tint):

| Token | Layers |
|---|---|
| `shadow.navResting` | (x 0, y 4, blur 16, `#0F121A` @ 10.20%); (x 0, y 1, blur 3, `#0F121A` @ 5.88%) |
| `shadow.navLifted` | (x 0, y 8, blur 24, `#0F121A` @ 14.12%); (x 0, y 2, blur 6, `#0F121A` @ 7.84%) |

Hierarchy rule: prefer hierarchy from type, ink and spacing; add a border, fill or shadow only when those cannot carry it. Shadows never use pure black; a black shadow bleeds on dark surfaces.

## Card styles

The `card` axis (default `soft`) resolves a surface, a border and a shadow level. Card background is `surfaces.surface`; the border is 1 px.

| Style | Background | Border | Shadow |
|---|---|---|---|
| `flat` | `surfaces.surface` | 1 px `hairlines.line` | `shadow.0` (none) |
| `soft` (default) | `surfaces.surface` | 1 px `hairlines.line` | `shadow.1` |
| `elevated` | `surfaces.surface` | 1 px transparent (keeps layout identical) | `shadow.2` |

A card draws with a radius chosen by the component (typically `radius.lg`).

## Overlay and scrim tokens

Global, not axis-driven. Scrim colors are `surfaces.scrim` (see [color](color.md)).

| Token | Value | Meaning |
|---|---:|---|
| `pageDimOpacityLight` | 0.48 | Opacity of `surfaces.scrim` behind whatever covers the page (a sheet, a dialog, an action sheet), in light |
| `pageDimOpacityDark` | 0.62 | The same, in dark |
| `contextMenuBarrierOpacity` | 0.22 | Neutral dim behind compact contextual menus; the menu surface stays light so depth is unambiguous |
| `contextMenuBackdropBlur` | 4 | Blur sigma behind a context menu's lifted preview; 0 under Reduce Transparency or high contrast |
| `sidePanelRevealWidthFraction` | 0.84 | Width of a behind-content side reveal, as a fraction of the viewport |
| `sidePanelForegroundVeilOpacity` | 0.40 | Surface-colored veil over the inactive foreground during a side reveal |

Navigation material constants (component-owned): scrim paper fade opacity 0.96 (`scrimPaperOpacity`), fade stops opaque at 0.3 and transparent at 1.0, hard-edge separator width 1, drag magnification 1.10, bar press scale 1.04, drag max distortion 0.8, drag velocity scale 10.

Component-specific overlay behaviour (sheets, dialogs, menus) is in the overlays foundation and component specs.

## Gradients

One gradient token: the **ambient bed** (slim marquee). Mixed from the light composition of the active palette, so it follows the palette and is the same in light and dark. Resolved colors per palette are in [color](color.md#ambient-gradient).

| Token | Recipe |
|---|---|
| `ambient.tone` | 94% from `surfaces.inverse` toward `charts.categorical.series3` (`ambientToneMix` 0.94) |
| `ambient.fade` | `tone` moved 1 / 2.08 of the way toward `surfaces.inverse` (`ambientReach` 2.08) |
| `ambient.deep` | 55% from `surfaces.inverse` toward `tone` (`ambientDeepMix` 0.55) |
| `ambient.bed` | Linear gradient `tone` to `fade` at 155 degrees (CSS angle, clockwise from "to top"); the gradient line spans the box corner to corner along that angle |

## Paper tokens

Aura charts, and the paper-cut illustrations used across Aura, are cut from paper: each mark or object is a flat card sheet lifted over what is behind it. The tokens below drive the chart marks (and the matching paper shadow of paper-art components).

### Geometry (`shadow.paper`, in px per unit of lift `k`)

| Token | Value | Meaning |
|---|---:|---|
| `copies` | 3 | Shadow copies per sheet |
| `copyX` | 0.45 | Copy i is shifted right by `copyX x k x i` |
| `copyY` | 0.75 | Copy i is shifted down by `copyY x k x i` |
| `spread` | 0.9 | Copy i is grown by a stroke of `spread x k x i` |
| `rim` | (-0.5, -0.6) | Offset in px of the night rim copy (lit top-start edge) |
| `inactive` | 0.55 | Opacity of a selected datum's peers (sheet and shadow together); series colors stay locked, emphasis is shade |

Shadow of a sheet = `copies` unblurred copies of its outline in `charts.paper.shadow` (alpha is the per-copy opacity; copies overlap toward the sheet so the shadow darkens near its edge). Never blurred, no filters. At night a rim copy in `charts.paper.rim` lights the top-start edge; by day the rim is transparent. The shadow of a sheet is clipped to outside its own fill. A strip is a round-capped, round-joined band of card.

### Lift ladder (`k`)

| Token | k | Use | Copy 1 / 2 / 3: (dx, dy) + stroke growth |
|---|---|---|---|
| `card` | 1 | A chart's main sheet | (0.45, 0.75) +0.9 / (0.9, 1.5) +1.8 / (1.35, 2.25) +2.7 |
| `selected` | 1.4 | The selected datum stands highest | (0.63, 1.05) +1.26 / (1.26, 2.1) +2.52 / (1.89, 3.15) +3.78 |
| `chip` | 0.8 | Chips | (0.36, 0.6) +0.72 / (0.72, 1.2) +1.44 / (1.08, 1.8) +2.16 |
| `datum` | 0.6 | Data sheets (secondary) | (0.27, 0.45) +0.54 / (0.54, 0.9) +1.08 / (0.81, 1.35) +1.62 |
| `strip` | 0.5 | Strips | (0.225, 0.375) +0.45 / (0.45, 0.75) +0.9 / (0.675, 1.125) +1.35 |
| `sleeve` | 0.3 | Sleeves | (0.135, 0.225) +0.27 / (0.27, 0.45) +0.54 / (0.405, 0.675) +0.81 |
| `printed` | 0.06 | Printed marks barely lift | (0.027, 0.045) +0.054 / (0.054, 0.09) +0.108 / (0.081, 0.135) +0.162 |

`emptyShade` (light 0.22, dark 0.35): a record with no value is its series shaded this far toward the card it sits on (a printed stub).

Colors: `charts.paper.shadow`, `charts.paper.rim`, `charts.seam` ([color](color.md#seam-and-paper)); paper card colors ([color](color.md#paper-cards)).

### The visual language, condensed

Rules for paper-cut art and paper-style marks:

1. Every drawing tells its page's story; three things at most (a trio or a duo); chrome rides on an object.
2. Flat card, one tone per sheet: no outline, gradient, sheen, texture or thickness.
3. Depth comes only from sheets lifted off one another; light from the top left; shadow down and to the right as stacked unblurred copies, each wider and fainter. A shadow's depth is the same at any size.
4. Detail is cut through (holes show the sheet behind), not drawn on. Chunky shapes; no hairlines.
5. Objects in natural colors from Aura's palette; favor every color except primary (brand primary is for a rare impactful brand moment). Only charts use the chart palette.
6. One object, one part: reused, never redrawn.
7. Night is the same cards on a dark page: every card keeps its color (white stays white), the ground follows the page, shadows go darker, each sheet catches a rim of light along its top-start edge. Nothing inverts or dims.
8. Motion is one-shot and short (about 1.5 s), entrance only, complete and still at rest, snapped to rest under reduced motion.
9. Never crop a drawing or place it under words; it scales whole to its floor, then leaves at large text or tight space.

The paper-cut palette is an illustration palette, not Aura tokens, except where a card role maps to an Aura token (see paper cards in [color](color.md#paper-cards)).

### Paper glass

The paper scene's glass surface is built from layers, not a blur: a translucent white veil, a soft lifted shadow clipped to outside the sheet, inner light along the edges, and a one-point rim lit from the top-start. Card radius `radius.lg`, tray radius `radius.xl`; default padding for a card 16 horizontal / 20 vertical (`s4` / `s5`), for the tray 16 on the start, top and end and 4 at the bottom (`s4`, `s4`, `s4`, `s1`; footer links carry their own height). High contrast (Increase Contrast / Reduce Transparency) turns the veil into an opaque surface.

## Appendix: CSS custom properties (gallery export)

`aura-tokens.css` exports the `soft` radius scale and nothing for shadows or paper:

| CSS property | Token (soft scale) | Value |
|---|---|---|
| `--aura-radius-xs` | `radius.xs` | 6px |
| `--aura-radius-sm` | `radius.sm` | 10px |
| `--aura-radius-md` | `radius.md` | 14px |
| `--aura-radius-lg` | `radius.lg` | 20px |
| `--aura-radius-xl` | `radius.xl` | 28px |
| `--aura-radius-2xl` | `radius.2xl` | 36px |
| `--aura-radius-pill` | `radius.pill` | 999px |

## Reconciliation notes
- The radius usage table shows typical use; prefer the radius a component spec names.
