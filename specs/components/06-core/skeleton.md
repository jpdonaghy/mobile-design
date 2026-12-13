---
id: skeleton
kind: component
family: core
name: "AuraSkeleton"
summary: "A placeholder block that shimmers while content loads."
status: built
size: S
logic: false
deps: []
---
# AuraSkeleton

> A placeholder block that shimmers while content loads.

| | |
|---|---|
| Category | Core |
| Tier | Atom · Inset |

## Purpose
A rounded block that shimmers to show loading, or stays still as a placeholder. Size it to the content it replaces so the page does not jump.

**Use when**
- Content is loading and you know its shape.
**Don't use when**
- Content is already on screen. Keep it and refresh it in place.
- The shape of what is coming is not known. Use a [Spinner](../00-primitives/spinner.md) with words.

## Anatomy
1. Container (`container`): the rounded block.

Part ids: `container`.

## Dimensions
| Item | Value |
|---|---|
| Width / height | required, logical px; fixed under loose constraints (a tight parent sets its size). With `textScaled`, the height is multiplied by the text scale, for a block that stands for a line of text |
| Radius | `radius.sm` (soft 10; sharp 4), or the `radius` override |
| Base fill | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) |
| Highlight | `hairlines.line` (`#DCDFE9` / `#393D50`) |

## States
| State | Visual |
|---|---|
| Animated (default) | Linear gradient `[base, highlight, base]` at stops 0, 0.5, 1 sweeps across the block. |
| Static (`animated: false`) or reduced motion | Flat `base` fill, same shape; no gradient. |

Shimmer geometry: the gradient runs horizontally, as wide as the block. With phase `t` going linearly from -1 to 2 over each cycle, the gradient starts at alignment x = `t - 1` and ends at `t + 1` (alignment -1 = left edge, +1 = right edge), so the highlight centre moves from the left edge (0% width) to 150% of the width and fully clears the block. Outside the gradient it is `base`. In a right-to-left layout the whole sweep is mirrored: the highlight starts at the right edge and travels left.

## Motion
| What | Duration | Curve |
|---|---|---|
| Shimmer sweep, repeating | `skeletonShimmer` 1680 ms per cycle | linear |

Reduced motion: no animation, static base fill.

## Accessibility
- A block adds no semantics, and the shimmer is never announced.
- `AuraSkeletonGroup` wraps the blocks of one region. It is one node with the label `semanticLabel` ("Loading pay statement"); the blocks inside it are hidden from screen readers. Once it has been on screen for `waitDelay` (1 s) it becomes a live region, so a short wait is never announced.
- When the content arrives, focus does not move. The screen says what loaded if that matters.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `width` | `double` | required | Placeholder width. |
| `height` | `double` | required | Placeholder height. |
| `radius` | `BorderRadius?` | null (`radius.sm`) | Corner override. |
| `animated` | `bool` | `true` | Run the shimmer. |
| `textScaled` | `bool` | `false` | Multiply the height by the text scale. |

`AuraSkeletonGroup`

| Name | Type | Default | Purpose |
|---|---|---|---|
| `semanticLabel` | `String` | required | What is loading. |
| `child` | `Widget` | required | The blocks of one region. |

## Content guidelines
Match the expected line or block height (for example 16 for a text line, 56 for a block). Use several skeletons to mirror a row's layout.

Use skeletons for the first load of a list, a card or a statement. Do not put a spinner over them: one wait gets one sign.

## Example
```dart
const AuraSkeleton(width: 200, height: 16)
const AuraSkeleton(width: 280, height: 56, animated: false)
```

## Related
[../../foundations/motion.md](../../foundations/motion.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md)
