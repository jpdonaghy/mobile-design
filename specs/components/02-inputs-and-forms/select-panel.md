---
id: select-panel
galleryScreen: [360, 720]
kind: component
family: inputs-and-forms
name: "AuraSelectPanel"
summary: "A list of options where people pick one, ready to place in any sheet."
status: review
size: L
logic: true
deps: [search-field, section-header, button, toast, sheet, sheet-header, sheet-actions, focus-and-keyboard, pressable]
---
# AuraSelectPanel

> A list of options where people pick one, ready to place in any sheet.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed (rows run edge to edge with a screen gutter) |

## Purpose
A vertical list of rows for picking one value, with optional search and section headings. It does not open itself, so a sheet you open shows it.

**Use when**
- People pick one value from a plain, rich, searchable or loaded list.
- A sheet you already have needs a list to pick from.

**Don't use when**
- Three to six answers fit on the page. Use [Choice group](choice-group.md).
- People pick several values. Use [Multi-select sheet](multi-select-sheet.md).
- You want a row layout of your own. Use these shared rows instead.

## Anatomy
Column, stretched:
1. **Search field** (optional): an [`AuraSearchField`](search-field.md) with horizontal padding `padScreen`, followed by an `s2` (8) gap. Only when `search` is supplied AND the source list has more than 10 options (decision `select-search-from`).
2. **Section header** (when an option's `sectionLabel` differs from the previous row's): a subsection header (kicker) padded `padScreen` horizontally, then an `s1` (4) gap.
3. **Option rows**.
4. **Empty-results message** (when search matches nothing): replaces rows.

Option row (left to right): text column (expanded), optional 12 gap + trailing column, 12 gap, the check's place. The chosen row has a quiet fill and a check at its end; no row has a circle, and there are no lines between rows (decision `select-chosen-row`).

Part ids, back to front: `scrim`, `surface`, `grabber`, `title`, `subtitle`, `close`, `search-field`, `section-header`, `option-row`, `fill`, `press-layer`, `focus-ring`, `text-column`, `label`, `description`, `supporting-line`, `trailing-column`, `trailing`, `trailing-label`, `check`, `empty-results-message`, `footer-line`, `status-line`, `primary`.

## Variants
Two commit modes exist in the adapters (the panel itself is controlled):

| Mode (`AuraSelectCommitMode`) | Behaviour |
|---|---|
| `immediate` | Selecting a different option closes the sheet/layer and commits it. Choosing the already-selected option closes with no change (sheet returns null; the layer calls no `onCommit`). Footer absent |
| `explicit` | Selection updates a local draft. The footer is [AuraSheetActions](../09-overlays/sheet-actions.md) with `applyLabel` as its primary. Apply with no valid draft shows `requiredSelectionMessage` in an inline validation lane above the button and in a toast with the `danger` tone. The toast is dismissed when the pick changes or the sheet closes, and a second press does not stack another; Apply with a value commits and closes. Requires non-blank `applyLabel` and `requiredSelectionMessage` (asserted). Changing the draft clears the inline message |

Adapters: `showAuraSelect<T>(context, title, barrierLabel, closeSemanticLabel, options, commitMode, initialValue?, subtitle?, applyLabel?, requiredSelectionMessage?, search?, useRootNavigator?)` opens a sheet (header with title/subtitle/close, body = panel, initial detent full). `auraSelectLayer<T>(title, closeSemanticLabel, options, commitMode, onCommit, initialValue?, subtitle?, applyLabel?, requiredSelectionMessage?, search?)` returns a layer builder for a sheet stack. The draft's initial value is kept only if it names an enabled option.

## Sizes / Dimensions
Option row:

| Part | Value |
|---|---|
| Row min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Row box | inset `padScreen - s1` from each side of the panel (comfortable 16; compact 12; spacious 20), so its fill reaches `s1` (4) past the title's column |
| Padding | horizontal `s3` (12) inside the row box, so the label starts `padScreen + s2` from the panel's edge (comfortable 28); vertical `s3` (12), as every row with two lines has (decision `row-two-line-metrics`) |
| Fill, chosen | `surfaces.surface2` (`#F0F2F6` / `#26293D`) over the row box, with the row box's corners (`AuraRowFocus.boxCornerOf`: soft 8; sharp 0; pill 8; decision `row-box-pill-corners`) |
| Focus ring | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)): the row box, the one the chosen fill has |
| Check | `check` at 20 (`s5`), `ink.primary` (disabled `ink.quaternary`, `#54565A` / `#9AA1AD`), at the row's end, `s3` (12) after the text or the trailing column. Only on the chosen row; its place is kept on every row, so choosing moves nothing |
| Check alignment | vertically centered for title-only rows; for rows with more lines, top-aligned and centred on the label's first line: 2 down at 100% text size, and further down as the text grows |
| Label | `label` 16/24 · 500, `ink.primary` (disabled `ink.quaternary`) |
| Description and each supporting line | `bodySmall` 14/20 · 400, `ink.secondary`; each 1 (`listRowLineGap`) under the line before it (decision `row-two-line-metrics`). Description first, then supportingLines (blank entries skipped) |
| Trailing column | `s3` (12) from the text column; right-aligned; capped at half the row's content width so large text cannot crowd out the label; value in `label` 16/24 · 500 (`ink.primary`/disabled `ink.quaternary`), trailingLabel 1 (`listRowLineGap`) below it in `bodySmall` 14/20 `ink.secondary` |
| Press | tint wash (ink @ 6%) on the row box, with its corners |
| Section header | kicker `label`-class: 14/20 · 500, `ink.secondary` (`#26293D` / `#DCDFE9`), NOT uppercased, with `s4` (16) space above |
| Empty message | `body` 16/24 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`), centered, padding `padScreen` all sides |
| Inline validation message (explicit mode) | The footer's `status`, `negative`, with its room kept (`reserveStatus`): `bodySmall` 14/20 · 400 in `negative.color` (`#820500` / `#FFABA6`), one line with ellipsis, `s2` (8) above the button as in every sheet footer (it was `s1`) |

