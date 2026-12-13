---
id: paper
kind: primitive
family: primitives
name: "AuraPaper (paper-cut sheet and strip rendering)"
summary: "How charts draw each mark as a lifted sheet of card with hard shadows."
status: built
size: L
logic: true
deps: []
---
# AuraPaper (paper-cut sheet and strip rendering)

> How charts draw each mark as a lifted sheet of card with hard shadows.

| | |
|---|---|
| Category | Primitives |
| Tier | Internal rendering primitive |

## Purpose
The way charts and a few controls are drawn, as if each mark were cut from card and laid over the one behind. Depth comes from how far a sheet is lifted, and shadows are never blurred.

**Use when**
- You are drawing a chart mark, such as a bar, slice, line or dot.
- A callout on a chart needs depth.

**Don't use when**
- You want a blurred shadow. This look uses hard-edged shadows only.

## Visual language
- Each layer is one sheet of solid-colour card; the colour goes right through, so there is no outline and no edge of another colour.
- Detail is made by cutting: a hole shows the sheet behind. A shape inside a hole is its own sheet laid back on.
- Depth comes from spacing (lift), not complexity. One light throws every shadow, down and toward the end; a larger gap throws a longer shadow. At night the lit top/start edge picks up a thin light rim.
- Shadows are stacked, hard-edged copies of the outline, never blurred. Colour restraint: series colours are locked to their series; emphasis is shade (opacity), not hue.

## Tokens

### Geometry (`aura.shadows.paper`, same for every palette/brightness)
| Token | Value | Meaning |
|---|---|---|
| `copies` | 3 | Number of shadow copies |
| `copyX` | 0.45 | Horizontal shift per copy per unit of `k` |
| `copyY` | 0.75 | Vertical shift per copy per unit of `k` |
| `spread` | 0.9 | Outline growth (stroke width) per copy per unit of `k` |
| `rim` | (-0.5, -0.6) | Offset of the night rim copy, absolute (not scaled by `k`, not mirrored in RTL) |

### Lift ladder `k` (units are logical px of shift per copy)
| Token | `k` | Used for |
|---|---|---|
| `card` | 1.0 | A chart's main sheet, callouts cut from ink card |
| `datum` | 0.6 | Bars, segments, slices (secondary sheets) |
| `selected` | 1.4 | The selected datum (stands highest) |
| `chip` | 0.8 | Points, dots, swatches, markers, legend swatches |
| `strip` | 0.5 | Lines (strips) and thin progress fills |
| `sleeve` | 0.3 | A thin sleeve/connector strip |
| `printed` | 0.06 | Tracks, rails, grounds, gridlines, washes, bands (barely lifted) |
| `inactive` | 0.55 | **Opacity**, not a lift (`aura.shadows.paper.inactive`, beside the geometry, not with the lifts): peers of a selected datum are the same sheet at 55% opacity, shadow included |

### Shadow and rim colours (`colors.charts.paper`)
| Token | Light | Dark |
|---|---|---|
| `shadow` (per copy) | `rgba(18, 21, 36, 0.0706)` (`ink.primary` at about 7%) | `rgba(5, 7, 11, 0.1608)` (night scrim, 16%) |
| `rim` | `rgba(255, 255, 255, 0.0)` (none by day) | `rgba(255, 255, 255, 0.1608)` (white 16%) |
| `emptyShade` | 0.22 | 0.35 |

`emptyShade`: the amount of `charts.emphasis.primary` mixed into `surfaces.surface` for an **empty** bar slot (`color = lerp(surface, emphasis.primary, emptyShade)`), drawn at lift `printed`. Palette `black` uses `rgba(0,0,0,...)` shadows with the same alphas.

