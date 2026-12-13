---
id: sequence-rail
kind: component
family: navigation
name: "AuraSequenceRail"
summary: "A row of cards for moving through ordered records, such as pay periods or weeks."
status: review
size: L
logic: true
deps: [pressable, focus-and-keyboard, pinned-host, section-header]
---
# AuraSequenceRail

> A row of cards for moving through ordered records, such as pay periods or weeks.

| | |
|---|---|
| Category | Navigation |
| Tier | Full-bleed (owns its own screen gutters) |

## Purpose
A row of cells, one for each record in an ordered set: pay periods, weeks, the dates a balance is read at. Each cell names its record in short lines: a small line, the record's name or dates under it, and an amount when there is one. One cell is chosen, and the page under the rail shows that record. The row scrolls sideways and keeps the chosen cell in the middle. The rail is typed: an item carries an id of the caller's own type, and choosing a cell hands that id back.

It has two forms. `inline` sits in the page and scrolls away with it. `pinned` stays at the top of the page, and as the page scrolls it folds down to one line per cell so the content has more room.

**Use when**
- People move between fixed, ordered records and the page shows one at a time.
- It is used once on a screen, above the content it changes.

**Don't use when**
- People enter a date. Use [Date picker](../03-calendars-and-time/date-picker.md) or [Week picker](../03-calendars-and-time/week-picker.md).
- The choices are sections of a page with different content. Use [Tabs](tabs.md).
- The choices filter a list. Use chips.
- You want to show how far along a task is. The rail shows position, never completion. Use [Step indicator](../05-banners-and-alerts/step-indicator.md).

## Anatomy
1. **Band** (pinned only): full width, `surfaces.paper`, behind everything, so the page can pass under the rail.
2. **Strip**: a horizontal scroller with no scrollbar. Its start and end padding is the screen gutter.
3. **Cell**: one per item, a card as wide as its widest line. The whole cell is the tap target.
4. **Kicker** (optional): one line over the label, such as "Current period".
5. **Label**: the record's name or dates, such as "Nov 27 – Dec 10". Required.
6. **Amount** (optional): one small line under the label, such as "64:00 hours".
7. **Actions** (optional): `AuraSectionHeaderActions` on a row of their own under the strip, at the end edge, such as "All periods".
8. **Press layer** and **focus ring**, per cell.

Part ids, back to front: `band`, `strip`, `cell`, `kicker`, `label`, `amount`, `press-layer`, `focus-ring`, `actions`.

A heading over the rail is not part of it. In a section, an [AuraSectionHeader](../07-layout-and-containers/section-header.md) stands above the rail and carries the action instead (Layout).

## Variants

| `variant` | What it is |
|---|---|
| `inline` (default) | A child of the page. It scrolls with the page and never folds |
| `pinned` | Given to `AuraScreen(pinned:)`. It stays at the top, over the page, and folds as the page scrolls (Sizes: Folded) |

One look for both.

| Part | Token | Light | Dark |
|---|---|---|---|
| Band (pinned) | `surfaces.paper` | `#F8F9FB` | `#13151D` |
| Cell fill | `surfaces.surface` | `#FFFFFF` | `#1F222D` |
| Cell border (1 px) | `hairlines.line` | `#DCDFE9` | `#393D50` |
| Kicker, amount | `ink.secondary` | `#26293D` | `#DCDFE9` |
| Label | `ink.primary` | `#121524` | `#F0F2F6` |
| Chosen cell fill and border | `brand.primary` | `#121524` | `#F0F2F6` |
| Chosen label | `brand.ink` | `#F0F2F6` | `#121524` |
| Chosen kicker, chosen amount | `brand.ink` @ 88% | | |
| Focus ring (2 px, 2 clear of the cell) | `wayfinding.focus` | `#121524` | `#F0F2F6` |
| Press wash | `ink.primary` @ 6% | | |
| Action | as `AuraSectionHeaderActions` has it: `label` in `wayfinding.link` | `#334DC7` | `#A8BFFF` |

