---
id: progress-bar
kind: component
family: banners-and-alerts
name: "AuraProgressBar"
summary: "A thin bar that fills to show progress, or slides across when progress is unknown."
status: built
size: M
logic: false
deps: [paper]
---
# AuraProgressBar

> A thin bar that fills to show progress, or slides across when progress is unknown.

| | |
|---|---|
| Category | Banners and alerts (progress) |
| Tier | Atom-level chart primitive · Inset |

## Purpose
A rounded bar that fills from the start edge as work gets done or an amount is used. It can carry its own words: a label, the amount, or the percent over the end of the fill. With no value it shows a band that slides across instead.

**Use when**
- You show how much of one thing is done or used, like an upload, hours taken or a goal.
- Work runs for a few seconds and you cannot measure how far along it is.
**Don't use when**
- You want a round readout with a number in the middle. Use [Progress ring](progress-ring.md).
- You compare the parts of a whole.
- You show which page of a set someone is on. Use [Page indicator](../10-navigation/page-indicator.md).

## Anatomy
1. **Label** (optional) - names what is measured.
2. **Value text** (optional) - the amount in words, at the end of the label's row.
3. **Tip** (optional) - the percent, over the end of the fill.
4. **Track** - a pill sheet in the tone's track colour.
5. **Fill** (determinate) or **band** (indeterminate) - a pill sheet in the tone's colour, lifted over the track.
6. **Paper shadow** - small unblurred shadow copies below and to the end of the fill. The sheets draw it; it is not a named part.

Part ids, back to front: `label`, `value-text`, `tip`, `track`, `fill`, `band`.

## Variants
| Mode | Trigger | Look |
|---|---|---|
| Determinate | `value` non-null (clamped to 0..1) | Fill grows from the logical start edge; width = `value` x track width, never narrower than the track is tall once `value` is above 0 |
| Indeterminate | `value` null | Band 30% of the track width slides across on a loop |

Tone (`AuraProgressTone`; the ring takes the same five):

| Tone | Fill / band | Track | Use it for |
|---|---|---|---|
| `brand` (default) | `brand.primary` `#121524` / `#F0F2F6` | `neutral.soft` `#DCDFE9` / `#393D50` | The default: uploads, steps, tasks |
| `neutral` | `ink.tertiary` `#494F60` / `#C1C5D0` | `neutral.soft` `#DCDFE9` / `#393D50` | An amount with no good or bad meaning |
| `positive` | `positive.color` `#026035` / `#8BD5AD` | `positive.soft` `#DFF6EB` / `#102A22` | Done, when finishing is good news |
| `warning` | `warning.color` `#772900` / `#FFC17B` | `warning.soft` `#FCECDB` / `#332319` | Close to a limit, about 85% or more |
| `negative` | `negative.color` `#820500` / `#FFABA6` | `negative.soft` `#FFE5E7` / `#351B22` | Failed, denied or over a limit |

The `brand` and `neutral` tracks share the neutral tint, so an empty track reads on the page and on a card (1.26:1 and 1.33:1 in light). The other three tracks are their tone's own tint. There are no other tones: every colour here sits on a ramp.

The caller picks the tone; the bar never changes it by itself. `positive`, `warning` and `negative` always come with words that say what the tone means ("Complete", "Close to the limit", "Over balance").

| Size (`AuraProgressBarSize`) | Track height | Use it for |
|---|---|---|
| `thin` | `progressBarTrackThin` 4 | Rows and cards |
| `standard` (default) | `progressBarTrackHeight` 8 | Screens |
| `thick` | `progressBarTrackThick` 12 | A headline read |

Label position (`labelPosition`; it needs a `label`):

| Position | Look |
|---|---|
| `header` (default) | The label at the start and the value text at the end of one row above the track |
| `aboveFill` | The tip above the track, centred on the end of the fill. The label is spoken and not shown |
| `none` | The label alone above the track, with no value text and no tip |

