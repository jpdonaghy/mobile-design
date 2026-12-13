---
id: range-picker
kind: component
family: inputs-and-forms
name: "AuraRangePicker"
summary: "A slider with two handles for picking a range of steps, such as months or amounts."
status: review
size: L
logic: true
glass: true
deps: [paper, kicker, glass]
---
# AuraRangePicker

> A slider with two handles for picking a range of steps, such as months or amounts.

| | |
|---|---|
| Category | Forms (Aura files it under composites) |
| Tier | Composite · Inset |

## Purpose
A slider whose handles snap to the steps you give it. The two handles cannot cross, and a one-handle version picks an 'up to' limit.

**Use when**
- People pick a range on a scale, like a pay period, a price band or days of the week.
- People pick one 'up to' limit, with the one-handle version.

**Don't use when**
- There are 4 or fewer options. Use [Segmented control](segmented-control.md) or [Choice group](choice-group.md).
- People need to type an exact number. Use [Text input](text-input.md) or a stepper.

## Anatomy
1. Header (optional): kicker label at start, hint at end.
2. Rail stack: track pill, stop dividers, selection pill, anchor divider, ruler labels, thumb dots, value tags.
3. Thumbs (two, or one in single mode), each with a 44×44 hit box and a value tag above.
4. Readouts (optional): caption + value for start and end.

Part ids, back to front: `label`, `hint`, `track-pill`, `stop-divider`, `selection-pill`, `anchor-divider`, `ruler-label`, `hit-box`, `thumb-dot`, `value-tag`, `caption`, `value`.

Vertical order: header (+8 gap), rail stack, 8 gap, readouts.

## Variants
| `size` | Track height | Thumb dot | Track end inset |
|---|---|---|---|
| `md` (default) | `s5` = 20 | track − `s1` − `s1/2` = 14 | 10 |
| `lg` | `s6` = 24 | 18 | 12 |
Mode: range (default constructor, `values` = (low, high)) or `.single` (one value, fill from rail start, no low thumb/tag, readout shows only the start cell).

## Sizes / Dimensions
Let `T` = track height (20 / 24), `inset = T/2`, rail width `railW = W − 2·inset`.
| Part | Value |
|---|---|
| Stop x position | `inset + i/(n−1) × railW` (stops evenly spaced regardless of value spacing) |
| Track | full width `W`, height `T`, fully rounded (`radius.pill`), `surfaces.surface2` (`#F0F2F6` / `#26293D`), paper lift `printed` 0.06 |
| Stop divider | width `s1/4` = 1, height `T − 2·s1` (md 12; lg 16), top at `trackTop + s1 + 0.9`, `hairlines.lineStrong` (`#C1C5D0` / `#494F60`); drawn under the selection pill, at the end stops too, skipped at the anchor stop |
| Divider drop | 0.9 = half the selection shadow reach (strip lift 0.5 → bottom reach 1.8) |
| Selection pill | from `stopX(low) − T/2` to `stopX(high) + T/2` (single: from x 0), height `T`, pill radius, `brand.primary` (`#121524` / `#F0F2F6`), lift `strip` 0.5 |
| Thumb dot | square `dot` (14 / 18) circle, `brand.ink` (`#F0F2F6` / `#121524`), lift `card` 1.0 (dragging: `selected` 1.4) |
| Thumb hit box | `s8 + s1` = 44 square centred on the stop |
| Tag (value) | `labelSmall` 14/20 · 500, `ink.primary`, no container, height 20, gap `s1` (4) above the track; centred on its thumb, kept within 0..W |
| Anchor divider | width `s1/2` = 2, same top and height as the stop dividers, over the selection; colour `brand.ink` when the anchor stop is within the selected range, else `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) |
| Ruler labels | `bodySmall` 14/20 · 400, top = railCenter + T/2 + `s1` (4), centred on stop, clamped to 0..W; stop labels: `ink.primary` if stop within selection else `ink.secondary` (`#26293D` / `#DCDFE9`); anchor label: bold 700, `ink.primary` |
| Tag and ruler heights | measured from the text, so they scale with the user's text size; the numbers below are at 1x |
| Rail centre Y | `max(tagH + 4 + T/2, 22)` = md 34, lg 36 (at 1x text scale, tagH 20) |
| Stack height | `max(railCenterY + 22, hasRuler ? rulerTop + labelH : railCenterY + T/2)`: no ruler md 56 / lg 58; with ruler md 68 / lg 72 |
| Header | label `AuraKicker` colour primary (`ink.secondary` `#26293D` / `#DCDFE9`), `kicker` 14/20 · 500; hint `bodySmall` `ink.secondary` (`#26293D` / `#DCDFE9`) at the end; the label and the hint each take up to half the row and wrap; bottom aligned; then `s2` (8) gap |
| Readout cell | caption `kicker` 14/20 · 500 tabular figures `ink.secondary`; gap `s1/2` = 2; value `title` 20/24 · 500 `ink.primary`. Start cell at start, end cell at end (space-between); the cells wrap and keep at least `s2` (8) apart; single shows the start cell only |
| Paper shadow | see Elevation below |

