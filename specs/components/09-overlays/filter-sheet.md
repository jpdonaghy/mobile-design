---
id: filter-sheet
kind: component
family: overlays
name: "AuraFilterSheet"
summary: "The sheet behind the Filters button: one to three groups of filters, a count of results, and Reset."
status: review
size: L
logic: false
deps: [sheet, sheet-header, checkbox, field, select-field, select-menu, filter-bar, button, text-button, focus-and-keyboard]
---
# AuraFilterSheet

> The sheet behind the Filters button: one to three groups of filters, a count of results, and Reset.

| | |
|---|---|
| Category | Overlays |
| Tier | Overlay (full-width bottom sheet) |

## Purpose
The filters of a list, set in one sheet. Each kind of filter is a group with its own label: a list of options to tick, or one value picked from a short menu, like the sort order. Every change takes effect at once, on the list behind. The button at the bottom says how many results there are and closes the sheet. Reset sits beside it.

**Use when**
- A list has two or three kinds of filter, or a sort order.
- One kind of filter has more options than fit in two rows of chips above the list.

**Don't use when**
- One short set of options is all there is. Keep it on the page in a [Filter bar](../04-chips-badges-avatars/filter-bar.md).
- There are four or more kinds of filter, a search, or saved filters. Use a full page.
- People pick from one long list and should confirm before anything changes. Use a [Multi-select sheet](../02-inputs-and-forms/multi-select-sheet.md).
- The space is a small dialog. Filters never go in one.

## Anatomy
A sheet ([`AuraSheet`](sheet.md), content-fit), top to bottom:
1. **Head** (pinned): an [`AuraSheetHeader`](sheet-header.md) with the title and Close.
2. **Body** (scrolls): the groups, in the order given. Each has
   1. a **caption**, and
   2. either **rows**, one [`AuraCheckbox`](../02-inputs-and-forms/checkbox.md) row per option with a line between rows (decision `filter-sheet-many`), or a **field**: an [`AuraSelectField`](../02-inputs-and-forms/select-field.md) in its [`AuraField`](../02-inputs-and-forms/field.md), which opens a [Select menu](../02-inputs-and-forms/select-menu.md) under itself (decision `filter-sheet-one-value`).
3. **Footer** (pinned): **Reset** at the start, the **results button** filling the rest (decisions `filter-sheet-reset`, `filter-sheet-button`).

Part ids, back to front: `scrim`, `surface`, `grabber`, `title`, `close`, `group`, `caption`, `row`, `divider`, `field`, `footer`, `footer-line`, `reset`, `results`. In a one value group the caption is the Field's own label, inside `field`.

## Variants
None. A group is one of two kinds, by what it is given.

| Group | For | Drawn as |
|---|---|---|
| Options | Any number of values, several at once | Checkbox rows, always, whatever their number |
| One value | Two to eight values, one at a time: a sort order, a period | A select field that opens a menu under itself |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Presentation | `AuraSheet`, content-fit: it opens at the height of its content, up to the full detent (93%), and the body scrolls past that. Scrim, surface, grabber and corners are the sheet's |
| Head | `AuraSheetHeader`: the title alone, and Close |
| Body padding | `padScreen` (comfortable 20; compact 16; spacious 24) at the sides; `s2` (8) above the first group; `s5` (20) under the last |
| Between groups | `s5` (20) |
| Caption, options group | The type and colour an `AuraField` draws its label in, so every group in the sheet is labelled alike. `s1` (4) under it before the first row |
| Rows | `AuraCheckbox` rows, `contained` (the body already pads them): the label only. A 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) under every row but the group's last |
| One value group | `AuraField` with the caption as its label and `collapseEmptyFoot: true`, holding an `AuraSelectField` |
| Footer | The sheet's footer slot: `padScreen` at the sides, `s3` (12) above, `s6` (24) below or the safe area if larger; the sheet's line on its top edge. Reset stays beside the results button, by decision `filter-sheet-reset`: this footer is the one that is not the shared pair |
| Reset | The [text button](../01-buttons/text-button.md)'s label form, `brand` emphasis, with keyboard focus and its ring as the [filter bar](../04-chips-badges-avatars/filter-bar.md)'s Clear; `s2` (8) at its sides. As wide as its label and its sides. It is pulled out by `s2` at the start, so its label starts on the body's column, in line with the captions; its tap area and its washes reach `s2` into the side padding. Centred on the results button's height |
| Reset → results button | `s3` (12), from Reset's box |
| Results button | [`AuraButton`](../01-buttons/button.md), `primary`, filling the rest of the row. Its label is `resultsLabel` |

## States
| State | Behaviour |
|---|---|
| Option ticked or not | The checkbox row's own. A tap calls the group's `onToggle` with the option's value, at once |
| Value picked | The field shows it. The group's `onChanged` is called at once |
| Menu open | The field's arrow points up; the menu hangs under the field, over the groups below and, if it reaches, the footer |
| Results | The results button's label follows the filters, since the caller writes it: "Show 33 requests" |
| No results | The label says so ("No matches"). The button stays enabled: it still closes the sheet |
| Nothing to reset | `onReset` null: Reset shows its disabled look |

