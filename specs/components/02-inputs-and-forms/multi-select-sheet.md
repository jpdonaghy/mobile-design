---
id: multi-select-sheet
galleryScreen: [360, 720]
kind: component
family: inputs-and-forms
name: "AuraMultiSelectSheet"
summary: "A sheet for picking several options from a long list, saved with Apply or dropped with Cancel."
status: review
size: L
logic: true
deps: [sheet, button, text-button, chip, search-field, banner, focus-and-keyboard, pressable, selection-mark, sheet-actions]
---
# AuraMultiSelectSheet

> A sheet for picking several options from a long list, saved with Apply or dropped with Cancel.

| | |
|---|---|
| Category | Forms |
| Tier | Overlay (full-width bottom sheet) |

## Purpose
A sheet that slides up with a list of checkboxes and two buttons at the bottom: one saves, one cancels. Nothing counts until people save. Cancel and Close both drop the changes.

**Use when**
- People pick several values from a long list or a list loaded from data.
- A button or row you already have opens the sheet.
- The choice should save as one deliberate action.

**Don't use when**
- Two to six options fit on the page. Use [Checkbox group](checkbox-group.md).
- People pick one value. Use [Select field](select-field.md).
- Filters should show results at once. Use [Chip](../04-chips-badges-avatars/chip.md) or [Chip rail](../04-chips-badges-avatars/chip-rail.md).

## Anatomy
Sheet (see `AuraSheet`: surface `surfaces.surface`, top corners `radius.lg` 20, 32 x 4 grabber pill in `hairlines.lineStrong`), top to bottom:
1. **Head** (pinned, padding `padScreen` horizontal / `s3` 12 vertical): optional kicker, title and optional subtitle at start, 8 gap, close icon button at end.
2. **Below-head** (pinned, only when search/filters are shown or a commit failure exists; padding `padScreen` horizontal, `s3` top): failure banner, search field, filter chips.
3. **Scrolling body**: the Select all row (a checkbox, its label and the count of picks at the start, Clear at the end, a line under it), then rows or the empty-results banner. A long list that opens with picks lists those first, above a divider.
4. **Footer**: [AuraSheetActions](../09-overlays/sheet-actions.md): the hint as its `status` while nothing is picked, the commit button as its primary, Cancel as its secondary under it. The sheet's footer slot and its line are the sheet's.

Part ids, back to front: scrim, surface, grabber, kicker, title, subtitle, close, failure-banner, search-field, filter-chip, select-all, select-all-checkbox, select-all-label, count, clear, row, applied-divider, checkbox, check, label, description, supporting-line, trailing, trailing-label, press-layer, focus-ring, empty-results, footer-line, status-line, primary, secondary. The footer's three are the shared footer's names.

## Variants
Optional parts: kicker, search (+ clear), filter chips, the hint, async commit gate. No visual variants otherwise.

Discovery controls (search and filters) are shown only when `options.length > searchThreshold` (default 10) AND (`searchPlaceholder != null` OR `filters` non-empty). When they are hidden, no query or filter applies and every option is listed. The threshold is the same for every sheet of options: more than 10 (decision `select-search-from`).

