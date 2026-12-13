---
id: date-picker-panel
kind: component
family: calendars-and-time
name: "AuraDatePickerPanel"
summary: "A calendar that sits inside a sheet or step you already have."
status: built
size: L
logic: false
deps: [date-picker, pressable, focus-and-keyboard]
---
# AuraDatePickerPanel

> A calendar that sits inside a sheet or step you already have.

| | |
|---|---|
| Category | Calendars and time (Forms) |
| Tier | Form · Full-bleed |

## Purpose
The full calendar from [Date picker](date-picker.md), placed straight into a surface you already have. It has no sheet, footer button or Clear of its own, and it reports each change at once.

Everything about the grid (day cell sizes, band, today ring, focus ring, month heading, divider, weekday band, selection reducer, keyboard, semantics) is specified in `date-picker.md`; this file only lists what differs. Read that file for the visual spec. The panel uses the identical tokens and dimensions.

**Use when**
- A step or sheet you already have supplies the title and the confirm button.

**Don't use when**
- You need a closed field that opens a calendar. Use [Date picker](date-picker.md).
- The surrounding surface does not scroll or has no set height.

## Anatomy
1. Weekday band: padded start 20 (`padScreen`), top 8 (`s2`), end 20, bottom 0; labels in `weekday` 12/16 · 400, `ink.secondary`. 12 (`s3`) gap below it. Not sticky: it scrolls with the content (in the sheet it is pinned; here it is not).
2. Month blocks, one per `months` entry (heading, week rows, hairline between months), identical to the sheet.
3. Optional tail (only when a voice line or a fact exists): padding start 20, top 8, end 20, bottom 0. Contains the voice line then the fact row (8 gap between them when both).
No head, no kicker/title/status, no Clear, no footer button, no toast.

Part ids, back to front: `weekday-band`, `month-block`, `month-heading`, `divider`, `range-band`, `day-cell`, `shape`, `number`, `tail`, `voice-line`, `fact-row`.

## Variants
| Variant | Behaviour |
|---|---|
| Default (`asSliver: false`) | A column that sizes to its content: weekday band, 12 gap, **all** months laid out eagerly (no lazy building regardless of count), optional tail. The parent must provide scrolling |
| Sliver (`asSliver: true`) | A sliver group for an `AuraSheet`'s `bodySliver`, or any host's one scroll view: a box adapter with the weekday band and 12 gap, a lazy month list (months built near the viewport), then the optional tail as a box adapter. The parent's single scroll view scrolls everything |

Day visuals, band and ring paint are exactly those in `date-picker.md` (plain, dead, blackout, picked, rangeStart, rangeEnd, rangeSpan; today ring; focus ring).

## Sizes / Dimensions
Same as the sheet's month block and day cell: day cell 52 high; shape 38 (`standardTapTarget - s2 - s1/2` = 48 - 8 - 2); number `label` 16/24 · 500 tabular; month heading `title` 20/24 · 500; block padding 20/0/20/16; divider 1 px `hairlines.line` followed by 20; heading to grid 8; band height 38. Content width = parent width minus 2 x `padScreen` (comfortable 20; compact 16; spacious 24).

## States
Same per-day states as `AuraDatePicker`. Additional:
| State | Behaviour |
|---|---|
| `enabled: false` | Days take no press, no keyboard focus and no screen-reader actions. They draw as at rest, with no dimming; the parent should convey disabled state |
| Controlled value | A new `value` from the parent replaces the selection and clears any refusal shown. The value the panel just reported, coming back, changes nothing |

## Layout & behaviour
- Selection rules and range reducer: identical to the sheet (see `date-picker.md`, "Selection rules"). Each accepted tap calls `onChanged(newValue)` immediately; refused taps (blackout, range crossing a blackout) do not call it and change only the voice line.
- Refusals set the voice line (`dayLabel · blackout.label`, or `rangeCrossesBlackoutPrefix dayLabel · blackout.label`). In the panel this line is the tail's voice line (a polite live region, `bodySmall` 14/20, `ink.secondary`), shown in place of `voiceIdleText`. Without `voiceIdleText` it appears only during a refusal.
- `copyBuilder` is required but the panel renders none of its visible output (no status, no footer label). It is still evaluated on each change; do not rely on it for visible copy, and render guidance/progress in the parent chrome.
- `derivedFact` renders the fact row in the tail (term `labelSmall` 14/20 · 500 `ink.secondary`, value `label` 16/24 · 500 tabular `ink.primary` or `negative.color`; space-between, 8 gap).
- On first layout it scrolls today's cell to center (when `today` is given and lies in the window), using the nearest scrollable ancestor.
- Keyboard: arrows, Enter/Space, RTL mirroring and scroll-to-reveal as in the sheet (`durBase` 180 ms / `standard` curve). A day reached by the keyboard stops `s7` (32) clear of the scroller's edges.
- Policy window (`minDate`, `maxDate`), `blackouts`, `firstDayOfWeek` behave as in the sheet; dead days are visible, dimmed and inert.