The kicker is the `kicker` role, 14/20 · 500. The label is the `label` role, 16/24 · 500. The amount is the `metadata` role, 12/16 · 400. Each is the same in every cell, chosen or not, so choosing a cell never changes a width. The chosen cell is filled with the action colour and its words take that colour's ink. No cell has a shadow.

## Sizes / Dimensions

| Measure | Formula | Comfortable | Compact | Spacious |
|---|---|---|---|---|
| Screen gutter, each end of the strip | `padScreen` | 20 | 16 | 24 |
| Strip padding, top and bottom | `s3` | 12 | 12 | 12 |
| Gap between cells | `s2` | 8 | 8 | 8 |
| Cell border | the standard hairline | 1 | 1 | 1 |
| Cell corner | `radius.md` | 14 (soft; sharp 6; pill 999) | | |
| Cell padding, start and end | `s4` | 16 | 16 | 16 |
| Cell padding, top and bottom | `s3` | 12 | 12 | 12 |
| Kicker to label, label to amount | `s1` | 4 | 4 | 4 |
| Cell height, kicker and label | 1 + 12 + 20 + 4 + 24 + 12 + 1 | 74 | 74 | 74 |
| Cell height, with an amount too | 1 + 12 + 20 + 4 + 24 + 4 + 16 + 12 + 1 | 94 | 94 | 94 |
| Cell height, label only | 1 + 12 + 24 + 12 + 1 | 50 | 50 | 50 |
| Cell width | its widest line + 2 x `s4` + 2, and never under `standardTapTarget` 48 | 98 to 152 in the screens | | |
| Actions row | `touchTarget`, directly under the cells | 44 | 44 | 44 |
| Focus ring width, and its gap from the cell | `s1 / 2` | 2 | | |

- Every cell is as tall as the tallest, and its lines start at the top: a cell with no amount keeps the room under its label. A rail whose items have neither kicker nor amount is one line tall.
- Open height: 12 + cells + 12 with no actions, 98 for cells of 74 and 118 for cells of 94. With actions the row takes the place of the bottom padding: 12 + cells + 44, 130 and 150.
- The action's words end a gutter and the action's own padding from the end edge, as in a section header.

### Folded
A pinned rail folds with the page. `p` is the host's progress, 0 open and 1 folded ([pinned-host](../00-primitives/pinned-host.md), where folded is called compact); every measure below moves with `p`, in step.

| Measure | Open | Folded |
|---|---|---|
| Kicker line | 20 tall, as wide as its words | 0 tall, 0 wide, clear |
| Amount line | 16 tall, as wide as its words | 0 tall, 0 wide, clear |
| Kicker to label, label to amount | 4 | 0 |
| The chosen cell's amount, beside its label | 0 wide, clear | its words, `s2` 8 after the label, on the label's baseline |
| Cell padding, top and bottom | 12 | `s2`, 8 |
| Cell height | 74 or 94 | 42: 1 + 8 + 24 + 8 + 1 |
| Strip padding, top | 12 | `s2`, 8 |
| Strip padding, bottom | 12 | `s2`, 8 |
| Actions row | 44 | 0 tall, clear, out of focus and speech |
| Rail height | 98 or 118; 130 or 150 with actions | 58 |
| Label, cell border, corner, start and end padding, gap | | unchanged |
| Bottom edge | none | while the host's underlap flag is set (the page is under the band): a 1 px `hairlines.line` and `shadow.1` |

- The kicker and the amount line each fold with `AuraFold(factor: 1 - p, foldsWidth: true)` and fade with it, so a folded line stops holding its cell wide: a cell ends as wide as its label.
- Folded, only the chosen cell still shows its amount: it comes in beside the label with `AuraFold(axis: horizontal, factor: p)`, fading in with `p`, in the amount's own style and ink.
- The actions row folds with `AuraFold(factor: 1 - p)`. It is wrapped in `AuraStandaloneActionsScope`, so its actions centre in their 44 target.
- A folded cell is under 44 tall. Its tap target is the strip's whole height, 58.
- The rail reports its open and folded heights to the host, which pads the page by the open height.