Elevation (paper-cut lift `k`): the shape is overlaid by 3 unblurred shadow copies; copy `i` (1..3) is shifted by (0.45·k·i, 0.75·k·i) and grown by 0.9·k·i, filled with `charts.paper.shadow` (light `rgba(18,21,36,0.0706)` = `ink.primary` @ 7%; dark `rgba(5,7,11,0.1608)`), drawn only outside the shape. In dark mode a rim copy of `rgba(255,255,255,0.1608)` offset (−0.5, −0.6) sits under the shape. Shifts are in logical pixels and measured toward the end/bottom (mirrored in RTL).

## States
| State | Visual |
|---|---|
| Default | as above |
| Dragging (a thumb) | that thumb's dot lifts to `selected` 1.4 (bigger shadow) |
| Disabled | no opacity change; the rail is outlined (fill `surfaces.surface2`, 1 px `hairlines.line` border); the track keeps its printed lift; selection pill `ink.quaternary`, lift `printed` 0.06; dots `surfaces.surface` (`#FFFFFF` / `#1F222D`), flat; tags and readout values `ink.quaternary`; stop labels use the out-of-range colour, and the anchor label stays `ink.primary`; input ignored; slider semantics disabled |

## Layout & behaviour
- **Width**: fills available width; vertical size from the stack height above.
- **Step guard**: `minStep = T`. If `(stops − 1) > floor(railW / minStep)`, stride = `ceil((stops − 1) / maxSegments)`; keep stops 0, stride, 2·stride, ... and always the last. Value lookups snap to the nearest remaining stop.
- **Snapping**: value to index = nearest stop by absolute value difference. Two values that snap to one stop are shown one stop apart. Pointer x to index = `round(clamp((x − inset)/railW, 0, 1) × (n − 1))`.
- **Pointer down** anywhere on the rail (opaque): in range mode the nearer thumb is chosen by index distance (low wins ties), becomes the dragged thumb, jumps to the pressed stop and `onChangeStart` fires. In single mode the one thumb jumps. Pointer move updates the dragged thumb; up or cancel ends the drag and fires `onChangeEnd`.
- **Constraints**: low index in [0, high−1]; high index in [low+1, n−1]. `onChanged((low, high))` emits snapped stop values on every change. Haptic selection tick only when the stop index changes: a drag or a key ticks once for each change of stop, and an assistive step does not.
- **Tags**: each is centred over its thumb and clamped within the width; if the low and high tags (plus 2·`s1` gap) would overlap, they are pushed apart equally by the overlap, re-clamped to 0..W (shifting the other if one hits an edge).
- **Ruler**: shown when `showStopLabels` or an `anchor` exists; labels only for stops with a label (anchor label replaces the stop's own label).
- `showReadouts: false` removes readouts and their 8 gap.
- `tagFormat` affects tags only; `format` is used for readouts, semantics and the default tags.
- Default `format`: integer text if whole, else the double's text.

## Motion
No animation: thumbs, selection and tags jump to the stop; the drag lift is instant. Haptic selection tick per stop change.

## Accessibility
- Each thumb: slider node, enabled unless disabled; label = `"<label or 'Range'> <startLabel | endLabel>"`; value = `format(stop)`; increment/decrement move one stop (value announced as `format` of next/prev, clamped) and also fire `onChangeStart` then `onChangeEnd`, which bracket a drag or one assistive step; hit box 44×44.
- Tags are excluded from semantics (the thumb speaks the value).
- Colour is not the only cue: the selection is also a wider pill with labelled values.
- Keys: each handle is a Tab stop, the low one first. Up and the key toward the end move the focused handle one stop up; Down and the key toward the start move it one stop down. Home and End take it to the ends of its reach: a handle does not pass the other. Each press is one step, bracketed by `onChangeStart` and `onChangeEnd` as an assistive step is, and it ticks as a drag does. A key does nothing while a finger holds a handle. Disabled, the handles take no focus. Flat and glass alike. See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- Focus: keyboard focus draws the canonical ring round the handle, as a pill. The handle is the selection's round end with the dot in it (`T` across), so the ring stands 2 clear of that end. Round the dot alone it would lie on the selection, in the selection's own colour, and not be seen. In glass the ring goes round the lens where the lens is drawn larger than that end, open on its way to a stop.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `track-pill`, `selection-pill`, `stop-divider`, `anchor-divider` | As above, with their paper lift. They are what the lens bends. In glass they are painted in one picture; the track is the part `glass-rail` |
| `thumb-dot` | A lens, the part `glass-lens`. At rest it is the dot above: `brand.ink`, lifted as a card |
| `value-tag`, `ruler-label`, `hit-box` | As above |

- **Press and drag.** Pressing the rail picks a thumb as above and opens it. A press within half the hit box of a thumb is on it; one further away brings the thumb onto the finger over 0.25 s. Open, the thumb is a capsule wider than it is tall: 1.3 x as wide as it is tall, and as tall as the swollen track plus `s1` above and below (md 38.25 by 29.42, lg 43.82 by 33.70). The track swells, and the track's and the selection's edges are seen bent inside the lens's wall. The dragged dot's lift to `selected` is not used.
- **Following.** While it is dragged the open thumb follows the finger along the rail, between the limits above. The selection pill and the value tag follow with it. The value changes, with its tick, each time the thumb passes a stop's half way, as above.
- **Let go.** The thumb glides to its stop and closes to the dot once it is within 0.06 of the dot's width of the stop. `onChangeEnd` fires as above.
- **Two thumbs** do not join. The one in hand is drawn on top, and a closed thumb under an open one is seen through it.
- **Motion.** The glass springs. In `flat` nothing here animates; in `glass` only the open thumb, its hit box, the selection's end and its tag move with it.
- **Disabled.** No lens opens.
- **Stands in.** As the foundation says; opaque and reduced motion draw and move the picker as above, jumping from stop to stop.
- Estimated: the open thumb's size. No reference picture has been measured for the range picker.

## API
Default constructor:
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `stops` | `List<AuraRangeStop>` | required | Ascending snap points, at least two |
| `values` | `(double, double)` | required | (low, high) |
| `onChanged` | `ValueChanged<(double, double)>` | required | Snapped (low, high) on every change |
| `size` | `AuraRangePickerSize` | `md` | `md` / `lg` |
| `label` | `String?` | null | Header kicker text |
| `hint` | `String?` | null | End-aligned header text |
| `format` | `String Function(double)?` | null | Value to text for tags, readouts, a11y |
| `tagFormat` | `String Function(double)?` | null (uses `format`) | Tag-only text |
| `startLabel` | `String` | `'Min'` | Caption over the low readout |
| `endLabel` | `String` | `'Max'` | Caption over the high readout |
| `anchor` | `AuraRangeAnchor?` | null | Fixed reference marker |
| `showStopLabels` | `bool` | false | Show per-stop labels |
| `showReadouts` | `bool` | true | Show readouts |
| `onChangeStart` / `onChangeEnd` | `VoidCallback?` | null | Bracket a drag |
| `disabled` | `bool` | false | Draw the disabled look (see States) and ignore input |

`AuraRangePicker.single`: replaces `values`/`onChanged` with `value` (`double`) and `onChanged` (`ValueChanged<double>`); `startLabel` default `'Value'`; no `endLabel`. Other props as above.

Enum `AuraRangePickerSize`: `md`, `lg`.
Data classes: `AuraRangeStop` (`value` double required, `label` String?); `AuraRangeAnchor` (`value` double, `label` String, both required).

## Content guidelines
- Supply `format` so values read as the domain (a month, an amount, a weekday).
- Keep stop labels short; label every other stop if dense. Use the anchor for a fixed reference such as "TODAY".
- Drop readouts only when tags already say enough.

## Example
```dart
AuraRangePicker(
  label: 'PERIOD',
  stops: [for (var m = -6; m <= 6; m++) AuraRangeStop(value: m.toDouble())],
  values: _range,
  anchor: const AuraRangeAnchor(value: 0, label: 'TODAY'),
  format: (v) => monthLabel(v),
  onChanged: (r) => setState(() => _range = r),
)
```

## Related
- [AuraSegmentedControl](./segmented-control.md), [AuraChoiceGroup](./choice-group.md)
- [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md), [Color](../../foundations/color.md)
