---
id: filter-bar
kind: component
family: chips-badges-avatars
name: "AuraFilterBar"
summary: "The row of filters over a list: options to turn on and off, or the filters added from a sheet."
status: review
size: L
logic: true
deps: [chip, text-button, pressable, icon, focus-and-keyboard]
---
# AuraFilterBar

> The row of filters over a list: options to turn on and off, or the filters added from a sheet.

| | |
|---|---|
| Category | Chips, badges, avatars |
| Tier | Composite · Full-bleed (pads itself) |

## Purpose
The filters of a list, in one place above it. It has two forms. A short, known set of options stays on the page as chips people turn on and off. Filters picked from a big list live in a sheet, and the row shows a Filters button and one chip for each filter in use. Under either sits a line that says how many results there are, with Clear at its end.

**Use when**
- A list has a short, known set of filters that should always be in sight: the options form.
- A list is filtered by values picked from a big list, in a sheet: the added form.
- A screen has both: the options stay, and the sheet's values follow them as chips people can remove.

**Don't use when**
- The row switches between two to four views of one list. Use [Segmented control](../02-inputs-and-forms/segmented-control.md).
- The chips are prompts or links. Use [Chip rail](chip-rail.md).
- The choice is an answer in a form. Use [Checkbox group](../02-inputs-and-forms/checkbox-group.md) or a [Select field](../02-inputs-and-forms/select-field.md).

## Anatomy
Top to bottom:
1. **Caption** (optional, options form): a small label that names the set of options.
2. **Row**: a wrapping flow, from the logical start:
   1. **Filters button**: an outlined pill with the `filter` icon, a word and, when any filter is on, a count. It opens the sheet.
   2. **Options**: [`AuraChip`](chip.md) choices, one per option, on or off.
   3. **Applied chips**: `AuraChip`s people can remove, one per filter added from the sheet.
   4. **More text**: "16 more options", when some options are tucked away. Plain text.
   5. **Empty text**: "No filters applied", beside the Filters button when the row would hold nothing else. Plain text.
3. **Status line** (optional): the result count at the start, **Clear** at the end.

Part ids, back to front: `outer-padding`, `caption`, `filters-button`, `filters-icon`, `filters-label`, `filters-count`, `press-layer`, `option`, `applied`, `more`, `empty`, `status`, `clear`.

## Variants
The form follows from what the bar is given. There is no variant to set.

| Form | Given | The row holds |
|---|---|---|
| Options | `options`, no `applied` | The option chips. The Filters button and the more text only when the options are collapsed |
| Added | `applied`, no `options` | The Filters button, always first, then the applied chips, or the empty text |
| Both | `options` and `applied` | The Filters button, the option chips, then the applied chips |

The Filters button leads the row when the bar has no options, when `applied` is given (empty or not), and when the options are collapsed. Otherwise it is not shown.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Padding, start/end | `padScreen` (comfortable 20; compact 16; spacious 24), always applied, even inside a full-bleed parent |
| Padding, top/bottom | None. The host spaces the bar |
| Caption | `metadata` strong 12/16 · 500 with proportional figures (it is words: tabular figures would widen its spaces), `ink.secondary` (light `#26293D` / dark `#DCDFE9`). One line, ellipsis (decision `filter-caption`) |
| Caption → row | `s1` (4) to the chips' tap areas, which puts the caption's line box 10 above the pills |
| Row | Items 8 (`s2`) apart. Each tappable item is 44 tall (`touchTarget`) round a 32 pill, and the rows' tap areas touch: run spacing 0, so rows of pills are `s3` (12) apart (decision `chip-row-gap`) |
| Option chip | `AuraChip`, `compact`, `defaultStyle`, a choice: `active` true or false, so it is as wide off as on |
| Applied chip | `AuraChip`, `compact`, with `onDismiss` |
| Filters button, layout | 44 tall and at least 44 wide (`touchTarget`), the 32 tall pill centred in it, as a compact chip |
| Filters button, pill | Radius pill (999). Fill `surfaces.surface` (`#FFFFFF` / `#1F222D`), a 1 px edge in `hairlines.lineControl` painted inside. It has one look, whatever is on |
| Filters icon | `filter` at 14, `ink.primary`. Its box starts 10 (`s3 - s1/2`) from the pill's start, where a chip's check starts |
| Filters label | `chip` type 14/20 · 500, `ink.primary`; `s1/2` (2) after the icon's box. One line |
| Filters count | `s1` (4) after the label. A pill 18 tall at the default text size (the `badge` line of 12 with `badgePadSmY` 3 above and below) and at least as wide as it is tall, so one digit stays round at any text size; `s1` (4) of padding at its sides; fill `brand.primary` (`#121524` / `#F0F2F6`), digits `brand.ink` (`#F0F2F6` / `#121524`) in `badge` type 12 · 500, tabular. Not there at 0 |
| Filters button, end padding | `s3` (12) after the count, or after the label when there is no count |
| More text, empty text | `bodySmall` 14/20 · 400, `ink.secondary`. One line, centred in a 44 tall box with `s1` (4) of padding each side, in the flow like a chip |
| Status line | Directly under the row: `s1` (4) above and `s2` (8) below a lane at least 44 tall (`touchTarget`). Start/end padding `padScreen` |
| Status text | `bodySmall` 14/20 · 400, `ink.secondary`, at the start, centred on the lane. It wraps; the lane grows |
| Clear | Drawn as an [`AuraTextButton`](../01-buttons/text-button.md), `brand` emphasis, `tapTarget: minimum` (44), with keyboard focus added (the canonical ring, `radius.sm` + 2, outside, 2 px gap, paint only); at the logical end, centred on the lane; at least `s2` (8) from the status text |