## Motion
Same as the sheet's grid: press `compress` (scale 0.97, 120 ms release); keyboard focus scroll 180 ms `cubic-bezier(0.4, 0, 0.2, 1)`; initial jump to today has no animation. No other motion.

## Accessibility
Identical day semantics (label = `dayAccessibilityLabel` + `, `-joined unavailable / blackout / selected / start / end / in-range / today words; selected flag for picked, rangeStart, rangeEnd, rangeSpan; dead cells disabled). Month headings are headers; weekday band hidden. The voice line is a polite live region. Because there is no footer live region, the parent should announce selection summaries itself (the panel does not speak `copy.announcement`).

## API
Types (`AuraDatePickerMode`, `AuraDatePickerValue`, `AuraDatePickerMonth`, `AuraDatePickerBlackout`, `AuraDatePickerFact`, `AuraDatePickerCopy`) are defined in `date-picker.md`.

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `mode` | `AuraDatePickerMode` | required | single / range / multi |
| `value` | `AuraDatePickerValue` | required | Controlled selection |
| `onChanged` | `ValueChanged<AuraDatePickerValue>` | required | Reports each accepted change immediately |
| `months` | `List<AuraDatePickerMonth>` | required | Window months |
| `weekdayLabels` | `List<String>` | required | Exactly 7, ordered from `firstDayOfWeek` |
| `dayLabel` | `String Function(DateTime)` | required | Short day text for voice/refusal strings |
| `dayAccessibilityLabel` | `String Function(DateTime)` | required | Spoken day |
| `copyBuilder` | `AuraDatePickerCopyBuilder` | required | Evaluated per change; output not rendered by the panel |
| `rangeCrossesBlackoutPrefix`, `unavailableSemanticLabel`, `blackoutSemanticLabel`, `selectedSemanticLabel`, `rangeStartSemanticLabel`, `rangeEndSemanticLabel`, `rangeSpanSemanticLabel`, `todaySemanticLabel` | `String` | required | Localized status words |
| `firstDayOfWeek` | `int` | `7` (Sunday) | 1 (Mon) to 7 (Sun) |
| `minDate`, `maxDate` | `DateTime?` | null | Policy window |
| `blackouts` | `List<AuraDatePickerBlackout>` | `[]` | Barred days |
| `voiceIdleText` | `String?` | null | Idle policy line in the tail |
| `derivedFact` | `AuraDatePickerFactBuilder?` | null | Fact row in the tail |
| `today` | `DateTime?` | null | Today marker and initial scroll target |
| `enabled` | `bool` | `true` | Whether days accept selection |
| `asSliver` | `bool` | `false` | Lazy sliver mode |

Not on the panel (vs the picker): `clearLabel`, `displayText`, `placeholderText`, `sheetTitle`, `sheetKicker`, `barrierLabel`, `semanticLabel`.

## Content guidelines
- Put the question, progress ("Choose a start date") and validation in the parent surface; the panel has no status line of its own.
- Keep `voiceIdleText` to one policy sentence; refusals temporarily replace it.
- All text is host-formatted, as for `AuraDatePicker`.

## Example
```dart
AuraDatePickerPanel(
  mode: AuraDatePickerMode.range,
  value: dates,
  onChanged: (value) => setState(() => dates = value),
  months: monthWindow,
  weekdayLabels: weekdayLabels,
  dayLabel: hostShortDay,
  dayAccessibilityLabel: hostFullDay,
  copyBuilder: hostCopyFor,
  rangeCrossesBlackoutPrefix: copy.rangeCrosses,
  unavailableSemanticLabel: copy.unavailable,
  blackoutSemanticLabel: copy.blackout,
  selectedSemanticLabel: copy.selected,
  rangeStartSemanticLabel: copy.rangeStart,
  rangeEndSemanticLabel: copy.rangeEnd,
  rangeSpanSemanticLabel: copy.rangeSpan,
  todaySemanticLabel: copy.today,
)
```
Certified previews: inline range; range states (chosen range with start/span/end, today, days before the window, blackout days).

## Related
- `date-picker.md` (full grid spec and `AuraDateSelectionPolicy`), `week-picker.md`
- `../../foundations/color.md`, `../../foundations/spacing-and-layout.md`