### Paper cards (`PaperCardRole`, palette `paperCards`; always the **light** palette so a card keeps its colour at night)
| Role | Token | Cool | Black |
|---|---|---|---|
| `white` | `surfaces.paper` | `#F8F9FB` | `#F7F7F7` |
| `pale` | `surfaces.surface2` | `#F0F2F6` | `#F0F0F0` |
| `ink` | `ink.primary` | `#121524` | `#000000` |
| `slate` | `ink.tertiary` | `#494F60` | `#404040` |
| `accent` | `brand.accent` | `#334DC7` | `#334DC7` |
| `kraft` | `lerp(surfaces.paper, brand.accent, 0.52)` rounded to 8 bits/channel | `#92A0E0` | `#919FDE` |
| `positive` | `positive.color` | `#026035` | `#026035` |
| `positiveSoft` | `positive.soft` | `#DFF6EB` | `#DFF6EB` |
| `negative` | `negative.color` | `#820500` | `#820500` |
| `series3` | `charts.categorical.series3` | `#006E7C` | `#006E7C` |
| `series4` | `charts.categorical.series4` | `#A18558` | `#A18558` |
| `series5` | `charts.categorical.series5` | `#6848A8` | `#6848A8` |

`series3..5` exist only for drawings of a chart.

## Anatomy
Parts of `AuraPaperSheet`, each the size of its box: shadow, rim, face.

Part ids, back to front: `shadow`, `rim`, `face`.

## Contract (algorithm)

The public pieces are `AuraPaperPainter` (`sheet`, `shadowOf`, `liftOf`, `strip`, and `AuraPaperPainter.of(canvas, theme)`), `PaperCardRole.resolve(paperCards)`, `AuraPaperReach` (`offset(k, i)` and `reach(k)` on the geometry), the helpers below and `AuraPaperSheet`.

Let `g = aura.shadows.paper`, `shadow`, `rim` = `colors.charts.paper.*`. `fade(c, o) = c` with alpha multiplied by `o`. Shift of copy `i` (1-based, 1..3): `offset(k,i) = (g.copyX*k*i, g.copyY*k*i)`.

All shadow copies are drawn with **normal source-over** at one opacity each (no off-screen layer). Copies overlap, so alpha accumulates toward the sheet (up to three layers deep near the face).

### sheet(path, color, k, opacity=1)
Opacity is clamped to 0..1.
```
if opacity <= 0: return
if k > 0:
    shadowOf(path, k, opacity)
    rim(path, opacity, style=fill)
fill(path, fade(color, opacity))        // path may contain holes: use even-odd fill
```

### shadowOf(path, k, opacity)  (sheet shadow without a face)
```
if k <= 0 or opacity <= 0: return
ink = fade(shadow, opacity)
for i in 1..g.copies:
    copy = path shifted by offset(k, i)
    fill(copy, ink)
    // grown outline: a stroke centred on the copy outline, clipped to OUTSIDE the copy,
    // so the grown ring and the copy fill never overlap (each pixel composites once per copy)
    strokeWidth = g.spread * k * i              // grows outward by half of it
    outside = difference(rect(copy.bounds inflated by strokeWidth + 1), copy)
    clip(outside); stroke(copy, ink, strokeWidth, join=round); unclip
```

### strip(path, color, width, k, opacity=1)  (round-capped, round-joined band of card `width` wide)
A strip of no width draws nothing.
```
if opacity <= 0: return
if k > 0:
    ink = fade(shadow, opacity)
    for i in 1..g.copies:
        stroke(path shifted by offset(k, i), ink, width = width + g.spread*k*i,
               cap=round, join=round)
    rim(path, opacity, style=stroke(width, round cap/join))
stroke(path, fade(color, opacity), width, cap=round, join=round)
```
No clipping is needed: a strip's stroke never overlaps itself.

### rim(path, opacity, style)
```
if rim.alpha == 0: return                  // by day nothing is drawn
draw(path shifted by g.rim, fade(rim, opacity), style)   // under the face, toward top-start
```

### liftOf(path, k, opacity) = shadowOf + rim, without the face (for a face drawn by another widget or chart library).

### Reach (room a clipping host must keep)
`reach(k)` clamps `k` at 0.
```
grow  = g.spread * k * g.copies / 2
left  = -g.rim.dx = 0.5        top = -g.rim.dy = 0.6
right = g.copyX * k * g.copies + grow
bottom= g.copyY * k * g.copies + grow
```
Example at `k = chip` 0.8: grow 1.08; right 1.08 + 1.08 = 2.16; bottom 1.8 + 1.08 = 2.88.