## States
| State | Behaviour |
|---|---|
| Option off / on | The chip's own: fill, check, same width. A tap calls `onToggle` with the option's value. The bar holds no state |
| All inline | Every option is shown, on at most `maxRows` rows |
| Collapsed | The options need more than `maxRows` rows: the Filters button leads, some options are tucked away, and the more text says how many (see Layout & behaviour) |
| Applied chip | The chip's own. A tap anywhere on it calls its `onRemove` |
| Nothing applied (added form) | The Filters button without a count, then the empty text |
| Filters button, pressed | `ink.primary` @ 6% wash over the pill, clipped to it. In at once, out over `durFast` (120 ms), `easeOut`. Selection haptic on touch-down, as a chip |
| Filters button, hover | Pointer only: the pressable's tint at `affordance.hoverMix` (4%); a press replaces it |
| Focus | Keyboard only: the canonical ring round the focused pill (pill corners, outside, 2 wide, 2 gap, paint only), on the Filters button and on every chip. Clear draws its own |
| Something on | The count shows on the Filters button, and Clear shows on the status line |
| Nothing on | No count. Clear is not shown. With no `status` either, the status line is not there and takes no room |

## Layout & behaviour
- The bar fills the width it is given and is as tall as its rows. It needs a bounded width, and it has no intrinsic height: its rows are known only once it is laid out.
- The row wraps. It never scrolls sideways.
- **Two rows.** The options show in full when they fit on `maxRows` rows (2), counting the Filters button and the applied chips when those are in the row.
- **Collapsing.** When they do not fit, and the bar has `onFilters`:
  1. The Filters button leads.
  2. The first *m* options are shown, and every option that is on, all in the order the list gives them. The applied chips follow.
  3. The more text ends the row: `moreLabelBuilder(hidden)`, where *hidden* is the number of options not shown. When nothing is hidden there is no more text.
  4. *m* is the largest number for which all of that fits on `maxRows` rows.
  An option that is on is never hidden. If the ones that are on need more than `maxRows` rows by themselves, the row takes the rows it needs, with *m* at 0.
- Without `onFilters` there is no sheet to go to, so the options never collapse: they take the rows they need.
- Only the Filters button opens the sheet, after `motion.tapBeat` on a tap and at once from the keyboard, as everything that opens a surface does. The more text is not a button.
- Turning an option on or off can change which options are in view. The chip that was tapped stays in view while it is on, and keeps the keyboard focus. An option past the first *m* that is turned off leaves the row: keyboard focus then goes to the next option in view, else to the first applied chip, else to the Filters button.
- When an applied chip is removed, keyboard focus goes to the applied chip that takes its place, or to the Filters button when none does.
- The count on the Filters button is `filtersCount`. Left null, it is the number of options that are on plus the number of applied chips.
- Clear shows when `onClear` is given and the count is above 0. The bar clears nothing itself: the caller empties its filters.
- The fitting follows the text size setting and the reading direction: rows are counted as they are drawn.
- RTL: the row flows from the logical start; Clear sits at the logical end.
- Asserted: `onToggle` with options; `onFilters` when the bar has no options or `applied` is given; `filtersLabel` and `filtersSemanticLabelBuilder` whenever `onFilters` is given; `moreLabelBuilder` with options and `onFilters`; `emptyLabel` when the bar has no options; a `caption` or a `semanticLabel`; `maxRows >= 1`; option values unique.

## Motion
None of its own. A chip turning on or off moves on its own clock (see [chip.md](chip.md)). The set of chips in view changes at once. The Filters button's press wash fades over `durFast` (120 ms), `easeOut`, and at once under reduced motion.

