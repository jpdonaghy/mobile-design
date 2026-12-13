---
id: checkbox-group
kind: component
family: inputs-and-forms
name: "AuraCheckboxGroup"
summary: "A short list of checkboxes where people pick several, up to a limit you set."
status: built
size: M
logic: true
deps: [checkbox, field, focus-and-keyboard]
---
# AuraCheckboxGroup

> A short list of checkboxes where people pick several, up to a limit you set.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
Two to six checkboxes shown together on the page. You set the most people can pick, and a message tells them when they reach it.

**Use when**
- People can pick two to six options together.
- The limit has to stay visible and be read aloud.

**Don't use when**
- There is one yes or no answer. Use [Checkbox](checkbox.md).
- The list is long, searchable or loaded from data. Use [Multi-select sheet](multi-select-sheet.md).
- The answers exclude each other. Use [Binary choice](binary-choice.md) or [Choice group](choice-group.md).

## Anatomy
1. Group container (vertical column, semantics container with the group label).
2. Rows: one checkbox row per option, identical to [AuraCheckbox](./checkbox.md) rows.
3. Hairline: `hairline`, under every row but the last.
4. Maximum-reached message (only while the bound is reached), below the rows.

Part ids, back to front: `group`, `rows`, `hairline`, `indicator`, `label`, `supporting-text`, `message`.

## Variants
None. Row anatomy, dimensions and states are those of `AuraCheckbox` with these differences:
- Rows are not `contained` (always `padScreen` horizontal padding).
- Every row except the last has a 1 px bottom hairline `hairlines.line` (`#DCDFE9` / `#393D50`).
- Per-row disabled: `option.enabled == false`, group disabled, or (unselected and the bound is reached).

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row | min height `rowH` (56 / 48 / 64), padding horizontal `padScreen` (20 / 16 / 24), vertical `s3` (12); supporting text 1 (`listRowLineGap`) under the label (decision `row-two-line-metrics`); indicator 22 (radius.xs 6, border 2), gap `s3` 12 |
| Max-reached message padding | start/end `padScreen`, top `s1` (4), bottom 0 |
| Max-reached message type | `bodySmall` 14/20 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`) |

## States
Row states as in AuraCheckbox (unchecked, checked, error border `negative.color`, disabled, pressed, focused). Group-level:
| State | Behaviour |
|---|---|
| Below bound | all enabled rows selectable |
| At bound (`selectedValues.length >= maxSelections`) | unselected rows disabled (disabled visuals); selected rows stay enabled; message shown, live region |
| Group disabled (`onChanged` null, or `AuraField.dependentPending`) | every row disabled |
| Field waiting on another field (`AuraField.dependentPending`) | every row dims in its disabled look and cannot be focused or tapped |
| Field error | every unchecked indicator border becomes `negative.color` |

## Layout & behaviour
- Toggling a row builds the next set in source order (not tap order) and calls `onChanged` with an unmodifiable `Set`.
- Keyboard: each row is its own Tab stop; Enter/Space toggles. Arrow keys do nothing.
- The message appears and disappears by layout change (no animation).
- Asserts: 2 to 6 options, unique values, `1 <= maxSelections <= options.length`, `selectedValues.length <= maxSelections`, every selected value matches an option.

## Motion
Row indicator motion as `AuraCheckbox` (180 ms standard curve; check fade 120 ms). Reduced motion: 0.

## Accessibility
- Group: semantics container, label = `semanticLabel ?? owning AuraField label`.
- Each row is its own node (label, hint = supporting text, checked, enabled).
- Message is a live region so reaching the bound is announced.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `options` | `List<AuraSelectionOption<T>>` | required | 2 to 6 unique source-ordered options |
| `selectedValues` | `Set<T>` | required | Controlled selected identities |
| `maxSelections` | `int` | required | Inclusive bound, 1 to option count |
| `maximumReachedAnnouncement` | `String` | required | Localized visible and live-region message |
| `onChanged` | `ValueChanged<Set<T>>?` | null (disabled) | Receives unmodifiable source-ordered set |
| `semanticLabel` | `String?` | null | Spoken group label |

Options are `AuraSelectionOption<T>`, the same type [Choice group](./choice-group.md) takes.

## Content guidelines
- Message states the limit ("Maximum of 2 reasons selected").
- Short option labels; use `supportingText` for explanation.

## Example
```dart
AuraField(
  label: 'Reasons',
  containerless: true,
  fixedHeight: false,
  child: AuraCheckboxGroup<String>(
    options: reasons,
    selectedValues: selectedReasons,
    maxSelections: 2,
    maximumReachedAnnouncement: 'Maximum of 2 reasons selected',
    onChanged: onReasonsChanged,
  ),
)
```

## Related
- [AuraCheckbox](./checkbox.md), [AuraChoiceGroup](./choice-group.md), [AuraBinaryChoice](./binary-choice.md)
- [Color](../../foundations/color.md), [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
