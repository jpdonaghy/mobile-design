---
id: progress-ring
kind: component
family: banners-and-alerts
name: "AuraProgressRing"
summary: "A round progress ring that fills clockwise, with a number or label in the middle."
status: built
size: S
logic: false
deps: [paper, progress-bar]
---
# AuraProgressRing

> A round progress ring that fills clockwise, with a number or label in the middle.

| | |
|---|---|
| Category | Banners and alerts (progress) |
| Tier | Chart primitive · Inset |

## Purpose
A ring that fills clockwise from the top up to a percent. A big number or short label can sit in the middle.

**Use when**
- You show one percent or goal read, like savings or task completion.
- You want a small round readout with a headline number.
**Don't use when**
- You want a straight bar. Use [Progress bar](progress-bar.md).
- You show the parts of a whole.
- You show trends or compare ranges.

## Anatomy
1. **Track** - a full annulus (ring) in the tone's track colour, lifted by the paper `printed` level.
2. **Progress arc** - a round-capped stroke in the tone's colour along the ring's center line, lifted by the paper `strip` level.
3. **Center slot** (`child`) - centered inside the ring.

Part ids, back to front: `track`, `progress-arc`, `center-slot`.

## Variants
| Part | Light | Dark |
|---|---|---|
| Track, tone `brand` (default): `neutral.soft` | `#DCDFE9` | `#393D50` |
| Arc, tone `brand` (default): `brand.primary` | `#121524` | `#F0F2F6` |
| Paper shadow `charts.paper.shadow` | `#121524` @ 7.06% | `#05070B` @ 16.08% |
| Paper rim `charts.paper.rim` | transparent | `#FFFFFF` @ 16.08% |

`tone` (`AuraProgressTone`) sets the arc and the track together: `brand`, `neutral`, `positive`, `warning` or `negative`, with the colours of the bar's tone table ([progress-bar.md](progress-bar.md)). The caller picks it. `positive`, `warning` and `negative` come with words that say what the tone means.

## Sizes / Dimensions
| Part | Default | Notes |
|---|---|---|
| `size` | 160 | Square box, width = height. Previews use 120 and 80. |
| `thickness` | 12 | Previews pair 8 with size 80. |
| Outer radius | `size / 2` (80) | |
| Inner radius | `size / 2 - thickness` (68) | |
| Arc center-line radius | `size / 2 - thickness / 2` (74) | Stroke width = `thickness`, round caps and joins |
| Track lift | paper `printed` k = 0.06 | |
| Arc lift | paper `strip` k = 0.5 | |
| Start angle | -90 degrees (12 o'clock) | Sweep clockwise, `360 x value / 100` degrees |

Paper shadow: unblurred offset copies of the shape, as in [progress-bar.md](progress-bar.md) (3 copies, offset `(0.45 k i, 0.75 k i)`, grown by `0.9 k i` stroke; dark mode adds a rim copy offset `(-0.5, -0.6)`). For the arc k = 0.5, for the track k = 0.06.

## States
| State | Visual |
|---|---|
| Value <= 0 | Track only (no arc, no round cap dot) |
| 0 < value < 100 | Track + arc |
| Value >= 100 | A closed circle, with no seam caps |
| Interactive states | None |

## Layout & behaviour
- Fixed `size` x `size`. The ring does not fill or flex; the caller sizes it.
- `value` is clamped to 0-100. The ring is not mirrored in RTL: it always starts at 12 o'clock and runs clockwise.
- The child is centered in the box over the ring. The usable hole is `size - 2 x thickness` (136 default). The child is not constrained or clipped.
- A new `value` moves the arc to the new place (Motion). The value a ring is first built with is drawn at once: it never grows from zero on arrival.
- Typical center content: `title` role (20/24 · 500 display, `ink.primary`) for the number and `bodySmall` (14/20 · 400, `ink.secondary`) for a caption, as in the preview ("73%", "on track").

## Motion
| What | Duration | Curve |
|---|---|---|
| Arc to a new value | `ringFill` 500 ms | `easeOut` |

Reduced motion: the arc jumps to the new value.

## Accessibility
- The ring node's label is `semanticLabel`, which names what is measured ("Savings goal"). Its value is `semanticValue` when given ("62%, $1,240 of $2,000"), else the percent truncated toward zero (e.g. 73.9 reads `73%`; truncated, not rounded, unlike the bar). Not a live region: callers stepping the value must announce changes themselves.
- The child is a separate node; avoid duplicating the percent in the child's label.
- Color is not the only signal when the center shows the number.
- In every tone the arc clears 3:1 against its track and against the surface, light and dark.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `value` | `double` | required | Percent 0-100, clamped. |
| `size` | `double` | 160 | Outer diameter. |
| `thickness` | `double` | 12 | Ring width. |
| `tone` | `AuraProgressTone` | `brand` | Arc and track colours: `brand`, `neutral`, `positive`, `warning`, `negative`. |
| `semanticLabel` | `String` | required | Names what is measured. |
| `semanticValue` | `String?` | null | Spoken value, in place of the percent. |
| `child` | `Widget?` | null | Centered readout. |

## Content guidelines
- Put the one headline figure in the center ("73%") with a short caption; keep it within the hole.
- One ring per goal; for several parts use a donut or composition bar.
- One ring a screen at most, for the number the screen is about. Everywhere else use a bar.

## Example
```dart
AuraProgressRing(
  value: 73,
  size: 120,
  semanticLabel: 'Savings goal',
  child: Column(mainAxisSize: MainAxisSize.min, children: [
    Text('73%', style: aura.typography.title(color: aura.colors.ink.primary)),
    Text('on track', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
  ]),
)
```

## Reconciliation notes
The ring's default arc is `brand.primary`. An earlier description has a slot; this spec draws a track sheet plus a lifted strip.

## Related
- [progress-bar.md](progress-bar.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md)