## States
Per cell:

| State | Visual |
|---|---|
| Resting | `surfaces.surface` fill, `hairlines.line` border, `ink.secondary` kicker, `ink.primary` label |
| Chosen | `brand.primary` fill and border, `brand.ink` label, kicker and amount in `brand.ink` @ 88%. Same size and weight as resting |
| Hovered (mouse only) | The shared pressable's faint wash over the cell. None on the chosen cell |
| Pressed | 6% `ink.primary` wash over the cell, inside its corners. Instant in, 120 ms out. No scale. None on the chosen cell, which does nothing when pressed |
| Focused (keyboard only) | The canonical ring: 2 px `wayfinding.focus`, 2 clear of the cell, at `radius.md` + 2. It takes no room, so nothing moves, and it shows round a filled cell |

No disabled, loading or icon states. A record that cannot be opened is left out of `items`.

## Layout & behaviour
- **Full-bleed.** The rail owns its gutters: the parent adds no horizontal padding. In `AuraScreen` an inline rail is placed with `.fullBleed()`.
- **The row.** Cells sit in a row from the start edge, each at its natural width, `s2` apart. Each line is one line: a cell is as wide as its widest line, and nothing is cut.
- **In view.** When the cells do not fit, the strip scrolls so the chosen cell's middle is at the window's middle, held at the ends: `offset = start + width / 2 - viewportWidth / 2`, clamped to the scroll extent. It does this on mount with no animation, and again when the choice, the items, the window, the text size or the direction changes. When the cells all fit, nothing scrolls and the first cell starts at the gutter.
- **Controlled.** `selectedId` must match an item's id. A tap, Enter or Space on another cell calls `onSelected(id)` once. On the chosen cell it does nothing. The caller may decline; the old choice then stays. An item may be a prompt, such as "Choose date": the caller opens its picker and moves the choice once a date is in.
- **Inline.** The strip scrolls freely with a drag or a wheel. A drag that ends over a cell is not a tap.
- **Pinned.** The rail binds to its host through `AuraPinnedScope` and registers a stepper. The strip takes sideways drags and a sideways wheel only: a drag or a wheel up and down is the screen's, and scrolls the page. A sideways drag or wheel on the strip steps the choice to the next or the previous item, with the host's thresholds: 30 px of travel or a flick over 400 px/s, and a 150 ms quiet gap between wheel steps. A step plays the selection haptic. Toward the start edge is the next item. With `pageSwipe` on the screen, the same swipe on the page steps the rail.
- **Folding.** The host gives `p` from the page's offset and settles the page when a scroll stops part-way ([screen](../00-primitives/screen.md)). Folding keeps the chosen cell's middle at the window's middle as the cells shrink. A new choice on a folded rail leaves it folded.
- **Where.** At most one rail for each run of records a screen moves through. In a section, only when the section owns the whole run.
- **In a section.** A section's heading is an `AuraSectionHeader` directly above an inline rail, with the action in the header. The rail declares a content inset of `s3`, so the header adds no gap of its own: header row 44, then the strip's 12, then the cells.
- **Keys.** The rail is one Tab stop, on the chosen cell. Left and Right move the ring to the next cell the way they point (RTL flips), and stop at the first and the last cell: they do not wrap. Home and End go to the first and the last. The choice changes only on Enter or Space, which choose the ringed cell. While a key moves the ring, the cell holding it is brought to the middle the same way as the chosen one.
- **RTL.** The order, the gutters, the scroll and the actions' edge mirror. Earlier records are then on the right.
- **Large text.** Cells grow with the text, the strip scrolls, and the chosen cell stays in view. A cell is never wider than the window less both gutters; past that its lines wrap.
- Invalid input throws `ArgumentError`: no items, duplicate ids, a blank label, a blank `semanticLabel`, an unknown `selectedId`.

## Motion
| What | Duration | Curve |
|---|---|---|
| Bringing the chosen cell to the middle | `motion.durMedium` 220 ms | `affordance.easeOut` cubic-bezier(0.2, 0.7, 0.2, 1.0) |
| Folding and opening | none of its own: it follows `p` | |
| The host's settle | 180 ms | `motion.decelerate` |
| Press wash release | 120 ms | easeOut |