## Sizes / Dimensions
| Part | Value |
|---|---|
| Presentation | Modal bottom sheet filling the screen width. It fits its content (decision `multi-select-open-height`): as tall as its head, its whole list and its footer need, and no taller than the sheet's full height, 93% of the screen. It has no detents and is not dragged between heights. It keeps the height it opened at while search or a filter shortens the list (`keepFitHeight`), so the search field stays where it is. Open/close 220 ms (`durMedium`); no animation if reduced motion |
| Scrim | The page dim: `surfaces.scrim` at 48% in light, 62% in dark (`AuraSheet.scrimOf`; see [overlays](../../foundations/overlays.md)) |
| Kicker | `kicker` 14/20 · 500, `ink.secondary` (`#26293D` / `#DCDFE9`), `s1` (4) above the title, as the sheet header draws it: it wraps |
| Title | `sheetTitle` 24/28 · 700 (tracking -0.01em), `ink.primary` (`#121524` / `#F0F2F6`) |
| Subtitle | `body` 16/24 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`), `s1` (4) below the title |
| Close button | The [sheet header](../09-overlays/sheet-header.md)'s Close: a filled 44 circle with the `close` glyph; keyboard focus draws the canonical ring (pill, outside, 2 px gap, paint only) |
| Search | [`AuraSearchField`](search-field.md) (48 high) |
| Search to chips gap | `s3` (12) |
| Failure banner to discovery gap | `s3` (12) |
| Filter chips | `AuraChip`, in a wrapping flow, 8 (`s2`) apart in a row. Rows of pills are `s3` (12) apart: the chips' 44 tall tap areas touch, so the run spacing is 0 (decision `chip-row-gap`). Active = `filters[index]` selected; keyboard focus draws the canonical ring (pill, outside, 2 px gap, paint only) |
| Select all row | First in the scrolling body. Min height `rowH` (comfortable 56; compact 48; spacious 64), as the rows under it (decision `row-height-switch-menu`), horizontal padding `padScreen` (20), a 1 px `hairlines.line` on its bottom edge, inside the row, across the padded width (decision `multi-select-select-all`). It is the one line in the list besides the applied divider |
| Select all checkbox | The rows' checkbox (22 x 22), at the same distance from the start as theirs, so it stands in their column. Off, a dash, or a check (see States). The dash is 10 x 2 (`s2 + s1/2` by `s1/2`), centred, `selection.onIndicator` on a `selection.indicator` box |
| Select all label | `label` 16/24 · 500, `ink.primary`; `s3` (12) after the checkbox, so it starts where the rows' labels start. One line, ellipsis |
| Count | `metadata` strong 12/16 · 500 with proportional figures (it is a phrase: tabular figures would widen its space), `ink.secondary` (`#26293D` / `#DCDFE9`); `s2` (8) after the label, centred on the row. One line |
| Select all tap area | The checkbox, the label and the count are one target, from the checkbox to the count's end, at least 48 tall. It is padded `s1` (4) as Clear is, and keyboard focus draws the canonical ring round that padded box (`radius.sm` + 2, outside, 2 px gap, paint only), so the ring stays inside the row |
| Clear | Drawn as an `AuraTextButton`, `brand` emphasis, with keyboard focus added; at the logical end, centred on the row; at least `s2` (8) from the count, which gives way first (ellipsis). Keyboard focus draws the canonical ring (`radius.sm` + 2, outside, 2 px gap, paint only) |
| Applied divider | 1 px `hairlines.lineStrong` (`#C1C5D0` / `#494F60`) across the padded width, `s2` (8) above and below it, between the applied rows and the rest |
| Row min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Row padding | horizontal `padScreen` (20), vertical `s3` (12) (decision `row-two-line-metrics`) |
| Row divider | none. A row carries no line: its checkbox marks it (decision `multi-select-row-line`) |
| Checkbox | [AuraSelectionMark](../00-primitives/selection-mark.md)`.box`: 22 x 22 (`s5 + s1/2`), radius `radius.xs` (soft 6; sharp 2), border 2; check glyph 12 (`s3`) |
| Checkbox place | Centred on the label when it is alone; at the top, dropped by `s1/2` (2), when description or supporting lines follow |
| Checkbox to text gap | `s3` (12) |
| Row label | `label` 16/24 · 500 |
| Description and supporting lines | `bodySmall` 14/20 · 400; each 1 (`listRowLineGap`) under the line before it; description first |
| Trailing | `title` 20/24 · 500, in the label's colour for each state (single line, end-aligned) with optional trailingLabel below in `bodySmall` 14/20, 1 (`listRowLineGap`) under it; 12 (`s3`) from the text column; column is vertically centered with the row |
| Empty results | `AuraBanner`, neutral tone, no icon, title = `emptyResultsLabel`, horizontal padding `padScreen` |
| Hint | `bodySmall` 14/20 · 400, `ink.secondary`; in the footer above the commit button, `s2` (8) between them. Only while the draft is empty and `emptySelectionHint` is given |
| Commit button | `AuraButton`, primary, `full`, label from `commitLabelBuilder(draftCount)`; keyboard focus draws the canonical ring (`radius.md` + 2, outside, 2 px gap, paint only; no padding is added or animated) |
| Cancel button | The footer's secondary: ghost, full width, label `cancelLabel`, `s2` (8) under the commit button; disabled while committing (decision `multi-select-footer`) |

Row and checkbox colors. A picked row has no fill and keeps its inks: the checkbox says it.

| State | Row fill | Label and trailing value | Description / supporting / trailing label | Checkbox |
|---|---|---|---|---|
| Unselected | transparent | `ink.primary` | `ink.secondary` | transparent fill, border `hairlines.lineControl` (`#7B8290` / `#9AA1AD`; decision `mark-edge`) |
| Selected | transparent | `ink.primary` | `ink.secondary` | fill and border `selection.indicator` (`#121524` / `#F0F2F6`), check `selection.onIndicator` (`#F0F2F6` / `#121524`) |
| Keyboard focused | as Unselected or Selected, plus the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); rows stand full width | as above | as above | as above |
| Disabled option | transparent | `ink.quaternary` (`#54565A` / `#9AA1AD`) | `ink.quaternary` | selected: fill/border `ink.quaternary`, check `selection.onIndicator`; unselected: border `hairlines.line`, as every disabled empty mark |
| Pressed | 6% ink wash (tint) | | | |

