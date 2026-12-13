---
id: choice-picker
kind: component
family: inputs-and-forms
name: "AuraChoicePicker"
summary: "Rows of options where people pick one, each with a circle that holds a dot when chosen."
status: built
size: M
logic: false
deps: [icon, selection-mark, focus-and-keyboard]
---
# AuraChoicePicker

> Rows of options where people pick one, each with a circle that holds a dot when chosen.

| | |
|---|---|
| Category | Forms (Aura files it under composites) |
| Tier | Composite · Inset |

## Purpose
A stack of full-width rows for picking one option, as a phone-friendly alternative to a dropdown. A row can show a second line, a value on the right, or extra controls.

**Use when**
- People pick one of three to six options, like a pay frequency or an account.
- A longer list sits in a searchable sheet you own, with a button to confirm.

**Don't use when**
- The list has more than 6 options and no search or limited height.
- People pick several options. Use [Multi-select sheet](multi-select-sheet.md).

## Anatomy
1. Row container (rounded outlined card, or flat row).
2. Text column: label, optional `sub`.
3. Trailing text (optional `trailing`, tabular figures).
4. State indicator (22 circle), at the start.
5. Optional embedded content below the row trigger, in a nested surface or containerless.

Row layout: `[indicator] [12 gap] [text column (flex)] [8 gap + trailing]` (decision `choice-picker-selected`).

Part ids, back to front: `row-container`, `text-column`, `trailing-text`, `state-indicator`, `embedded-content`. `row-container` repeats, once per option.

## Variants
| `variant` | Container | Separator |
|---|---|---|
| `rows` (default) | each row a card: fill `surfaces.surface` (`#FFFFFF` / `#1F222D`), radius `radius.md` (14), border 1 `hairlines.line` (`#DCDFE9` / `#393D50`); selected: fill `neutral.soft` (`#DCDFE9` / `#393D50`) and border 2 `selection.outline` (`#121524` / `#F0F2F6`) drawn inside the shape | `s2` (8) vertical gap between rows |
| `contained` | transparent, no border, no radius | 1 px `hairlines.line` below every row except the last |

## Sizes / Dimensions
| Part | `dense: false` | `dense: true` |
|---|---|---|
| Row min height | `rowH` (56 / 48 / 64) | `standardTapTarget` 48 |
| Vertical padding | `rows` `s3 - s1/2` (10); `contained` `s3` (12) | `s2` (8) |
| Horizontal padding | `rows` `s4 - s1/2` (14); `contained` `s2` (8) | same |
| Indicator | [AuraSelectionMark](../00-primitives/selection-mark.md)`.radio`: `s5 + s1/2` = 22 circle, ring 2 | same |
| Dot | `s3` = 12 circle, centred in the indicator; only when selected | same |
| Gap `sub` under label | 2 | same |
| Gap before trailing | `s2` (8) | same |
| Gap after indicator | `s3` (12) | same |
| Embedded content (nested surface) | padding start `s4` 16, end `s4` 16, bottom = row vertical padding; surface fill `surfaces.surface` (`#FFFFFF` / `#1F222D`), radius `radius.sm` (10), border 1 `hairlines.line`, inner horizontal padding `s5` (20), inner vertical padding `s3` (12) top and bottom | same |
| Embedded content (`contentContainerless`) | start inset = horizontal padding + indicator + gap, so it stands under the label (`rows` 48; `contained` 42), end 16, no surface | same |

Type: label `body` 16/24 · 400, or `label` 16/24 · 500 when any option has `sub` (or `choiceSetHasSupportingText`), `ink.primary` (`#121524` / `#F0F2F6`). Title-only labels trim first-ascent/last-descent line leading so they centre optically. `sub` `bodySmall` 14/20 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`). Trailing `metadata` 12/16 · 400 tabular figures, `ink.primary`.

## States
| State | Row | Indicator |
|---|---|---|
| Unselected | fill `surfaces.surface`, border 1 `hairlines.line` (rows) | no fill, ring 2 `hairlines.lineControl` (`#7B8290` / `#9AA1AD`; decision `mark-edge`), no dot |
| Selected | fill `neutral.soft` and border 2 `selection.outline` (rows only), painted inside the row, so the layout does not change | ring 2 and dot `selection.indicator` (`#121524` / `#F0F2F6`); no fill, no check |
| Pressed | platform default ink-well feedback on the row trigger (not the Aura 6% wash) | |
| Disabled | not supported (no disabled input) | |