The chosen cell's fill, border and inks change at once. Only a new choice or a moved ring glides: a change of window width, text size, direction or wording places the strip again at once. Taps still reach the cells during a glide. Reduced motion: the strip jumps to the chosen cell, and the host's settle is instant.

## Accessibility
- The rail is a list named by `semanticLabel`. Each cell is one button: its kicker, its label, its amount, then its place from `positionLabelBuilder` ("Current period, Nov 27 – Dec 10, 64:00 hours, 3 of 4"), and `selected` on the chosen one. Child text is excluded.
- `semanticsMode: adjustable` makes the rail one adjustable node instead: its value is the chosen cell's words, and increase and decrease step the choice.
- Choosing announces the new cell, and so does a step by drag, wheel or the adjustable action. The folded actions row is out of focus and speech. A cell is spoken the same open or folded.
- Targets: an open cell is 50 to 94 tall and at least 48 wide. A folded cell takes taps over the strip's 58.
- The choice is a filled cell with light words among plain ones, a change of light and dark that needs no hue, and `selected` when spoken.
- Contrast: every line on its fill passes 4.5:1, the chosen cell's quieter lines included; the chosen fill on the page passes 3:1.

## API
`AuraSequenceRail<T>({key, required items, required selectedId, required onSelected, required semanticLabel, variant, actions, semanticsMode, positionLabelBuilder})`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `items` | `List<AuraSequenceItem<T>>` | required | The records, in order. At least one; unique ids |
| `selectedId` | `T` | required | The chosen item's id; must exist |
| `onSelected` | `ValueChanged<T>` | required | A cell was activated, or the rail was stepped |
| `semanticLabel` | `String` | required | The list's name aloud, such as "Pay periods" |
| `variant` | `AuraSequenceRailVariant` | `inline` | `inline` or `pinned` |
| `actions` | `AuraSectionHeaderActions?` | null | A row under the strip, such as "All periods" |
| `semanticsMode` | `AuraSequenceSemantics` | `perItem` | `perItem`, or `adjustable` for one node |
| `positionLabelBuilder` | `String Function(int index, int count)?` | null | A cell's place aloud, such as "3 of 4"; null says none |

`AuraSequenceItem<T>({required T id, required String label, String? kicker, String? amount, String? semanticLabel})`: `id` is the caller's own value and is compared with `==`; `label` is the main line; `kicker` is the line over it; `amount` is the small line under it; `semanticLabel` replaces the three aloud.

A pinned rail is given to `AuraScreen(pinned:)`, which requires `scrollable`.

## Content guidelines
- The label is the record itself: a date range or a date ("Nov 27 – Dec 10", "Dec 31"). Format ranges with `AuraDateRangeFormat`.
- The kicker says where the record stands from today: "Last period", "Current period", "Next period", "This week". Write it as a sentence starts, never in capitals.
- The amount is one figure with its unit: "64:00 hours", "$2,190.75". Give one where the record has a total worth comparing along the row. A record with no figure yet has none.
- Keep every line short. A cell is as wide as its longest line.
- Give the whole run a way out when it is long: an "All periods" action that opens the full list.
- Do not use the rail to show progress or steps.

## Example
```dart
AuraScreen(
  pinned: AuraSequenceRail<PayPeriod>(
    variant: AuraSequenceRailVariant.pinned,
    items: [
      for (final period in periods)
        AuraSequenceItem(id: period, kicker: period.standing, label: period.dates, amount: period.hours),
    ],
    selectedId: current,
    onSelected: (period) => setState(() => current = period),
    semanticLabel: 'Pay periods',
    positionLabelBuilder: (index, count) => '${index + 1} of $count',
    actions: AuraSectionHeaderActions(items: [
      AuraSectionHeaderAction(label: 'All periods', onPressed: openAllPeriods),
    ]),
  ),
  pageSwipe: true,
  children: [...],
)
```
```
[ Last period ]8[ Current period    ]8[ Next period ]
[ Nov 13 – 26 ] [ Nov 27 – Dec 10   ] [ Dec 11 – 24 ]      strip: 12 above, cells 94
[ 80:00 hours ] [ 64:00 hours       ] [             ]      the middle cell chosen: filled
                                        All periods        actions row 44, end edge
```

