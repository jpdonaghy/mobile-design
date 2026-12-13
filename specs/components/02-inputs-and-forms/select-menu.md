---
id: select-menu
kind: component
family: inputs-and-forms
name: "AuraSelectMenu"
summary: "A small list of values that drops under a select field inside a sheet."
status: review
size: L
logic: false
deps: [select-field, field, pressable, focus-and-keyboard, icon]
---
# AuraSelectMenu

> A small list of values that drops under a select field inside a sheet.

| | |
|---|---|
| Category | Forms |
| Tier | Overlay (anchored to its field) |

## Purpose
A short list that opens right under a select field, as wide as the field. A tap picks a value and closes it. It is for a field that already sits in a sheet, where sliding up a second sheet would be too much: the sort order in a filter sheet (decision `filter-sheet-one-value`).

**Use when**
- A select field inside a sheet picks one of eight values or fewer.

**Don't use when**
- The field is on a page or in a full-screen modal. Use a sheet with a [Select panel](select-panel.md).
- There are more than eight values, or people need to search them. Use a [Select panel](select-panel.md).
- People pick several values. Use a [Multi-select sheet](multi-select-sheet.md).
- The value is a date or a time. Use the pickers.
- The rows are actions. Use an [Action menu](../09-overlays/action-menu.md).

## Anatomy
1. **Catcher**: an unseen layer over the whole screen. A tap on it closes the menu. Nothing is dimmed.
2. **Panel**: a surface with an edge, rounded corners and a shadow, hanging from the field's enclosure.
3. **Row**: one per value. Its label at the start; the value that is chosen has a quiet fill and a check at its end (decision `select-chosen-row`).
4. **Press layer** on the row's box, and the focus ring round that box while the row has keyboard focus.

Part ids, back to front: `catcher`, `panel`, `row`, `fill`, `press-layer`, `focus-ring`, `label`, `check`.

## Variants
None.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Panel width | The width of the field's enclosure, edge to edge |
| Panel place | Under the enclosure, 6 (`s1` × 1.5) below it. When the room under it, down to the screen's safe bottom (the keyboard counts), is less than the panel is tall, it opens above: 6 above the Field's label row, so the label stays in sight. When neither side has room it opens on the side with more, and its rows scroll |
| Panel | Fill `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`), a 1 px edge in `hairlines.line` (`#DCDFE9` / `#393D50`) painted inside (`hairlines.lineControl` when the person asks for more contrast, as the action menu's panel), radius `radius.md` (soft 14; sharp 6; pill 14 at most: a list is never a stadium), the shadow the action menu's panel has |
| Panel padding | 6 (`s1` × 1.5) above the first row and below the last; none at the sides |
| Row | At least `rowH` tall (comfortable 56; compact 48; spacious 64), as the other rows are (decision `row-height-switch-menu`), with `s2` (8) above and below the label, so at larger text it grows with it; full panel width, `s4` (16) of padding at the start and the end, so a label stands under the field's value |
| Label | `label` 16/24 · 500, `ink.primary` (`#121524` / `#F0F2F6`). One line, ellipsis. The chosen value keeps this weight |
| Check | `check` at 20 (`s5`), `ink.primary`, at the row's end, centred on its height; at least `s2` (8) from the label. Only on the chosen value, and only that row makes room for it: the other labels run to the row's padding (decision `select-menu-check-place`) |
| Disabled value | Label in `ink.quaternary` (`#54565A` / `#9AA1AD`), and the check too when it is the chosen value; no press, no focus |

## States
| State | Behaviour |
|---|---|
| Closed | Nothing is drawn |
| Open | The panel shows; the field's arrow points up (`expanded` on the [Select field](select-field.md)) |
| Row pressed | `ink.primary` @ 6% wash on the row's box, with its corners. In at once, out over `durFast` (120 ms), `easeOut`. Selection haptic on touch-down |
| Row hover | Pointer only: the pressable's tint at `affordance.hoverMix` (4%) |
| Row focused | Keyboard only: the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)), the row's own box, the one the chosen fill has |
| Chosen value | Fill `surfaces.surface2` (`#F0F2F6` / `#26293D`) over the row's height, inset `s3` (12) from each side of the panel so it reaches `s1` (4) past the label and the check, with the row box's corners (`AuraRowFocus.boxCornerOf`: soft 8; sharp 0; pill 8), which are also the panel's corner less its padding. And the check at its end. With keyboard focus too, the fill and the ring are both drawn and the check stays |

