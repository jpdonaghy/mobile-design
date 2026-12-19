---
id: select-field
galleryScreen: [360, 640]
kind: component
family: inputs-and-forms
name: "AuraSelectField"
summary: "The closed form of a question answered from a list, showing what is chosen and an arrow."
status: review
size: S
logic: false
deps: [field, select-panel, badge, pressable, focus-and-keyboard, icon]
---
# AuraSelectField

> The closed form of a question answered from a list, showing what is chosen and an arrow.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed (tenant) |

## Purpose
A line inside a Field that shows the chosen value, or a hint if there is none, with an arrow at the end. Tapping it opens the list, which your code shows. Its multi form is for a question with several answers: it shows the first two picks, how many more there are, and a count.

**Use when**
- A form question picks one value from a list, short or loaded from data.
- A form question picks several values from a list too long for the page: the multi form, which opens a [Multi-select sheet](multi-select-sheet.md).

**Don't use when**
- There are three to six answers that fit on the page. Use [Choice group](choice-group.md).
- People pick several of two to six values that fit on the page. Use [Checkbox group](checkbox-group.md).
- The row opens another page. Use a [List row](../08-lists-and-data/list-row.md).

## Anatomy
Inside the Field's enclosure (the Field supplies border, fill, 16 horizontal padding):
1. **Value text**: the selected option's label, or the placeholder. Expanded, wraps (no line limit).
2. **Gap** `s2` (8).
3. **Chevron** (`chevronDown`), or a **spinner** while loading, at logical end.
4. **Press layer** (tint) over the row, clipped to radius `radius.sm` (10).

The multi form (`AuraSelectField.multi`) has, from the start:
1. **Summary text**: the first two picks, then how many more ("Monday, Wednesday, +1"), or the placeholder. One line.
2. **Gap** `s2` (8).
3. **Count**: how many are picked. Not there when nothing is.
4. **Gap** `s2` (8).
5. **Chevron** or **spinner**, and the **press layer**, as above.

Part ids, back to front: `label`, `required-mark`, `enclosure`, `hit-area`, `press-layer`, `value-text`, `count`, `chevron`, `spinner`, `foot`. The first three and the last are the Field's.

## Variants
Single (the default) and multi (`AuraSelectField.multi`). They differ in what the row shows and in nothing else.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row min height | 48 (`standardTapTarget`); tenant fills the Field's enclosure (content width = Field width - 32) |
| Value type | `label` 16/24 · 500 |
| Value color | `ink.primary` (light `#121524` / dark `#F0F2F6`) enabled; `ink.quaternary` (`#54565A` / `#9AA1AD`) when disabled/loading |
| Placeholder | Same style and color as a value (no separate placeholder color) |
| Summary (multi) | A value's type and colour. The picks' labels in list order, joined by `separator`; past two picks, the first two and then `moreLabelBuilder(picks - 2)` ("Monday, Wednesday, +1"). One line, ending in an ellipsis where the row runs out: it never wraps |
| Count (multi) | [`AuraBadge`](../04-chips-badges-avatars/badge.md): `brand` tone, `solid`, size `md` (22 tall), its label the number of picks, exact (it does not stop at 9). `s2` (8) after the summary and `s2` (8) before the chevron; centred on the row. Hidden while nothing is picked |
| Chevron | `chevronDown`, size `s5` = 20, offset down by `s1/2` = 2 (optical centerline); `ink.tertiary` (`#494F60` / `#C1C5D0`) enabled, `ink.quaternary` disabled |
| Spinner | 16 x 16 (`s4`) circular progress, stroke 2 (`s1/2`), color `brand.primary`, indeterminate |
| Press layer | `ink.primary` @ 6% (`tintOpacity`), radius `radius.sm` (soft 10; sharp 4; pill 999) |

## States
| State | Change |
|---|---|
| Default | Label ink, chevron `ink.tertiary` |
| Pressed | 6% ink wash appears instantly, eases out over 120 ms on release; selection haptic on touch-down; the tap fires (no beat delay) |
| Focused (keyboard) | Focus is within the Field: the Field border becomes `brand.primary` |
| Disabled | `onPressed == null`, or `loading`, or the owning Field is dependent-pending: `ink.quaternary` text and chevron, no tap, no focus, geometry unchanged. The Field's `enabled: false` should be set to match (its enclosure recedes) |
| Open | `expanded: true`: the chevron points up (`chevronUp`, same size, place and colour). Nothing else changes |
| Loading | Spinner replaces chevron; spoken value is `loadingLabel`; disabled |
| Placeholder | Placeholder shown in the same ink as a value |
| Nothing picked (multi) | The placeholder ("None selected") and no count |
| Disabled or loading (multi) | The summary takes `ink.quaternary`, as a value does. The count keeps its look |
| Error / required / help | Drawn by the Field; the Field's error text (or the required word) is read as the hint |