With no `label` the bar is the track alone, whatever the position.

| Part | Light | Dark |
|---|---|---|
| Paper shadow `charts.paper.shadow` | `#121524` @ 7.06% | `#05070B` @ 16.08% |
| Paper rim `charts.paper.rim` | transparent (none) | `#FFFFFF` @ 16.08% |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Track height | By size: 4, 8 or 12. Fixed: it does not follow density or text size |
| Width | fills the parent |
| Radius | pill (`radius.pill` 999, capped to half the track height) on the track, the fill and the band |
| Smallest fill | Any `value` above 0 draws a fill at least as wide as the track is tall, so 1% still shows as a dot |
| Words to track | `progressBarLabelGap` 6 |
| Label | `bodySmall` 14/20 · 500, `ink.primary`; wraps |
| Value text | `bodySmall` 14/20 · 400, `ink.secondary`, tabular figures; at least `s2` 8 after the label, and under it at the start edge when the two do not fit one row |
| Tip | `metadata` 12/16 · 500, `ink.secondary`, tabular figures; `progressBarTipGap` 2 above the track |
| Tip position | Centred on the end of the fill, and held inside the track: near the start its start edge stops at the track's start edge, near the end its end edge stops at the track's end edge. It slides there without a jump |
| Track lift | paper `printed` k = 0.06 |
| Fill lift | paper `strip` k = 0.5 |

Paper shadow geometry (shared constants): 3 unblurred copies of the shape's outline, copy `i` (1..3) offset by (0.45 x k x i, 0.75 x k x i) and grown (all sides) by 0.9 x k x i / 2 more per side (stroke width 0.9 x k x i), drawn in the paper shadow color, visible only outside the shape's own outline. For the fill (k 0.5) that is offsets (0.225, 0.375), (0.45, 0.75), (0.675, 1.125) and an extra growth of 0.45, 0.9, 1.35 total stroke width. In dark mode a rim copy of the shape, offset (-0.5, -0.6), is drawn in the rim color behind the face to light the top-start edge. Reference render: a hairline soft shadow about 1.35 wide at the end and 1.8 tall below the fill. An equivalent single `box-shadow` of roughly `0.5px 1px 1px` in the paper shadow color is an acceptable approximation, but the unblurred hard-edge copies are the intent.

Clip: the bar clips to its own box at the start and top, and allows 1.35 past the end (determinate only) and 1.8 below for the shadow. Indeterminate clips at the track's end so the band never shows beyond the track.

## States
| State | Visual |
|---|---|
| Value 0 | Empty track only. The value text or the tip still reads `0%` |
| 0 < value < 1 | Track + fill, the fill never narrower than the track is tall |
| Value 1 | Fill covers the track |
| Over (`overflowValue` above 1) | Fill covers the track and stops at its end. The value text says the real amount |
| Indeterminate | Looping band. No value text and no tip; a `label` still shows, alone |
| Indeterminate + reduced motion | Empty track only (no static band); still announced as busy |
| Hover / press / focus / disabled | None: it is not interactive |

## Layout & behaviour
- Fill grows from the logical start (right edge in RTL), and the tip follows it. The indeterminate band always travels left to right (not mirrored).
- A new `value` moves the fill, and the tip with it, to the new place (Motion). The value a bar is first built with is drawn at once: it never grows from zero on arrival.
- The value text is the rounded percent (`"66%"`) unless `valueText` gives other words (`"40 of 120 hrs"`). The tip is always the rounded percent.
- Over a limit: pass the real amount as `overflowValue` (1.1 for 110%). The fill stays full, and the caller's `valueText` names the overage. With no `valueText`, the value text, the tip and the spoken value read the real percent (`110%`).
- Text size: the words follow the text size and the track does not. At a text scale of 2 or more, `aboveFill` is drawn as `header`, and the label and the value text each take their own lines.
- Indeterminate: loop of `progressSweep` (1400 ms), linear. The band's left edge travels from -0.28 x W to 0.7 x W (it enters from beyond the start, fully exits past the end: its position `t` runs from -0.4 to 1.0 of the width, band width 0.3 W).
- The band's loop stops when `value` becomes non-null and starts when it becomes null; it runs only when reduced motion is off.

