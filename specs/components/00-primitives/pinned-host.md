---
id: pinned-host
kind: primitive
family: primitives
name: "Pinned host (AuraPinnedScope, AuraFold, AuraMeasureSize)"
summary: "How a screen and its pinned bar work together, plus two helpers for shrinking it."
status: built
size: L
logic: true
deps: []
---
# Pinned host (AuraPinnedScope, AuraFold, AuraMeasureSize)

> How a screen and its pinned bar work together, plus two helpers for shrinking it.

| | |
|---|---|
| Category | Primitives (layout) |
| Tier | Internal contract |

## Contract

### Host interface (`AuraPinnedHost`, provided by `AuraScreen` through `AuraPinnedScope(host, controller)`)
| Member | Meaning |
|---|---|
| `controller` | The screen's scroll controller; its offset drives the collapse |
| `reportExtents(open, compact)` | The pinned widget reports its open and compact heights as laid out. The screen pads the children by `open` and uses `open - compact` as the collapse range |
| `attachStepper(s)` / `detachStepper(s)` | The rail registers an `AuraPinnedStepper` (`canStep(direction)`, `step(direction)` which selects the neighbour and plays the step haptic). On detach the screen forgets the extents after the frame and re-measures whatever replaced it |
| `selectionChanged()` | The rail's selection changed; a compact rail stays compact (the page jumps to the collapse range if scrolled beyond it) |

`AuraPinnedScope.maybeOf(context)` returns the host or null; a rail binds only when its variant is pinned. A new controller notifies dependants. A pinned widget that reports no extents (anything that is not a rail) is measured instead: its height pads the children.

### Step thresholds (shared by screen page-swipe and the rail's own drag/wheel)
| Constant | Value | Meaning |
|---|---|---|
| `auraPinnedCommitDistance` | 30 px | Horizontal travel that commits a step |
| `auraPinnedFlickVelocity` | 400 px/s (0.4 px/ms) | A faster swipe commits regardless of distance |
| `auraPinnedSignalQuietGap` | 150 ms | After a step from wheel/trackpad scroll events, further same-direction events are ignored until they pause this long |

`auraPinnedStepFor(dx, direction)`: `0` when `dx == 0`; else `+1` (next item) when travel is toward the start edge, `-1` when toward the end edge. LTR: `dx < 0` gives `+1`; RTL: `dx > 0` gives `+1`.

`auraPinnedRubberBand(excess, limit)`: `0` if `excess <= 0`, else `limit * excess / (excess + limit)` (approaches `limit`, never reaches it). Page swipe uses `limit = touchTarget` 44. A negative `limit` is a programming error.

### Collapse progress
`p = clamp(pageOffset / (open - compact), 0, 1)`, `0` = open, `1` = compact. With `open <= compact` the bar is open at offset 0 and compact at any offset above 0. `auraPinnedProgress(offset, open, compact)` gives `p`. The rail also reports an `underlap` flag when `pageOffset > range + 0.5` (content scrolled under the compact bar). `auraPinnedUnderlap(offset, open, compact)` gives the flag.

### AuraStandaloneActionsScope
Presence-only inherited scope. `AuraSectionHeaderActions` read it: actions standing on their own row (under a pinned rail) **centre in their 44 touch target** instead of aligning to a text baseline. The rail wraps its actions row in it. (Related: [section-header-scope.md](section-header-scope.md), centred-actions scope.)

## AuraFold
Lays its child out at **full natural size**, then keeps `factor` of it along an axis and **clips** the rest. Used to collapse content (and height/width in layout) smoothly while the child never re-wraps.

Props: `factor` (0..1, clamped; a NaN factor is treated as 0), `axis` (vertical default), `anchorEnd` (keep the end instead of the start), `foldsWidth` (vertical fold also scales width by `factor`).

Algorithm:
```
childConstraints (vertical): minHeight 0, maxHeight inf, (minWidth 0 if foldsWidth)
childConstraints (horizontal): minWidth 0, maxWidth inf
   (the cross axis keeps the incoming min and max; vertical also keeps the incoming maxWidth,
    and with foldsWidth takes maxWidth / factor, unbounded at factor 0: the room the child had
    before its width was folded)
child laid out at those constraints  -> childSize
size = constrain(
   vertical:   (childW * (foldsWidth ? factor : 1), childH * factor)
   horizontal: (childW * factor,                    childH))
offset (vertical):   (rtl ? size.w - childW : 0, anchorEnd ? size.h - childH : 0)   // x only matters with foldsWidth: it keeps the reading start
offset (horizontal): keepRight = anchorEnd XOR rtl
                     (keepRight ? size.w - childW : 0, 0)
paint: factor <= 0 -> nothing; factor >= 1 -> child unclipped; else child clipped to Rect(0,0,size)
hit test: only inside the folded size
```
- Intrinsic sizes scale with the factor (vertical: heights by `factor`; widths by the width factor), so a fold inside an equal-height row shrinks the row too. A horizontal fold never goes below the child's natural width times `factor`. With `foldsWidth` the child is laid out, and its height queried, at the **unfolded** width, the given width over `factor`. So a folded width never makes text wrap, in a parent that is as wide as the fold too: a cell sized by its folded lines is one. A line that already wraps when open gets more room as it folds and may come back to fewer lines part way.
- It has no timing of its own; callers drive `factor` (the rail uses `1 - p`).

### Rail usage (geometry the fold participates in)
- Label/actions block: `AuraFold(factor: 1 - p)` around `Opacity(1 - p)`; excluded from focus and semantics when fully folded (`p >= 1`). The strip's top padding lerps `s3` 12 to `s2` 8 with `p`.
- Cell text lines: `AuraFold(factor: 1 - p, foldsWidth: true)` with `Opacity(1 - p)`, so a folded line stops holding its cell wide.
- Compact inline amount for the selected cell: `AuraFold(axis: horizontal, factor: p)` with `Opacity(p)` and `s2` 8 start padding.

## AuraMeasureSize
Wraps a child and reports its laid-out `Size` through `onSize` **after the frame** whenever it changes (not on every layout). `AuraScreen` uses it to measure the pinned widget; the rail uses it to measure its open and compact blocks.

## Motion
None of its own. The settle/slide animations of the host are in [screen.md](screen.md) (180 ms `decelerate`).

## Accessibility
A folded-away region is removed from focus and semantics by the caller; the host keeps the hidden first frame in the semantics tree so a live region announces once.

## Used by
`AuraScreen` ([screen.md](screen.md)) (host), `AuraSequenceRail` (pinned variant: scope, stepper, thresholds, fold, measure), `AuraSectionHeaderActions` (standalone-actions scope).

## Related
- [screen.md](screen.md), [section-header-scope.md](section-header-scope.md)