## Layout & behaviour
- `showAuraSelectMenu` is called from the select field's `onPressed`, with the field's context. The menu finds the Field's enclosure through `AuraFieldScope.enclosureLink` and hangs from it. It follows the enclosure if the sheet moves.
- A tap on a value closes the menu and completes with that value. A tap on the chosen value closes it and completes with null: nothing changed.
- A tap outside, Esc, Back and Tab close it and complete with null. The tap outside does nothing else: it does not reach what is under it.
- When it closes, keyboard focus goes back to the field.
- The sheet behind is not dimmed and does not move.
- At most eight values (asserted), and at least two. Values unique.
- The panel never scrolls: eight rows of `rowH` and its padding are 460 tall at most at the default text size and the usual density (396 compact, 524 spacious). At larger text sizes rows grow with their label and the panel with them; if it would pass the screen's safe area it stops there and its rows scroll.
- RTL: labels at the logical start, the check at the logical end.
- The caller keeps the value and sets the field's `expanded` while the menu is open.

## Motion
The panel fades in and grows from 96% of its size (a constant of this component), from the edge it hangs by, over `durFast` (120 ms), `easeOut`. It leaves the same way, `durFast`, `easeOut`, and starts leaving at once. Reduced motion: it is there or it is not.

## Accessibility
- The field is a button that says whether it is expanded (see [select-field.md](select-field.md)).
- The panel is a list named by `semanticLabel` (the field's label). Each row is one node: its label, selected on the chosen value, enabled or not.
- The catcher is not announced. Esc and Back close the menu.
- Keys: the menu opens with focus on the chosen value, or on the first enabled value when none is chosen. Up and Down move through the enabled values and stop at the ends. Home and End go to the first and the last. Enter and Space pick. Tab closes the menu without a pick.
- Every row is at least 48 tall, at every density.

## API
`showAuraSelectMenu<T extends Object>(...)` completes with the picked value, or null when nothing changed:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `context` | `BuildContext` | required | The select field's context, inside its `AuraField` |
| `options` | `List<AuraSelectOption<T>>` | required | Two to eight values. Only `value`, `label`, `semanticLabel` and `enabled` are used |
| `value` | `T?` | null | The chosen value |
| `semanticLabel` | `String` | required | The list's spoken name: the field's label |

`AuraSelectMenuInPlace<T>` draws the menu open in place, hanging from a field it is given (`field`, `options`, `semanticLabel`, `value`, `open`, `above`, `onClosed`). It is for the gallery and for tests. Apps use `showAuraSelectMenu`.

## Content guidelines
- Values only: no icons, no second lines. A value that needs explaining belongs in a select panel.
- Keep each value to a few words: "Soonest first", "Latest first", "Most hours".

## Example
```dart
AuraField(
  label: 'Sort by',
  collapseEmptyFoot: true,
  child: Builder(
    builder: (context) => AuraSelectField<Sort>(
      placeholder: 'Choose an order',
      selectedOption: sortOptions.firstWhere((o) => o.value == sort),
      expanded: sortOpen,
      onPressed: () async {
        setState(() => sortOpen = true);
        final picked = await showAuraSelectMenu<Sort>(
          context: context,
          options: sortOptions,
          value: sort,
          semanticLabel: 'Sort by',
        );
        setState(() {
          sortOpen = false;
          sort = picked ?? sort;
        });
      },
    ),
  ),
)
```

## Related
- [AuraSelectField](select-field.md), [AuraField](field.md), [AuraSelectPanel](select-panel.md), [AuraActionMenu](../09-overlays/action-menu.md)
- [../00-primitives/focus-and-keyboard.md](../00-primitives/focus-and-keyboard.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