## Accessibility
- The row is a group named by `semanticLabel`, or by the caption when that is left null ("Filter by type"). The caption's text is the group's name and is not read a second time.
- An option is a button with its label and its selected state, as a choice chip.
- An applied chip is a button named by its `removeSemanticLabel`: the label, then what the tap does ("Time off, remove filter").
- The Filters button is a button named by `filtersSemanticLabelBuilder(count)` ("Filters, 1 applied").
- The more text and the empty text are read as plain text.
- The status text is a polite live region: a new count is read when the filters change.
- Keys: Tab goes through the Filters button, the chips in order, then Clear. Enter and Space turn an option on or off and press the buttons. On an applied chip Backspace and Delete remove it too.
- Every target is at least 44 × 44.
- All copy is caller-localized.

## API
`AuraFilterBar<T extends Object>`:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `options` | `List<AuraFilterOption<T>>` | `[]` | The options that stay on the page |
| `selected` | `Set<T>` | `{}` | The options that are on |
| `onToggle` | `ValueChanged<T>?` | null | Called with the value of the option that was tapped |
| `caption` | `String?` | null | Names the set of options: "Filter by type". Only with options |
| `semanticLabel` | `String?` | null | The group's spoken name. Null: the caption |
| `applied` | `List<AuraAppliedFilter>?` | null | The filters added from the sheet. Null: this screen has none to add |
| `filtersLabel` | `String?` | null | The Filters button's word |
| `onFilters` | `VoidCallback?` | null | Opens the sheet |
| `filtersSemanticLabelBuilder` | `String Function(int count)?` | null | The Filters button's spoken name: "Filters, 1 applied" |
| `filtersCount` | `int?` | null | The count on the Filters button. Null: options on plus applied chips |
| `emptyLabel` | `String?` | null | Beside the Filters button when nothing is applied: "No filters applied" |
| `moreLabelBuilder` | `String Function(int hidden)?` | null | The more text: "16 more options", "1 more option" |
| `status` | `String?` | null | The status line: "33 requests · 1 filter on" |
| `clearLabel` | `String?` | null | Clear's word. Required with `onClear` (asserted) |
| `onClear` | `VoidCallback?` | null | Called by Clear |
| `maxRows` | `int` | 2 | The rows the options may take before they collapse |

`AuraFilterOption<T>`: `value` (`T`, required), `label` (`String`, required), `icon` (`AuraIconName?`).

`AuraAppliedFilter`: `label` (`String`, required), `removeSemanticLabel` (`String`, required), `onRemove` (`VoidCallback`, required).

The fitting is a pure function, tested by itself: from the row's width, the gap, whether the Filters button leads whatever fits, the widths of the Filters button, of each option and applied chip, of the more text for each number hidden, the set that is on and `maxRows`, it gives the options in view.

## Content guidelines
- A row holds options or added filters. When a screen needs both, the options come first and the added ones follow.
- The caption says what the options filter by: "Filter by type". Keep the options to a word or two each.
- The status line gives the number of results, then how many filters are on: "33 requests · 1 filter on".
- The button says "Filters". Clear says "Clear".
- An applied chip's spoken name ends with what the tap does: "Time off, remove filter".
- One kind of filter fits in the row. Two or three kinds, or a sort order, go in a sheet behind the Filters button. Four or more, or a search, take a full page.

## Example
```dart
// Options
AuraFilterBar<RequestType>(
  caption: 'Filter by type',
  options: const [
    AuraFilterOption(value: RequestType.timeOff, label: 'Time off'),
    AuraFilterOption(value: RequestType.expenses, label: 'Expenses'),
    AuraFilterOption(value: RequestType.timecards, label: 'Timecards'),
  ],
  selected: types,
  onToggle: toggleType,
  filtersLabel: 'Filters',
  onFilters: openFilters,
  filtersSemanticLabelBuilder: (count) => count == 0 ? 'Filters' : 'Filters, $count applied',
  moreLabelBuilder: (hidden) => hidden == 1 ? '1 more option' : '$hidden more options',
  status: '33 requests · 1 filter on',
  clearLabel: 'Clear',
  onClear: clearFilters,
)

// Added
AuraFilterBar<Never>(
  semanticLabel: 'Filter approvals',
  applied: [
    AuraAppliedFilter(label: 'Time off', removeSemanticLabel: 'Time off, remove filter', onRemove: removeTimeOff),
  ],
  filtersLabel: 'Filters',
  onFilters: openFilters,
  filtersSemanticLabelBuilder: (count) => count == 0 ? 'Filters' : 'Filters, $count applied',
  emptyLabel: 'No filters applied',
  status: '12 requests · 1 filter on',
  clearLabel: 'Clear',
  onClear: clearFilters,
)
```

## Related
[chip.md](chip.md), [chip-rail.md](chip-rail.md), [../01-buttons/text-button.md](../01-buttons/text-button.md), [../02-inputs-and-forms/multi-select-sheet.md](../02-inputs-and-forms/multi-select-sheet.md), [../00-primitives/focus-and-keyboard.md](../00-primitives/focus-and-keyboard.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
