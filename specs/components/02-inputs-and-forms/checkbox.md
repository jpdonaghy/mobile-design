---
id: checkbox
kind: component
family: inputs-and-forms
name: "AuraCheckbox"
summary: "One checkbox row with a label that wraps. Tapping anywhere on the row toggles it."
status: built
size: M
logic: false
deps: [pressable, focus-and-keyboard, icon, field, selection-mark]
---
# AuraCheckbox

> One checkbox row with a label that wraps. Tapping anywhere on the row toggles it.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
A row with a box that people tick or untick to answer yes or no. The whole row is the tap target, and long labels wrap.

**Use when**
- A form or settings page asks one yes or no question.

**Don't use when**
- The setting takes effect at once. Use [Switch](switch.md).
- Several options sit together with a limit. Use [Checkbox group](checkbox-group.md).
- The list is long or loaded from data. Use [Multi-select sheet](multi-select-sheet.md).

## Anatomy
1. Row: full width, min height `rowH`, pressable, optional focus ring, optional bottom hairline (grouped rows only).
2. Indicator: 22×22 rounded square with 2 border, check glyph when checked. The check glyph is part of the indicator and has no part of its own.
3. Label (`label` role), wraps.
4. Supporting text (optional), wraps.

Part ids, back to front: `row`, `focus-ring`, `indicator`, `label`, `supporting-text`.

Layout: `[indicator] [12 gap] [text column (flex 1)]`.

## Variants
| `contained` | Effect |
|---|---|
| false (default) | row has horizontal padding `padScreen` |
| true | horizontal padding 0: indicator starts at the enclosing container's content edge; the container supplies the gutter. Hit area stays the full row; the focus ring goes round the row's box, which sits `s2` (8) outside the row |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Row padding | horizontal `padScreen` (20 / 16 / 24; 0 if `contained`); vertical `s3` (12) |
| Indicator | `s5 + s1/2` = 22 × 22, border `s1/2` = 2, radius `radius.xs` (6) |
| Check glyph | `check` icon, size `s3` (12), colour `brand.ink` |
| Gap indicator to text | `s3` (12) |
| Supporting text gap | 1 (`listRowLineGap`) under label (decision `row-two-line-metrics`) |
| Indicator top offset with supporting text | `s1/2` = 2; single-line rows centre the indicator vertically, rows with supporting text top-align |
| Bottom hairline | 1 px `hairlines.line` (`#DCDFE9` / `#393D50`); never on a standalone `AuraCheckbox` |

Type: label `label` 16/24 · 500; supporting `bodySmall` 14/20 · 400, `ink.secondary`.

## States
The indicator is [AuraSelectionMark](../00-primitives/selection-mark.md)`.box`: its sizes, colours and motion are specified there, and the table repeats them beside the label's.

| State | Indicator fill | Indicator border | Check | Label |
|---|---|---|---|---|
| Unchecked | transparent | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) | none | `ink.primary` (`#121524` / `#F0F2F6`) |
| Checked | `selection.indicator` (`#121524` / `#F0F2F6`) | `selection.indicator` | `selection.onIndicator` (`#F0F2F6` / `#121524`) | `ink.primary` |
| Unchecked, error (owning `AuraField` has error text) | transparent | `negative.color` (`#820500` / `#FFABA6`) | none | `ink.primary` |
| Checked, error | as checked (error border not applied when selected) | | | |
| Unchecked, disabled | transparent | `hairlines.line` (`#DCDFE9` / `#393D50`) | none | `ink.quaternary` (`#54565A` / `#9AA1AD`) |
| Checked, disabled | `ink.quaternary` | `ink.quaternary` | `selection.onIndicator` | `ink.quaternary` |
| Pressed | `ink.primary` @ 6% wash over the whole row (full bleed), instant in, 120 ms ease-out release | | | |
| Focused (keyboard) | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); full width by default, inside the container's padding when `contained` | | | |

Disabled = `onChanged` null, or inside an `AuraField` with `dependentPending`. Supporting text colour is always `ink.secondary`.

## Layout & behaviour
- Whole row is the hit target (>= `rowH`). Tap toggles; Enter/Space toggle when focused.
- Controlled: calls `onChanged(!checked)`.
- Label and supporting text wrap; RTL mirrors the row (indicator at logical start).
- Reads the nearest `AuraField` scope for error and dependent-pending.
- Haptic: selection tick on touch-down.

## Motion
| What | Duration | Curve |
|---|---|---|
| Indicator fill/border change | `durBase` 180 ms | `standard` cubic-bezier(0.4, 0, 0.2, 1) |
| Check glyph in/out (cross-fade) | `durFast` 120 ms | linear (default fade) |
| Press release | 120 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
Reduced motion: all indicator durations 0.

## Accessibility
- One semantics node per row (container): label = `semanticLabel ?? label`; checked state; enabled; tap action.
- `supportingText` is the hint, not part of the label.
- Enter/Space activate. Arrow keys do nothing on a standalone checkbox.
- Unchecked border `lineControl` meets 3:1 non-text contrast.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | Visible option label |
| `checked` | `bool` | required | Controlled checked state |
| `onChanged` | `ValueChanged<bool>?` | null (disabled) | Receives next state |
| `supportingText` | `String?` | null | Wrapping explanation below the label |
| `semanticLabel` | `String?` | null | Spoken override |
| `contained` | `bool` | false | Drops row gutter |

## Content guidelines
- Label is the short answer or statement ("Notify my manager"); put explanation in `supportingText`.
- One checkbox = one authored Boolean; for 2 to 6 options use `AuraCheckboxGroup`.

## Example
```dart
AuraCheckbox(
  label: 'Notify my manager',
  checked: notifyManager,
  onChanged: (value) => setState(() => notifyManager = value),
)
```

## Related
- [AuraCheckboxGroup](./checkbox-group.md), [AuraChoiceGroup](./choice-group.md), [AuraSwitch](./switch.md)
- [Color](../../foundations/color.md), [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