Rows with support or a trailing label top-align text, trailing column and check; title-only rows center them.

## States
| State | Change |
|---|---|
| Unselected | No fill, no check |
| Selected | The quiet fill with its round corners, and the check at the end. With keyboard focus too, the fill and the ring are both drawn and the check stays |
| Keyboard focused | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)), the row's own box, the one the chosen fill has (shown only for keyboard/non-pointer focus) |
| Pressed | 6% ink wash on the row box, with its corners |
| Disabled option (`enabled: false`) or `onChanged == null` | Label, trailing value and check use `ink.quaternary`; not tappable, skipped in arrow traversal |
| Reselect | No value change; `onReselect` called |
| Search no results | Empty-results label in a polite live region |

## Layout & behaviour
- Order is source order; option values must be unique (asserted), non-empty list, and `value` (if set) must be one of them.
- Search: filters case-insensitively by `label`, `description` and `searchTerms` (substring), after trimming the query. Not searched: supporting lines, section labels. Search shows only for more than 10 source options and when `search` copy is provided; if it disappears the query is cleared.
- Section headers: shown when `sectionLabel` changes from the previous visible row (options should be grouped contiguously).
- Keyboard: Enter/Space activate the row. Arrow Down/Right = next enabled option, Up/Left = previous, wrapping at the ends; Home and End go to the first and the last enabled option. Arrow movement SELECTS (calls `onChanged`) and moves focus. One tab stop for the whole group: the selected enabled row, else the first enabled row. See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- Tap on the selected row calls `onReselect`; on another enabled row calls `onChanged(value)`.
- Panel is a column (min size); the sheet provides scrolling. RTL and text scaling supported (rows grow; no fixed height).

## Motion
Press wash instant in, 120 ms out (`easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)). The selection fill changes without animation. Sheet motion belongs to `AuraSheet`.

## Accessibility
- Group: radio-group role, container with explicit child nodes, optional `semanticLabel`.
- Each row: one node, label = `semanticLabel ?? label`, then description, supporting lines, trailing, trailingLabel joined with ", "; checked state, mutually-exclusive group, enabled state; children excluded.
- Section headings are announced as headings: each is a container node flagged as a header.
- Empty results are a live region.
- The chosen row is told by its check, which is `ink.primary` on the fill; the fill alone is not relied on.

## API
`AuraSelectPanel<T extends Object>`:

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `options` | `List<AuraSelectOption<T>>` | required, non-empty, unique values | Source-ordered options |
| `value` | `T?` | null | Controlled selection; null = unanswered |
| `onChanged` | `ValueChanged<T>?` | null | Chosen identity; null disables all rows |
| `onReselect` | `VoidCallback?` | null | Selected option chosen again |
| `search` | `AuraSelectSearchCopy?` | null | Search copy; search shows above 10 options |
| `semanticLabel` | `String?` | null | Spoken group label |

`AuraSelectOption<T>`: `value` (required), `label` (required), `description?`, `supportingLines` (`[]`), `trailing?`, `trailingLabel?`, `searchTerms` (`[]`), `semanticLabel?`, `sectionLabel?`, `enabled` (true).
`AuraSelectOption<T>` is its own type. It differs from the option type the choice group and the checkbox group share (`AuraSelectionOption`) and is not interchangeable with it.
`AuraSelectSearchCopy`: `placeholder`, `semanticLabel`, `clearSemanticLabel`, `emptyResultsLabel` (all required).

## Content guidelines
- All copy is caller-localized, including search and validation messages.
- Put a fact the choice needs in `description` / `trailing` (e.g. "16 hours available"); keep labels short.
- Use sections to group (e.g. "Available" / "Other"); put disabled/unavailable options with an explanation in the description.

## Example
```dart
AuraSelectPanel<String>(
  options: policies,
  value: draftPolicy,
  search: policySearchCopy,
  semanticLabel: 'Time off policy',
  onChanged: (value) => setState(() => draftPolicy = value),
)
```

## Related
- [AuraSelectField](select-field.md), [AuraMultiSelectSheet](multi-select-sheet.md), [AuraSearchField](search-field.md), [AuraField](field.md)