## States
| State | Behaviour |
|---|---|
| Idle | Draft = `initialValues` filtered to values that exist in `options` (disabled options stay in the draft if initially selected). Commit shows its count |
| Row toggled | Adds/removes from draft; clears any commit failure; checkbox cross-fades |
| Select all | The checkbox is off while no visible enabled option is picked, shows a dash while some are, and a check when all are. A tap picks every visible enabled option; when all of them are picked already it unpicks exactly those. It acts on VISIBLE enabled options only. The label is `selectAllLabel`; while a query is typed it is `selectAllResultsLabelBuilder(visibleCount)` ("Select all 4 results"). Disabled look and inert when there is no visible enabled option, or while committing: the box as a disabled row's, the label and the count in `ink.quaternary` |
| Count | `selectedCountLabelBuilder(draftCount)`: everything in the draft, shown or hidden by the search ("3 selected") |
| Clear | Unpicks every enabled option, shown or hidden by the search. Not shown, and taking no room, while the draft holds none of them. Disabled look and inert while committing |
| Applied first | When the sheet opens with more than `searchThreshold` options and some of `initialValues` among them, those options are listed first, sorted by label ignoring case (equal labels keep their source order), then the divider, then the rest in source order. The order is set once, when the sheet opens: rows never move while it is open, whatever is picked. Search and filters narrow both groups; the divider shows only while both have rows. With `searchThreshold` options or fewer, every option keeps its source order |
| Search / filter | Query trimmed; case-insensitive substring match on `label`, `description`, `searchTerms`; combined (AND) with the active filter. Not searched: supporting lines. First filter is active by default (include an "All" filter yourself). The count still says how many are picked in all. Changing query or filter clears a commit failure |
| No matches | Empty-results banner replaces rows. The Select all row stays, with its checkbox off and inert |
| Nothing picked | The hint shows in the footer, when given. The commit button stays available |
| Committing | Commit button shows loading and is inert. Rows, search and chips stop answering, are not announced as enabled and keep their look; they leave the focus order. Close, Cancel, Select all and Clear show their disabled looks. Back, Esc, a pull and the barrier are all held |
| Commit failure | Danger `AuraBanner` (title, optional message) at the top of the pinned region; sheet stays open; announced once as a polite live region ("title. message") |
| Commit success / no gate | Pops with the selection |
| Commit throws | Committing ends, the sheet stays open and the error is passed on to the caller |

## Layout & behaviour
- Selection returned in SOURCE order (not tap order), as `List<T>`; null if dismissed.
- The commit button is always available (a selection of 0 is allowed); the label includes the draft count.
- `onCommit` (optional async gate): returns `AuraMultiSelectCommitResult.success()` (closes with the selection) or `.failure(title:, message?:)` (stays open and shows the banner). `onCommittingChanged` reports begin/end of the async phase so the host can block external dismissal.
- Dismissal (when not committing): Cancel, the close button, Esc key, barrier tap, or pulling the sheet down all pop with null. It leaves only when pulled `s9` (56) below where it rests or flung down, as every sheet does; a shorter pull springs back.
- Long lists render lazily inside the sheet's single scroller. The top body edge fades once scrolled; the footer's line cuts the list at the bottom.
- Option values must be unique (asserted); list non-empty; `searchThreshold >= 0`. If `searchPlaceholder` is set, both search labels and `selectAllResultsLabelBuilder` are required.
- RTL: logical start/end throughout; text scaling grows rows.
- The sheet is one complete sheet. It does not go inside a sheet stack as a second layer.

## Motion
| What | Duration | Curve |
|---|---|---|
| Sheet open/close | `durMedium` 220 ms | platform default; none under reduced motion |
| Checkbox fill/border | `durBase` 180 ms | `standard` cubic-bezier(0.4, 0, 0.2, 1) |
| Check glyph switch | `durFast` 120 ms | default |
| Row press wash | 0 ms in, 120 ms out | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |

Reduced motion: checkbox, check and ring changes become instant, and the sheet route has no animation.