## Layout & behaviour
- Pair with `AuraField(collapseEmptyFoot: true)` when the select never shows help/error copy; this drops the reserved foot lane.
- Keyboard: Enter or Space activates (same as tap).
- In the multi form the summary is one line and the count never leaves the row. The summary and the count are centred on the row; the chevron keeps its optical 2 offset, as in the single form.
- The field holds no picks of its own and opens nothing: the caller shows the sheet (`showAuraMultiSelect`) and passes the picked labels back.
- Single form: text wraps rather than truncates; chevron stays top-aligned with an optical 2 offset inside a row that is vertically centered.
- RTL: chevron at logical end.
- Single tap opens. The field does not know whether its list is open: the caller says so with `expanded`, which a list that leaves the field in sight needs (a [Select menu](select-menu.md)). Under a sheet that covers the field, leave it null.

## Motion
Press layer: instant in, 120 ms out, `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1). No other animation; the spinner is the shared spinner and turns as it does everywhere.

## Accessibility
- Node: button with `enabled` state; label = owning Field label (from the Field's context), value = `selectedOption.semanticLabel ?? label` (or placeholder; or `loadingLabel` while loading), hint = Field `errorText ?? requiredLabel`. Child content excluded from semantics (one merged node).
- Multi form: the value is `countSemanticLabelBuilder(picks)` and then the summary as shown ("3 selected, Monday, Wednesday, +1"), or the placeholder when nothing is picked. The count is not a node of its own.
- With `expanded` set, the node is announced as expanded or collapsed. Left null, it says neither.
- `loadingLabel` is required (non-blank) when `loading` is true (asserted).
- Tap target: full row, min 48 high, full enclosure width.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `placeholder` | `String` | required | Shown when nothing is selected |
| `selectedOption` | `AuraSelectOption<T>?` | null | Current choice (only its `label` and `semanticLabel` are used) |
| `onPressed` | `VoidCallback?` | null | Open the list; null disables |
| `expanded` | `bool?` | null | Whether the list this field opens is showing: the chevron points up while true, and the state is spoken. Null: not said. Both forms take it |
| `loading` | `bool` | false | Spinner, disabled |
| `loadingLabel` | `String?` | null | Required non-blank when loading |

`AuraSelectField.multi(...)` takes `placeholder`, `onPressed`, `loading` and `loadingLabel` as above, and:

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `selectedLabels` | `List<String>` | required | The labels of the picks, in the list's order. Empty: nothing picked |
| `moreLabelBuilder` | `String Function(int more)` | required | What follows the second pick: "+1" |
| `countSemanticLabelBuilder` | `String Function(int count)` | required | Spoken before the summary: "3 selected" |
| `separator` | `String` | `', '` | Joins the labels |

`AuraSelectOption<T extends Object>` (shared with the panel): `value` (required `T`), `label` (required), `description?`, `supportingLines` (default `[]`), `trailing?`, `trailingLabel?`, `searchTerms` (default `[]`), `semanticLabel?`, `sectionLabel?`, `enabled` (default true).

## Content guidelines
- Placeholder is an instruction-free prompt such as "Choose a policy".
- Labels are short; wrapping is allowed but avoid it.
- Multi form: the placeholder says nothing is picked ("None selected"). The more label is a plus and the number.

## Example
```dart
AuraField(
  label: 'Policy',
  requiredLabel: 'Required',
  errorText: policyError,
  child: AuraSelectField<String>(
    placeholder: 'Choose a policy',
    selectedOption: selectedPolicy,
    onPressed: openPolicySelect,
  ),
)

AuraField(
  label: 'Days off',
  child: AuraSelectField<String>.multi(
    placeholder: 'None selected',
    selectedLabels: const ['Monday', 'Wednesday', 'Friday'],
    moreLabelBuilder: (more) => '+$more',
    countSemanticLabelBuilder: (count) => '$count selected',
    onPressed: openDaysOff,
  ),
)
```

## Related
- [AuraField](field.md), [AuraSelectPanel](select-panel.md), [showAuraSelectMenu](select-menu.md), [AuraMultiSelectSheet](multi-select-sheet.md)
- [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