## Motion
| What | Duration | Curve |
|---|---|---|
| Fill and tip to a new value | `progressFill` 360 ms | `easeOut` |
| Indeterminate band sweep | `progressSweep` 1400 ms, repeating | linear |

Reduced motion: the fill jumps to the new value; no band (empty track).

## Accessibility
- Determinate: one node. Its label is `label` when there is one, else `determinateSemanticLabel` (default `Progress`). Its value is `semanticValue`, else `valueText`, else the rounded percent (`round(value x 100)`, `"66%"`). The visible words are not read a second time.
- Over a limit the value names the real amount, through `valueText` or `semanticValue`.
- Deliberately not a live region: a new value updates silently. The caller announces the start, the quarter marks (25, 50 and 75%) and the result, and a failure as an alert. Never every percent.
- Indeterminate: live region, label `semanticLabel` (default `Loading`), with or without a visible `label`.
- Each mode reads only its own label parameter. Pass localized strings.
- Colour is never the only signal: `positive`, `warning` and `negative` come with words, and warning and negative with an icon in those words' line.
- In every tone the fill clears 3:1 against its track and against the surface, light and dark. The track carries no meaning, which is why a bar shows its amount in words, even at 0%.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `value` | `double?` | null (indeterminate) | Progress 0.0-1.0, clamped. |
| `tone` | `AuraProgressTone` | `brand` | `brand`, `neutral`, `positive`, `warning`, `negative`. |
| `size` | `AuraProgressBarSize` | `standard` | `thin` 4, `standard` 8, `thick` 12. |
| `label` | `String?` | null | Visible label. Names what is measured. |
| `valueText` | `String?` | the percent | The amount in words, such as `40 of 120 hrs`. |
| `labelPosition` | `AuraProgressLabelPosition` | `header` | `header`, `aboveFill`, `none`. |
| `overflowValue` | `double?` | null | The real value when it is over 1.0. The fill stays full. |
| `semanticLabel` | `String?` | `Loading` | Indeterminate announcement. |
| `determinateSemanticLabel` | `String?` | `Progress` | Determinate label when there is no `label`. |
| `semanticValue` | `String?` | null | Spoken value, in place of the value text. |

## Content guidelines
- Show the amount in words with every determinate bar: the percent, a count or an amount ("50%", "40 of 120 hrs").
- Label a wait with what is happening ("Uploading birth certificate"), not "Loading".
- Change the tone only when the status changes: `warning` near a limit, `negative` when over or failed, `positive` when done.
- Over a limit, say the overage in words ("132 of 120 hrs, 12 hrs over").
- Do not move a bar on a timer to look busy.

## Example
```dart
AuraProgressBar(value: 0.4)
AuraProgressBar(value: 0.33, label: 'Vacation', valueText: '40 of 120 hrs')
AuraProgressBar(value: 0.62, label: 'Uploading', labelPosition: AuraProgressLabelPosition.aboveFill)
AuraProgressBar(value: 1, overflowValue: 1.1, tone: AuraProgressTone.negative, label: 'Personal time', valueText: '18 of 16 hrs, 2 hrs over')
AuraProgressBar(semanticLabel: 'Syncing')
```

## Reconciliation notes
The reference pins the tip to the track's ends below 10% and above 90%, which makes it jump as a moving fill crosses those marks. This spec holds it inside the track continuously instead.

An earlier description has the fill as a sheet seen through a slot. This spec draws a track sheet (k 0.06) with a lifted strip (k 0.5) over it.

## Related
- [progress-ring.md](progress-ring.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md), [../../foundations/motion.md](../../foundations/motion.md)