## Layout & behaviour
- **Live.** The sheet holds no draft. Each change goes to the caller at once, and the list behind follows. There is nothing to cancel: Close and the results button do the same thing, close the sheet.
- The sheet is controlled. It shows what it is given and is rebuilt when `listenable` says the filters changed.
- Reset calls `onReset`. The caller puts every group back to its starting values; the sheet stays open.
- It opens only from the Filters button of a [Filter bar](../04-chips-badges-avatars/filter-bar.md).
- One to three groups (asserted), in the order given. Option values unique within a group. A one value group has two to eight values (asserted), as its menu needs.
- Dismissal: the results button, Close, Esc, Back, a tap on the scrim, a pull down. All leave the filters as they are.
- Long groups scroll in the sheet's one scroller. The head and the footer stay.
- RTL: Reset at the logical start, the results button after it.
- At large text sizes, when Reset and the results button do not fit side by side, Reset moves under the results button, centred, `s2` (8) below it. Focus and reading order follow the drawing: the results button, then Reset.

## Motion
The sheet's own. Checkbox rows and the menu move on their own clocks. The results button's label changes at once.

## Accessibility
- The scrim is a button with `barrierLabel`. The title is a header. Close has `closeSemanticLabel`.
- An options group is a container named by its caption, and its rows are checkboxes. A one value group is the field alone, a button named by its label that says its value and whether its menu is open: nothing says the caption twice. The menu is named by the group's caption.
- The results button's label is a polite live region: a new count is read as the filters change.
- Keys: Tab goes through Close, each row and field in order, Reset, then the results button (the results button, then Reset, when Reset is under it). Space ticks a row. Enter and Space open a field's menu. Esc closes the menu if one is open, otherwise the sheet.
- All copy is caller-localized.

## API
`showAuraFilterSheet(...)` shows it and completes when it closes:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `context` | `BuildContext` | required | |
| `builder` | `WidgetBuilder` | required | Returns the `AuraFilterSheet`, from the filters as they are now |
| `listenable` | `Listenable?` | null | Rebuilds the sheet when it notifies: the caller's filters |
| `barrierLabel` | `String` | required | The scrim's spoken name |
| `useRootNavigator` | `bool?` | null | Null: resolved from `AuraOverlayScope`, as `showAuraSheet` does |

`AuraFilterSheet`:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | `String` | required | "Filters" |
| `closeSemanticLabel` | `String` | required | Close's spoken name |
| `groups` | `List<AuraFilterGroup>` | required | One to three |
| `resultsLabel` | `String` | required | The results button: "Show 33 requests", "No matches" |
| `resetLabel` | `String` | required | "Reset filters" |
| `onReset` | `VoidCallback?` | null | Null: nothing to reset, Reset is disabled |

`AuraFilterGroup.options<T>`: `caption` (`String`, required), `options` (`List<AuraFilterOption<T>>`, required; the filter bar's option), `selected` (`Set<T>`, required), `onToggle` (`ValueChanged<T>`, required).

`AuraFilterGroup.value<T extends Object>`: `caption` (`String`, required), `options` (`List<AuraSelectOption<T>>`, required, two to eight), `value` (`T?`, required), `placeholder` (`String`, required), `onChanged` (`ValueChanged<T>`, required).

## Content guidelines
- The title is "Filters", or names what is filtered: "Filter requests".
- A caption names one kind of filter in a word or two: "Request type", "Status", "Sort by".
- The results button says what people will see when they close: "Show 33 requests". With none it says "No matches".
- Reset says "Reset filters".
- Back on the page, the options that are also in the filter bar show ticked there, and the others show as chips people can remove. The count on the Filters button matches what is on.

## Example
```dart
showAuraFilterSheet(
  context: context,
  barrierLabel: 'Close filters',
  listenable: filters,
  builder: (context) => AuraFilterSheet(
    title: 'Filters',
    closeSemanticLabel: 'Close filters',
    groups: [
      AuraFilterGroup.value<Sort>(
        caption: 'Sort by',
        options: sortOptions,
        value: filters.sort,
        placeholder: 'Choose an order',
        onChanged: filters.setSort,
      ),
      AuraFilterGroup.options<RequestType>(
        caption: 'Request type',
        options: typeOptions,
        selected: filters.types,
        onToggle: filters.toggleType,
      ),
    ],
    resultsLabel: filters.count == 0 ? 'No matches' : 'Show ${filters.count} requests',
    resetLabel: 'Reset filters',
    onReset: filters.isDefault ? null : filters.reset,
  ),
);
```

## Related
- [AuraFilterBar](../04-chips-badges-avatars/filter-bar.md), [AuraSheet](sheet.md), [AuraSheetHeader](sheet-header.md), [showAuraSelectMenu](../02-inputs-and-forms/select-menu.md), [AuraCheckbox](../02-inputs-and-forms/checkbox.md), [AuraMultiSelectSheet](../02-inputs-and-forms/multi-select-sheet.md)
- [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