## Accessibility
- Barrier is a button with `barrierLabel`, tap dismisses (disabled while committing).
- Title is a header; spoken as "kicker, title, subtitle". Close has `closeSemanticLabel`.
- Each row: one node, label = label, description, supporting lines, trailing, trailingLabel, then `selectedSemanticLabel` or `notSelectedSemanticLabel`, all joined with ", "; checked state; enabled state.
- Select all is one checkbox node: its label, then the count ("Select all, 3 selected"), with the checked, mixed or unchecked state. Clear and Cancel are buttons named by their labels.
- The hint is a polite live region: it is read when the last pick goes.
- Rows, Select all, Clear, close, filter chips, the commit button and Cancel are all keyboard reachable; Enter and Space activate; the canonical focus ring (controls) or the row ring (rows) marks keyboard focus. Esc closes.
- Commit failure is a live region.
- All visible copy is caller-localized (kicker, count, commit and cancel labels, select all, clear, the hint, selected/not selected, empty results, search labels).

## API
`AuraMultiSelectSheet<T>` (shown via `showAuraMultiSelect<T>`, which additionally takes `barrierLabel` (required) and `useRootNavigator`, and completes with the picked values in source order, or null when the sheet is dismissed):

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `kicker` | `String?` | null | Small label above the title: the place this list belongs to |
| `title` | `String` | required | Pinned sheet title |
| `subtitle` | `String?` | null | Instructional context |
| `closeSemanticLabel` | `String` | required | Close label |
| `options` | `List<AuraMultiSelectOption<T>>` | required, non-empty, unique | Source-ordered |
| `initialValues` | `List<T>` | required | Committed values copied into the draft |
| `selectedCountLabelBuilder` | `String Function(int count)` | required | The count beside Select all: "3 selected" |
| `commitLabelBuilder` | `String Function(int count)` | required | Commit label with the selected count: "Apply (3)" |
| `cancelLabel` | `String` | required | The second button. It closes the sheet and drops the draft |
| `emptySelectionHint` | `String?` | null | Shown above the buttons while nothing is picked: "Nothing selected. Apply clears this one." |
| `selectAllLabel` | `String` | required | The Select all checkbox's label |
| `selectAllResultsLabelBuilder` | `String Function(int count)?` | null | Its label while a query is typed: "Select all 4 results". Required with search (asserted) |
| `clearLabel` | `String` | required | The Clear button |
| `selectedSemanticLabel` | `String` | required | Spoken checked state |
| `notSelectedSemanticLabel` | `String` | required | Spoken unchecked state |
| `emptyResultsLabel` | `String` | required | |
| `onCommit` | `Future<AuraMultiSelectCommitResult> Function(List<T>)?` | null | Async gate |
| `onCommittingChanged` | `ValueChanged<bool>?` | null | Async begin/end |
| `searchPlaceholder` | `String?` | null | Enables search |
| `searchSemanticLabel` | `String?` | null | Required with search |
| `clearSearchSemanticLabel` | `String?` | null | Required with search |
| `filters` | `List<AuraMultiSelectFilter<T>>` | `[]` | Predicates shown as chips |
| `searchThreshold` | `int` | 10 | Search and filters show, and applied options are listed first, when the option count exceeds this |

`AuraMultiSelectOption<T>`: `value` (required), `label` (required), `description?`, `supportingLines` (`[]`), `trailing?`, `trailingLabel?`, `searchTerms` (`[]`), `enabled` (true). Unlike `AuraSelectOption` there is no `semanticLabel` or `sectionLabel`.
`AuraMultiSelectFilter<T>`: `label`, `matches` (`bool Function(AuraMultiSelectOption<T>)`).
`AuraMultiSelectCommitResult`: `success()` or `failure(title:, message?)`.

## Content guidelines
- The caller supplies all strings, including the count ("3 selected") and the commit label, which names the action and the count: "Apply (3)".
- Cancel says "Cancel". The hint says what saving nothing does: "Nothing selected. Apply clears this one."
- Provide an "All" filter first if filters are used; filters narrow, they do not select.
- Keep labels short; put facts in description / trailing.

## Example
```dart
AuraMultiSelectSheet<String>(
  title: 'Approve timecards',
  closeSemanticLabel: 'Close timecard selection',
  options: options,
  initialValues: selectedIds,
  selectedCountLabelBuilder: (count) => '$count selected',
  commitLabelBuilder: (count) => 'Approve ($count)',
  cancelLabel: 'Cancel',
  selectAllLabel: 'Select all',
  clearLabel: 'Clear',
  selectedSemanticLabel: 'Selected',
  notSelectedSemanticLabel: 'Not selected',
  emptyResultsLabel: 'No matching timecards',
  onCommittingChanged: onCommittingChanged,
);
```

## Related
- [AuraSelectPanel](select-panel.md), [AuraSelectField](select-field.md), [AuraSearchField](search-field.md)
- [../../foundations/motion.md](../../foundations/motion.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md)
