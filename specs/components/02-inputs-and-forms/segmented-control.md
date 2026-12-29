---
id: segmented-control
kind: component
family: inputs-and-forms
name: "AuraSegmentedControl"
summary: "Switches the same content between two or three views, with a sliding highlight."
status: review
size: M
logic: false
glass: true
deps: [pressable, glass]
---
# AuraSegmentedControl

> Switches the same content between two or three views, with a sliding highlight.

| | |
|---|---|
| Category | Navigation (behaves as a control) |
| Tier | Navigation · Inset |

## Purpose
A full-width row of two or three labels where one is selected, with a thumb that slides to it. It draws the same content another way.

**Use when**
- One screen shows the same content two or three ways, like a list or a grid.
- It goes once per screen, under the main block and above the content.

**Don't use when**
- The choices are places in the app. Use [Nav pill](../10-navigation/nav-pill.md).
- The choices filter the same content. Use [Chip rail](../04-chips-badges-avatars/chip-rail.md).
- Each choice is a section with content of its own. Use [Tabs](../10-navigation/tabs.md).
- It picks a time period, like week or month.

## Anatomy
1. Frame: full width, 48 tall (tap-target height).
2. Track: a 44 tall pill centred in the frame.
3. Thumb: a 38 tall pill, one segment wide, that slides within the track.
4. Segment buttons (2 or 3 equal columns) with text labels.

Part ids, back to front: `frame`, `track`, `thumb`, `segment`, `label`.

## Variants
None. Segment count is 2 or 3 (throws otherwise).

## Sizes / Dimensions
| Part | Value |
|---|---|
| Frame height | `standardTapTarget` 48 (each segment's hit area is 48 tall) |
| Track height | `segmentedControlTrackHeight` 44 |
| Track fill | `surfaces.surface2` (`#F0F2F6` / `#26293D`); no border |
| Track radius | `radius.pill` on every radius scale (22 at the standard track height) |
| Inset (track to thumb, track to segments) | `segmentedControlInset` 3 |
| Thumb size | `(width − 2 × 3) / n` wide × 38 tall (track − 2 × inset) |
| Thumb fill | `surfaces.paper` (`#F8F9FB` / `#13151D`) |
| Thumb border | `segmentedControlThumbBorder` 1, `hairlines.line` (`#DCDFE9` / `#393D50`) |
| Thumb radius | `radius.pill` on every radius scale (19 at rest) |
| Thumb shadow | elevation level 1: `0 1px 2px rgba(15,18,26,.0392), 0 1px 3px rgba(15,18,26,.0392)` |
| Segment | equal share of the inner width `(W − 6)/n`; tint wash clipped to the thumb radius |
| Label | `labelSmall` 14/20 · 500, one line, no wrap, ellipsis, centred |
| Label side padding | `spacing.s2` (8), so the ellipsis stays off the thumb edge |

## States
| State | Label | Other |
|---|---|---|
| Unselected | `ink.secondary` (`#26293D` / `#DCDFE9`) | |
| Selected | `ink.primary` (`#121524` / `#F0F2F6`) | thumb sits behind it |
| Pressed | | `ink.primary` @ 6% wash clipped to the segment (thumb radius); instant in, 120 ms ease-out out; haptic selection tick |
| Focused | | Keyboard only: the canonical ring round the track, on the track's radius |
No disabled state. The control is always controlled.

## Layout & behaviour
- Tap a segment: `onChange(segment.id)` (also when already selected).
- Keys: the control is one Tab stop. Left and Right choose the neighbouring segment, the way they point, and go round at the ends. Down does what the key toward the end does, and Up the other. Home and End choose the first and the last. A key that lands on the selected segment calls nothing. See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- Segment buttons overlay the track; thumb is behind labels.
- RTL: first segment at the right; thumb offset is mirrored.
- Validation: 2 or 3 segments, unique non-empty ids, non-empty labels, `value` must match a segment id (all throw).

## Motion
| What | Duration | Curve |
|---|---|---|
| Thumb slide | `segmentedControlThumb` = `durMedium` 220 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Label colour change | `segmentedControlLabel` 150 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
Reduced motion: thumb slide 0 ms; label colour keeps 150 ms.

## Accessibility
- Group: container with explicit child nodes; label = `semanticLabel` (localized, e.g. "Views").
- Segment: button, selected, mutually exclusive, label = segment label.
- Hit area 48 tall x column width.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `track` | As above in a page's flow. Where the control floats over a page, a pane tinted `surfaces.surface2` |
| `thumb` | A lens. At rest it is the thumb above: `surfaces.paper`, the 1 `hairlines.line` border, shadow level 1. Over a pane the thumb at rest is glass too: 0.72 of its colour in light and 0.62 in dark, with 0.45 of the glass's light. Over a pane the lens takes `landLight` 0.7, the soft light of a lens that lands |
| `label` | Beneath the lens `ink.secondary`, on it `ink.primary`. Seen through the open lens a label takes whichever of the two reads better on the track |
| `segment` | The whole track is one gesture target, and each segment is a semantic button. The lens opening is the pressed state, so there is no press wash |

- **Part ids.** In glass the part ids are `frame`, `glass-rail` and `glass-lens`.
- **Shape.** The track and thumb keep their fully rounded ends in flat and glass materials. The open lens stays pill-shaped as it grows.
- **Press.** Holding a segment opens the lens over it. Open, the thumb grows by 35% of its height and 12% of its width, the track swells, and the track's edge is seen bent inside the lens's wall.
- **Drag.** The thumb can be dragged along the track. Let go, it glides to the nearest segment and `onChange` fires once, for the segment it lands on.
- **Tap.** A tap glides the thumb to the segment tapped, however long the press was held. A tap on the selected segment still calls `onChange`.
- **Motion.** The glass springs replace `segmentedControlThumb`. The label colour follows the lens, so `segmentedControlLabel` is not used.
- **Keys.** As above. The ring is drawn round the track, and a key sends the lens travelling as a tap does.
- **Stands in.** As the foundation says. Opaque and reduced motion draw and move the control as above.
- Ported from the open-source model: the growth of the open thumb. Estimated: the thumb's rest values over a pane.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `segments` | `List<AuraSegmentedControlSegment>` | required | Two or three short text-only segments |
| `value` | `String` | required | Selected segment id |
| `onChange` | `ValueChanged<String>` | required | Tapped segment id |
| `semanticLabel` | `String?` | null | Localized group name |

`AuraSegmentedControlSegment`: `id` (String, required, unique non-empty), `label` (String, required, non-empty).

## Content guidelines
- Short, text-only, parallel labels (one word where possible); they never wrap.
- Use once per screen; the screen swaps content with a keyed swap and keeps each scope's state.

## Example
```dart
AuraSegmentedControl(
  segments: const [
    AuraSegmentedControlSegment(id: 'list', label: 'List'),
    AuraSegmentedControlSegment(id: 'board', label: 'Board'),
    AuraSegmentedControlSegment(id: 'map', label: 'Map'),
  ],
  value: view,
  onChange: (id) => setState(() => view = id),
  semanticLabel: 'Views',
)
```

## Related
- [AuraBinaryChoice](./binary-choice.md), [AuraSwitch](./switch.md)
- [Motion](../../foundations/motion.md), [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md)