## Layout & behaviour
- Full width; rows stack vertically; labels and `sub` wrap; trailing is one line.
- Tap row: `onChange(option.id)`. If `allowEmptySelection` and the row is already selected: `onClearSelection()` instead (required then).
- **Keys** (decision `choice-picker-arrows`). The rows are one Tab stop, as a [choice group](./choice-group.md)'s are: Tab lands on the chosen row, or on the first when none is chosen, and Tab again leaves the rows. Down and Right go to the next row, Up and Left to the one before, and both go round; Home and End go to the first and the last. A row the arrows land on is chosen at once (`onChange`). Enter and Space act as a tap on the focused row, so with `allowEmptySelection` they clear a chosen row. The keys are read by the shared group keys ([focus and keyboard](../00-primitives/focus-and-keyboard.md)), never by the picker itself.
- Embedded content keeps its own Tab stops, in reading order with the rows' one. The arrow keys never enter it, and inside it they are its own.
- Where `value` matches no option, the first row is the Tab stop. A key that lands on the row that has focus already does nothing.
- The row trigger and any embedded content are separate hit targets and semantic nodes.
- Embedded content shows whenever it is given, selected row or not.
- The row changes at once. The circle moves as [AuraSelectionMark](../00-primitives/selection-mark.md)'s does: its edge over `durBase`, its dot growing in.

## Motion
The row has none of its own. The circle's is the shared mark's. Pressed feedback is the platform default.

## Accessibility
- Row trigger: button, selected, in mutually exclusive group, label joined as `label, sub, trailing` (omitting blanks), excludes child semantics.
- Row height >= 48 (dense) or `rowH`.
- One Tab stop; the arrow keys choose. Focus is shown on the row it is on.
- Selected state is carried by the dot, the tinted fill and a heavier outline, not colour alone.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `options` | `List<AuraChoiceOption<T>>` | required | Selectable options |
| `value` | `T` | required | Selected id (use nullable T when empty allowed) |
| `onChange` | `ValueChanged<T>` | required | New selected id |
| `dense` | `bool` | false | Compact vertical padding |
| `variant` | `AuraChoicePickerVariant` | `rows` | `rows` or `contained` |
| `allowEmptySelection` | `bool` | false | Selected row can clear |
| `onClearSelection` | `VoidCallback?` | null | Required when `allowEmptySelection` |
| `choiceSetHasSupportingText` | `bool` | false | Keep the strong label role when a filtered subset has no `sub` |

`AuraChoicePickerVariant`: `rows`, `contained`.
`AuraChoiceOption<T>`: `id` (T, required), `label` (String, required), `sub` (String?), `trailing` (String? pre-formatted, e.g. `$3,737`), `content` (Widget? embedded interactive content), `contentContainerless` (bool, default false).

## Content guidelines
- 3 to 6 options; label is the choice, `sub` one short clarifying line, `trailing` a pre-formatted value.
- Keep label hierarchy consistent across a set: if any option has `sub`, all labels use the strong role.
- More than 6 options only work inside a searchable sheet you own, with bounded scrolling and an explicit confirm button.

## Example
```dart
AuraChoicePicker<String>(
  options: const [
    AuraChoiceOption(id: 'weekly', label: 'Weekly', sub: 'Every Friday'),
    AuraChoiceOption(id: 'biweekly', label: 'Every two weeks'),
  ],
  value: frequency,
  onChange: (id) => setState(() => frequency = id),
)
```

## Reconciliation notes
- The example above is illustrative. Press feedback uses the framework's default ink well (colour not set by Aura tokens); other Aura rows use the 6% ink wash, so an implementation may use that wash.

## Related
- [AuraChoiceGroup](./choice-group.md), [AuraBinaryChoice](./binary-choice.md)
- [Color](../../foundations/color.md), [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md)