## Reconciliation notes
Measured from the feature screens, at 2 px to the point: the cell's size, paddings, corner and border, the kicker's size, the gaps, the chosen cell in the middle of the window, the actions row. Decided by the owner on 2026-12-13, with the reference over the screens in the first three: the chosen cell filled with the action colour (`sequence-rail-chosen`), the label at medium (`sequence-rail-label-weight`), a third line for an amount (`sequence-rail-amount`), a folded cell of 42 (`sequence-rail-compact-height`), a line and a slight shadow under a folded rail (`sequence-rail-under-edge`). What is still an estimate or unsettled:

- **Folded.** No screen shows the rail folded. What folds, the amount coming in beside the chosen label, and the strip's top padding going from 12 to 8 come from the [pinned-host](../00-primitives/pinned-host.md) contract. The strip's folded bottom padding of 8 and the inline amount sitting on the label's baseline are estimates.
- **Folded widths.** Folded, the chosen cell is wider than it would be unchosen, by its amount beside the label, so a new choice widens one cell and narrows another. It follows from the pinned-host contract and is the one place a choice changes a width. The other ways are room kept in every folded cell, or no amount when folded. Not shown to the owner yet.
- **A cell with no kicker.** Its label starts at the top, a line higher than its neighbours' labels. The other way is to keep the kicker's room empty so labels line up. Not shown to the owner yet.
- **Amount.** Its size and place (12/16, 4 under the label) are the reference's. The reference draws it in a lighter ink; ours follows decision `text-inks`: one quiet ink.
- **Quiet lines on the chosen cell.** 88% is the reference's figure. It is the only place that figure is used; it has no token of its own.
- **Focus ring.** The reference draws the ring over the cell's border in the focus colour, which cannot be seen on a cell filled with the same colour, and the Tab stop is the chosen cell. The rail takes the canonical ring instead, clear of the cell. Not shown to the owner as a choice.
- **Plain kicker ink.** The screens draw it lighter (`#4A4F5F`) than `ink.secondary`. Ours follows decision `text-inks`.
- **Sizes.** The reference draws a smaller cell (at least 56 tall, 8 and 12 padding, a 12/16 kicker). The screens' sizes are kept; the owner's picks were made on cells of that size.
- **Under the rail.** With an actions row, the page's first child stood 12 under the rail in the screens, where the screen's top padding is 16. Not explained; the rail's own height is as measured.
- **Stepping.** A drag on a pinned strip stepping the choice comes from the pinned-host contract. No screen can show it.
- **A heading of its own.** The pinned-host contract speaks of a label and actions block. The screens show a heading only as a section header above an inline rail, so the rail has no `label`.
- **A cell that asks.** A cell such as "Choose date" opens a picker when chosen. Pressing it again once it is chosen, to change the date, is not covered: a chosen cell does nothing. To settle with the first page that needs it.
- **Speech.** `semanticsMode` and the spoken place are from the reference, which marks the place as proposed.
- **Dark.** No screen is dark. The dark values are the tokens' own.
- **Glass.** No glass form yet. A pinned rail under a glass top bar needs one.

## Related
- [AuraTopNav](top-nav.md), [AuraTabs](tabs.md), [AuraPageIndicator](page-indicator.md)
- [AuraScreen](../00-primitives/screen.md), [Pinned host](../00-primitives/pinned-host.md), [AuraSectionHeader](../07-layout-and-containers/section-header.md)
- [Color](../../foundations/color.md), [Typography](../../foundations/typography.md), [Spacing](../../foundations/spacing-and-layout.md), [Motion](../../foundations/motion.md), [Interaction & accessibility](../../foundations/interaction-and-accessibility.md)
