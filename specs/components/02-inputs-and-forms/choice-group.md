---
id: choice-group
kind: component
family: inputs-and-forms
name: "AuraChoiceGroup"
summary: "A list of three to six answers where people pick exactly one."
status: built
size: M
logic: true
deps: [checkbox, field, focus-and-keyboard, selection-mark]
---
# AuraChoiceGroup

> A list of three to six answers where people pick exactly one.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
A vertical list of round buttons, one per answer, where picking one clears the others. Long labels wrap onto more lines.

**Use when**
- A form question has three to six answers that exclude each other.
- Labels are long or translated and need room to wrap.

**Don't use when**
- There are exactly two short answers. Use [Binary choice](binary-choice.md).
- The list is long, searchable or has rich rows. Use [Choice picker](choice-picker.md) or [Select panel](select-panel.md).
- People switch between views. Use [Segmented control](segmented-control.md).

## Anatomy
1. Group container (radio-group semantics).
2. Rows: one per option; radio indicator + label (+ supporting text).
3. Hairline: `hairline`, under every row but the last.

Part ids, back to front: `group`, `row`, `hairline`, `focus-ring`, `indicator`, `label`, `supporting-text`.

Layout per row: `[radio] [12 gap] [text column]`.

## Variants
| `contained` | Effect |
|---|---|
| false (default) | rows have `padScreen` horizontal padding |
| true | horizontal padding 0 so radios align with an `AuraField` label already inside the screen gutter |

## Sizes / Dimensions
Same row as [AuraCheckbox](./checkbox.md) except the indicator, which is [AuraSelectionMark](../00-primitives/selection-mark.md)`.radio`:
| Part | Value |
|---|---|
| Row | min height `rowH` (56 / 48 / 64); padding horizontal `padScreen` (20 / 16 / 24, or 0 when `contained`), vertical `s3` (12); gap `s3` 12; supporting text 1 (`listRowLineGap`) under the label (decision `row-two-line-metrics`) |
| Radio | 22 × 22 circle (`radius.pill`), border `s1/2` = 2 |
| Radio dot | `s3` = 12 circle when selected, 0 when not (decision `radio-dot`) |
| Hairline | 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) below every row except the last |
| Focus | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); full width by default, inside the container's padding when `contained` |
| Type | label `label` 16/24 · 500; supporting `bodySmall` 14/20 · 400 `ink.secondary`, also when the row is disabled |
| Alignment | single-line rows centre radio and label; rows with supporting text top-align, radio offset down `s1/2` = 2 |

## States
| State | Radio fill | Radio border | Dot | Label |
|---|---|---|---|---|
| Unselected | transparent | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) | none | `ink.primary` (`#121524` / `#F0F2F6`) |
| Selected | transparent | `selection.indicator` (`#121524` / `#F0F2F6`) | `selection.indicator` | `ink.primary` |
| Unselected, field error | transparent | `negative.color` (`#820500` / `#FFABA6`) | none | `ink.primary` |
| Disabled, unselected | transparent | `hairlines.line` | none | `ink.quaternary` (`#54565A` / `#9AA1AD`) |
| Disabled, selected | transparent | `ink.quaternary` | `ink.quaternary` | `ink.quaternary` |
| Pressed | `ink.primary` @ 6% wash over the full row; instant in, 120 ms ease-out out | | | |
| Focused | see Focus above | | | |

Disabled = group `onChanged` null, `dependentPending` in the owning `AuraField`, or `option.enabled == false`.

## Layout & behaviour
- Tapping an unselected row calls `onChanged(value)`. Tapping the selected row is a no-op unless `allowEmptySelection`, in which case it calls `onChanged(null)`.
- Roving focus: only the selected enabled row (or, if none, the first enabled row) is in the Tab order. Down/Right moves to the next enabled row, Up/Left to the previous, both wrapping; moving focus also selects (`onChanged` fires) and focuses that row. Enter/Space activate the focused row.
- Selected value must match an option (assert). 3 to 6 unique options.
- Haptic: selection tick on touch-down.

## Motion
| What | Duration | Curve |
|---|---|---|
| Radio border colour | `durBase` 180 ms | `standard` cubic-bezier(0.4, 0, 0.2, 1) |
| Dot grow/shrink (0 to 12) | `durBase` 180 ms | linear |
Reduced motion: 0.

## Accessibility
- Group: container, `radioGroup` role, label = `semanticLabel ?? owning AuraField label`.
- Row: label, hint = supporting text, checked, mutually-exclusive, enabled.
- Up/Down/Left/Right and Enter/Space supported. Radio border `lineControl` meets 3:1.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `options` | `List<AuraSelectionOption<T>>` | required | 3 to 6 unique options |
| `value` | `T?` | null | Selected identity; null = unanswered |
| `onChanged` | `ValueChanged<T?>?` | null (disabled) | Receives the identity, or null when cleared |
| `allowEmptySelection` | `bool` | false | Tapping the active row clears |
| `semanticLabel` | `String?` | null | Spoken group label |
| `contained` | `bool` | false | Drops the row gutter |

`AuraSelectionOption<T extends Object>`: `value`, `label` (required), `supportingText?`, `semanticLabel?`, `enabled` (default true). [Checkbox group](./checkbox-group.md) takes the same type.

## Content guidelines
- The question lives in the owning `AuraField` label, not in the group.
- Answers are short and parallel; extra explanation goes in `supportingText`.

## Example
```dart
AuraField(
  label: question,
  containerless: true,
  fixedHeight: false,
  child: AuraChoiceGroup<String>(
    options: answers,
    value: selectedAnswer,
    onChanged: onAnswerChanged,
  ),
)
```

## Related
- [AuraBinaryChoice](./binary-choice.md), [AuraChoicePicker](./choice-picker.md), [AuraCheckbox](./checkbox.md), [AuraCheckboxGroup](./checkbox-group.md)
- [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