### Helpers
- `auraPaperRRect(rect, radius)`: rounded rect, radius capped at `min(radius, shortestSide/2)`.
- `auraPaperRRectFrom(rrect)`: rounded rect with per-corner radii. Radii that do not fit are scaled down.
- `auraPaperArc(center, inner, outer, start, sweep, fillet)`: annular sector, clockwise from `start` (radians, 0 = 3 o'clock). `sweep <= 0` or `outer <= inner`: empty. Full circle (`sweep >= 2pi - 1e-6`): even-odd ring (outer oval + inner oval). Otherwise corners filleted with radius `r = max(0, min(fillet, (outer-inner)/2, sweep*inner/2))`; corner angles `aOut = r/outer`, `aIn = r/inner` (0 if `inner = 0`). Path: start at `(outer - r)` on the start ray, quadratic corner (control at `outer` on the start ray) to `outer` at `start + aOut`, arc along `outer` for `sweep - 2*aOut`, quadratic corner to `(outer - r)` on the end ray, line to `(inner + r)`, quadratic corner to `inner` at `end - aIn`, arc back along `inner` by `-(sweep - 2*aIn)`, quadratic corner to `(inner + r)` on the start ray, close.
- `auraPaperDashes(paper, path, color, width, dash, gap, k)`: a dashed line is a row of separate strips (no stroke dashes). For each contour, for `d` from 0 step `dash + gap` while `d < length`: strip of the sub-path `[d + width/2, min(length, d + dash - width/2)]` (insetting by `width/2` because round caps add that much). It takes an extra `opacity`. A dash no longer than its caps is drawn as a round dot of card at the dash middle.

### AuraPaperSheet widget
`AuraPaperSheet(color, k, borderRadius = zero, opacity = 1, child)`: paints `sheet(roundedRect(bounds, borderRadius resolved for text direction), color, k, opacity)` behind `child`. Nothing is painted for an empty size. Repaints when colour, `k`, radius, opacity or paper colours change.

The widget paints the same pixels as one `sheet(...)` call, as three nested painters: shadow, rim, face. That is what lets the gallery pull the pieces apart.

## States
Selection of a datum: selected sheet lifts to `selected` (1.4), peers fall to `opacity = inactive` (0.55) with their shadows. Donut interpolates `k` from `datum` to `selected` by the selection extent. Empty slots: `emptyShade` mix, lift `printed`.

## Motion
The primitive has no motion of its own; callers animate `k` / `opacity`.

## Accessibility
Decorative paint only; the charts that use it carry their own semantics. Because shadow is a hard-edged tint (7% day, 16% night) it is not relied on to convey meaning.

## Used by
- Charts: `AuraLegend`, `AuraCompositionBar`, `AuraProgressBar` ([../05-banners-and-alerts/progress-bar.md](../05-banners-and-alerts/progress-bar.md)), `AuraProgressRing` ([../05-banners-and-alerts/progress-ring.md](../05-banners-and-alerts/progress-ring.md)), `AuraDonut`, `AuraDotScale`, `AuraSpanTrack`, `AuraMetricBars`, `AuraLineChart`.
- Controls: `AuraRangePicker` ([../02-inputs-and-forms/range-picker.md](../02-inputs-and-forms/range-picker.md)) draws its selection marks as paper sheets.
- `AuraActionRow` action art uses `AuraPaperPainter.strip` and `PaperCardRole` colours for its illustrations.

## Not included
A login-only backdrop, a city and glass are out of scope.

## Reconciliation notes
- The `shadow` colour is `ink.primary` at about 7%, which resolves to `rgba(18, 21, 36, 0.0706)` (the Dart constant for one palette is written as ARGB `0x12161A26`). Use the resolved value.
- The rim offset is a fixed physical offset (up and to the left in screen space); it is not mirrored in RTL even though an earlier description calls it top-start.

## Related
- [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md), [../../foundations/color.md](../../foundations/color.md)
