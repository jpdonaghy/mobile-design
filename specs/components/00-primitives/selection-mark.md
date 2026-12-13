---
id: selection-mark
kind: primitive
family: primitives
name: "AuraSelectionMark"
summary: "The box that holds a check and the circle that holds a dot. They say a row is picked."
status: spec
size: S
logic: false
deps: [icon]
---
# AuraSelectionMark

> The box that holds a check and the circle that holds a dot. They say a row is picked.

| | |
|---|---|
| Category | Primitives |
| Tier | Shared atom |

## Purpose
One drawing of the two marks. Every component that shows a checkbox or a radio draws this one, so the four of them cannot drift apart again. A component never draws a mark of its own.

**Use when**
- A row can be ticked on and off: the box.
- One row of a set is chosen: the circle.

**Don't use when**
- The setting acts at once. Use [Switch](../02-inputs-and-forms/switch.md).
- A menu or a panel shows which row is chosen with a check at the row's end. That check is an icon with no box.

## Anatomy
1. **Outline**: a square with round corners (the box) or a circle (the radio).
2. **Glyph**: a check or a dash in the box, a dot in the circle.

Part ids: the caller names them. `part` names the outline (default `indicator`) and `glyphPart` the check (none by default). With `part` null the mark names nothing.

## API

```dart
enum AuraSelectionMarkValue { off, on, mixed }

class AuraSelectionMark extends StatelessWidget {
  const AuraSelectionMark.box({super.key, required AuraSelectionMarkValue value, bool enabled = true, bool error = false, String? part = 'indicator', String? glyphPart});
  const AuraSelectionMark.radio({super.key, required bool selected, bool enabled = true, bool error = false, String? part = 'indicator'});
  static double sideOf(AuraThemeData aura);
}
```

| Prop | Notes |
|---|---|
| `value` | The box: empty, a check, or a dash. The dash says some of a set are picked (Select all). |
| `selected` | The radio: empty, or the dot. |
| `enabled` | False draws the disabled look. The mark never answers a tap either way. |
| `error` | The empty mark's edge turns `negative.color`. A mark that is on ignores it. |
| `part`, `glyphPart` | The names the gallery knows the outline and the box's glyph by, its check or its dash. |
| `sideOf` | The mark's side, for a row that lays out round it. |

## Dimensions

| Part | Value |
|---|---|
| Side | `s5 + s1/2` = 22, square |
| Stroke | `s1/2` = 2, inside the side |
| Box corners | `radius.xs` |
| Check | the `check` icon at `s3` = 12, centred |
| Dash | `s2 + s1/2` by `s1/2` = 10 x 2, centred, square ends |
| Dot | `s3` = 12 circle, centred (decision `radio-dot`) |

## States

| State | Box fill | Edge | Check, dash | Dot |
|---|---|---|---|---|
| Off | none | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`; decision `mark-edge`) | none | none |
| On, mixed | `selection.indicator` (`#121524` / `#F0F2F6`) | `selection.indicator` | `selection.onIndicator` (`#F0F2F6` / `#121524`) | `selection.indicator` |
| Off, error | none | `negative.color` (`#820500` / `#FFABA6`) | none | none |
| On, error | as on | | | |
| Off, disabled | none | `hairlines.line` (`#DCDFE9` / `#393D50`) | none | none |
| On, disabled | `ink.quaternary` (`#54565A` / `#9AA1AD`) | `ink.quaternary` | `selection.onIndicator` | `ink.quaternary` |

Disabled wins over error. The radio has no fill in any state. `selection.indicator` and `selection.onIndicator` hold the same colours as `brand.primary` and `brand.ink`; the mark reads the selection pair.

## Layout & behaviour
- The mark is exactly its side by its side.
- It does not scale with text size.
- It never takes a tap or focus, and has no semantics. The row it stands in does all three.
- The check is not mirrored in right to left.

## Motion

| What | Duration | Curve |
|---|---|---|
| Fill and edge colour | `durBase` 180 ms | `standard` |
| Check and dash | `durFast` 120 ms, opacity; they cross-fade in place | linear |
| Dot | grows from 0 to 12 and back, `durBase` 180 ms | linear |

Reduced motion: every change is instant.

## Accessibility
Hidden from screen readers. The row says checked, mixed or selected.

## Used by
`AuraCheckbox` (and through it `AuraCheckboxGroup`), `AuraMultiSelectSheet` (its rows and Select all), `AuraChoiceGroup`, `AuraChoicePicker`.

## Reconciliation notes
- The empty disabled mark's edge had three answers: `hairlines.line` in the checkbox and the radio, `hairlines.lineControl` in the multi select sheet, and `lineStrong` in an earlier description of it. The mark takes `hairlines.line`, the faintest, as two of the three did. The owner has not seen them side by side (candidate `disabled-mark-edge`).
- The choice picker's dot used to appear at once. It now grows as the choice group's does.
