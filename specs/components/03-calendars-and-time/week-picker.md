---
id: week-picker
kind: component
family: calendars-and-time
name: "AuraWeekPicker"
summary: "A strip showing one week at a time for picking a date or a range."
status: built
size: L
logic: true
deps: [date-picker, text-button, icon, pressable, focus-and-keyboard]
---
# AuraWeekPicker

> A strip showing one week at a time for picking a date or a range.

| | |
|---|---|
| Category | Calendars and time (Forms) |
| Tier | Form · Inset (paints no outer surface) |

## Purpose
One week of dates that people swipe or step through, with a summary line below that shows guidance or the chosen range. The label can open the full calendar.

**Use when**
- People plan week by week and pick one date or a range.
- The page can also open the full [Date picker](date-picker.md) sheet.

**Don't use when**
- People pick scattered days. Use [Date picker](date-picker.md).
- You need a month view or strict date rules. Use [Date picker](date-picker.md).
- People only move between weeks with no date input. Use Sequence rail.

## Anatomy
1. Hidden polite live region (announces refusals, else `selectionAnnouncement`, else `selectionSummary`).
2. Navigation row: previous icon button, visible-week label (optionally a button), next icon button.
3. Week pager: full-width horizontal pages, each one week of 7 columns.
4. Column: weekday label over a 48-high day action.
5. Day action: optional range band, optional range continuation tabs, a 48 circle containing the day number, and the today bar.
6. Summary row: selection summary text and optional Clear text button.

Part ids, back to front: `navigation-row`, `previous-button`, `week-label`, `next-button`, `week-pager`, `range-band`, `range-continuation-tab`, `column`, `weekday-label`, `day-action`, `circle`, `day-number`, `today-bar`, `focus-ring`, `summary-row`, `summary-text`, `clear`.

## Variants (day visuals)
Visuals come from `AuraDateSelectionVisual`; classification order: unavailable, blackout, then mode membership (same as `date-picker.md`).

| Visual | Number color | Circle fill | Band | Today bar |
|---|---|---|---|---|
| plain | `ink.primary` (light `#121524` / dark `#F0F2F6`) | none | none | shown if today |
| unavailable (outside `minDate`..`maxDate`) | `ink.quaternary` (`#54565A` / `#9AA1AD`) | none | none | shown if today |
| blackout | `ink.tertiary` (`#494F60` / `#C1C5D0`), struck through | none | none | shown if today |
| selected (single, or lone/one-day range endpoint) | `selection.onIndicator` (`#F0F2F6` / `#121524`) | `selection.indicator` (`#121524` / `#F0F2F6`) | none | hidden |
| rangeStart | `selection.onIndicator` | `selection.indicator` | half-width band on the logical end half | hidden |
| rangeEnd | `selection.onIndicator` | `selection.indicator` | half-width band on the logical start half | hidden |
| rangeSpan | `selection.onRange` (`#121524` / `#F0F2F6`) | none | full-width band | shown if today |

Band color `selection.range`: light `rgba(18,21,36,0.1804)` / dark `rgba(242,243,243,0.149)`; square corners.

Range continuation: when a complete range (start and end differ) runs beyond the visible week, a band tab extends from the first (or last) column through the page inset so the band appears continuous while swiping: width `s2` (8) placed outside the column edge (start -8 or end -8, i.e. into the 8 page inset), top `s1/2` (2), height 44 (`48 - s1`), color `selection.range`. Start-side tab appears when the range starts before the week and ends on/after the week start; end-side tab when it ends after the week end and starts on/before it.

## Sizes / Dimensions
Default density; `standardTapTarget` = 48.

| Part | Value |
|---|---|
| Component | width fills the parent; height = nav row + 12 + pager + 12 + summary row |
| Nav row | previous button, label (flex), next button |
| Prev/next | `AuraTextButton.iconOnly`: icon 20, glyph box 36 (`s7 + s1`), hit area 48; emphasis `ink` (icon `ink.primary`); disabled as `AuraTextButton` (outlined, `ink.quaternary`); icons `chevronLeft` / `chevron` (swapped in RTL) |
| Week label | `labelSmall` 14/20 · 500, `ink.secondary` (`#26293D` / `#DCDFE9`), centered, 1 line, end-ellipsis, padding `s2` (8) across and `s1` (4) above and below, as a text button has, so the press wash is 28 high |
| Gap nav row to pager | `s3` (12) |
| Pager height | `max(weekday line height, s5) + s1 + 48 + s1/2` with weekday line height 16 (scaled by text size) so `max(16, 20) + 4 + 48 + 2` = **74** at default text scale; clips hard at its edges |
| Page padding | horizontal `s2` (8); 7 equal columns (column width = (W - 16) / 7) |
| Weekday label | `weekday` 12/16 · 400 proportional, `ink.secondary`, centered, 1 line, clipped |
| Gap weekday to day | `s1` (4) |
| Day action height | 48 (`standardTapTarget`) |
| Day circle | 48 x 48, `radius.pill`; sized with overflow allowed, so it is 48 wide even if the column is narrower |
| Day number | `label` 16/24 · 500, tabular, centered |
| Range band | height 44 (`48 - s1`), vertically centered (2 inset top and bottom), full column width (span) or half (endpoints) |
| Today bar | 20 x 2 (`s5` x `s1/2`), `ink.primary`, `radius.pill`, centered horizontally, 4 (`s1`) above the bottom of the circle |
| Gap pager to summary | `s3` (12) |
| Summary text | `bodySmall` 14/20 · 400, `ink.secondary`, start-aligned, 1 line, end-ellipsis, box height = scaled line height |
| Summary to Clear gap | `s3` (12) when side by side |
| Clear | `AuraTextButton` emphasis `muted` (label `ink.secondary`, set small as `labelSmall`); disabled as `AuraTextButton` (outlined, `ink.quaternary`) |
| `headerPadding` | `EdgeInsetsGeometry`, default zero; applies **only** to the summary/clear row. Nav row and days stay full width |

Large text: when the text scale factor exceeds 1.3 the summary box is two scaled lines high (`maxLines` 2), held at that height even when the words take one line so the row does not jump, and Clear stacks below it, end-aligned; the pager height also scales with the weekday line height.

## States
| State | Change |
|---|---|
| Rest | see Variants |
| Pressed (day) | `compress`: circle scales to 0.97 on touch-down, 120 ms release (`cubic-bezier(0.2, 0.7, 0.2, 1.0)`); blackout days give no press haptic |
| Selection change | the circle fill, the number's ink and the today bar fade together with `durBase` 180 ms, `standard` curve (instant when reduce-motion is on) |
| Keyboard focus (traditional keyboard highlight only) | 1 px ring on the circle: `brand.primary` when unfilled, `selection.onIndicator` when filled |
| Unavailable day | visible, inert (no tap, no focus stop), announced as disabled |
| Blackout day | focusable and tappable; tap never selects, only announces `dayLabel · blackout.label` |
| Today | bar under the number (unfilled days only); no visible caption; spoken after the date |
| Disabled (`enabled: false`) | days and nav buttons are inert (nav buttons use the `AuraTextButton` disabled treatment), swiping is off, Clear is disabled, week label is not a button. No other recolor |
| Prev/next at policy edge | button disabled when no earlier/later week exists within `minDate`/`maxDate` weeks |
| Clear | present only if `clearSelectionLabel` is supplied; invisible (space reserved) until `value.start != null` |
| Week label pressable | only when `enabled` and `onOpenCalendar` set: `tint` press (6% ink wash), wash 28 high at `radius.sm` (soft 10; sharp 4; pill 999), 73 ms tap beat |

## Layout & behaviour
- **Paging**: a horizontal page view with one week per page. Virtually unbounded (200001 pages anchored at the visible week), limited by the weeks containing `minDate` and `maxDate` when given. Adjacent weeks appear only while dragging. Page snap physics; no scroll when disabled.
- **Controlled visible week**: `visibleWeek` is normalized to its week start (by `firstDayOfWeek`) and clamped into the policy weeks. `onVisibleWeekChanged` receives the new week-start date on the pager's own page change: once a drag passes halfway, and again if it comes back; a move made by the host does not fire it. If the host changes `visibleWeek` to another week, or the window of weeks changes (`firstDayOfWeek`, or `minDate` or `maxDate` moving into another week), the pager recenters on the chosen week without calling the callback. A `minDate` or `maxDate` that moves inside the same week does not recenter.
- **Reversed window**: when `maxDate` is before `minDate`, one week is shown, the minimum's, with every day unavailable.
- **Prev/next buttons** page by one week: animated 220 ms (`durMedium`) with `decelerate` `cubic-bezier(0, 0, 0.2, 1)`, or an instant jump when reduce-motion is on.
- **Selection**: `AuraDateSelectionPolicy.select` with the same single/range rules as `date-picker.md` (re-tap withdraws; range reducer; blackout refusal). `onChanged` fires on every accepted tap (immediate commit). Refusals set the live-region announcement: blackout: `dayLabel(date) · blackout.label`; range crossing: `rangeCrossesBlackoutPrefix + " " + dayLabel(blackout.date) + " · " + blackout.label`; an accepted action clears the refusal. Unavailable and disabled taps are silent.
- **Clear**: sets the value to empty (`AuraDatePickerValue.empty`), only while enabled and `value.start != null`.
- **Keyboard**: Left/Right = -1/+1 day (swapped in RTL), Up/Down = -7/+7, Enter/NumpadEnter/Space selects. If the neighbor is in another week the pager moves there first (animated) and focus follows after the page change; neighbors outside the policy window do nothing.
- **Semantics container per page**: each week page is a container labeled `weekLabelBuilder(weekStart)`; pages other than the visible one are excluded from accessibility.
- **RTL**: previous/next chevrons swap and the 7 columns follow the reading direction; range band halves mirror (start half is the logical start).
- `firstDayOfWeek` (1 Monday .. 7 Sunday, default 7) orders the columns and defines week starts; `weekdayLabels` must be ordered from it.

## Motion
| What | Duration | Curve |
|---|---|---|
| Week change by button | 220 ms (`durMedium`) | `decelerate` `cubic-bezier(0, 0, 0.2, 1)` |
| Day fill, number ink and today bar | 180 ms (`durBase`) | `standard` `cubic-bezier(0.4, 0, 0.2, 1)` |
| Press release | 120 ms | `cubic-bezier(0.2, 0.7, 0.2, 1.0)` |
| Swipe | native page drag, snaps |  |
Reduce-motion: button paging jumps instantly; day state fade is instant.

## Accessibility
- Live region (polite): refusal announcement, else `selectionAnnouncement`, else `selectionSummary`.
- Day: a button labeled `dayAccessibilityLabel(date)` + `, `-joined status words (unavailable; `blackoutSemanticLabel: blackout.label`; selected / start / end / in range; today). Selected flag true for selected, rangeStart, rangeEnd, rangeSpan. Enabled only when actionable.
- Prev/next: icon buttons with `previousWeekSemanticLabel` / `nextWeekSemanticLabel`.
- Visible-week control (when `onOpenCalendar` given): labeled `"<openCalendarSemanticLabel>, <week label>"`, child semantics excluded.
- Clear: button with `clearSelectionSemanticLabel`; enabled only when there is a selection. The two clear strings must be supplied together, as must `openCalendarSemanticLabel` and `onOpenCalendar` (asserts).
- Keyboard: the prev and next arrows and Clear are Tab stops, as every text button is; the week also changes by the arrow keys from a day.
- Weekday labels are hidden from accessibility (day labels already name the day).
- Hit targets 48 x 48 per day; prev/next 48.
- Contrast: AA ink on circle fill; selection/range tokens are brightness-aware. Today is conveyed by the bar and spoken text, never color alone.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `mode` | `AuraDatePickerMode` | required | `single` or `range`; the several-days mode asserts |
| `value` | `AuraDatePickerValue` | required | Controlled selection |
| `onChanged` | `ValueChanged<AuraDatePickerValue>` | required | Fires on every accepted tap or Clear |
| `visibleWeek` | `DateTime` | required | Any date in the week to show |
| `onVisibleWeekChanged` | `ValueChanged<DateTime>` | required | Receives the normalized week start |
| `weekdayLabels` | `List<String>` | required | Exactly 7 (asserts), ordered from `firstDayOfWeek` |
| `weekLabelBuilder` | `String Function(DateTime weekStart)` | required | Visible-week label and page semantic label |
| `dayLabel` | `String Function(DateTime)` | required | Short day text for refusal announcements |
| `dayAccessibilityLabel` | `String Function(DateTime)` | required | Spoken day |
| `selectionSummary` | `String` | required | Summary line text |
| `selectionAnnouncement` | `String?` | null | Spoken instead of the summary on change |
| `previousWeekSemanticLabel`, `nextWeekSemanticLabel` | `String` | required | Nav button names |
| `rangeCrossesBlackoutPrefix`, `unavailableSemanticLabel`, `blackoutSemanticLabel`, `selectedSemanticLabel`, `rangeStartSemanticLabel`, `rangeEndSemanticLabel`, `rangeSpanSemanticLabel`, `todaySemanticLabel` | `String` | required | Localized status words |
| `clearSelectionLabel`, `clearSelectionSemanticLabel` | `String?` | null | Visible and spoken Clear text; supply both or neither |
| `openCalendarSemanticLabel`, `onOpenCalendar` | `String?`, `VoidCallback?` | null | Make the week label open the full calendar; supply both or neither |
| `firstDayOfWeek` | `int` (1 to 7) | `7` | Week start |
| `minDate`, `maxDate` | `DateTime?` | null | Policy window; days outside are unavailable |
| `blackouts` | `List<AuraDatePickerBlackout>` | `[]` | Barred days |
| `today` | `DateTime?` | null | Today marker |
| `enabled` | `bool` | `true` | |
| `headerPadding` | `EdgeInsetsGeometry` | zero | Inset for the summary/clear row only |

Shared types (`AuraDatePickerValue`, `AuraDatePickerBlackout`, `AuraDatePickerMode`) are in `date-picker.md`.

## Content guidelines
- Summary line is guidance or the completed range ("Select a date range", "Select an end date", "Sep 9 – Sep 12"); keep it to one line.
- Week label is compact ("Sep 6 – 12"; include months/years only when the week crosses them).
- Weekday labels short ("Sun" or "S"); every string is host-localized.
- Offer Clear only when partial/complete selections are meaningful to reset.

## Example
```dart
AuraWeekPicker(
  mode: AuraDatePickerMode.range,
  value: value,
  onChanged: (v) => setState(() => value = v),
  visibleWeek: visibleWeek,
  onVisibleWeekChanged: (w) => setState(() => visibleWeek = w),
  weekdayLabels: const ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  weekLabelBuilder: hostWeekLabel,
  dayLabel: hostShort,
  dayAccessibilityLabel: hostFull,
  selectionSummary: summary,
  previousWeekSemanticLabel: 'Previous week',
  nextWeekSemanticLabel: 'Next week',
  rangeCrossesBlackoutPrefix: 'The range crosses',
  unavailableSemanticLabel: 'Unavailable',
  blackoutSemanticLabel: 'Blackout',
  selectedSemanticLabel: 'Selected',
  rangeStartSemanticLabel: 'Start of range',
  rangeEndSemanticLabel: 'End of range',
  rangeSpanSemanticLabel: 'In range',
  todaySemanticLabel: 'Today',
  clearSelectionLabel: 'Clear',
  clearSelectionSemanticLabel: 'Clear selected dates',
  openCalendarSemanticLabel: 'Open full calendar',
  onOpenCalendar: openFullCalendar,
)
```
Certified previews: range with semantic selection (with Clear and open-calendar); range states (range running past the visible week, today inside it, a day before the window, a blackout day).

## Reconciliation notes
- Differences from the month grid in `AuraDatePicker`: circle is 48 (not 38), band is 44 high (circle minus 4, not equal to the circle), today is a bar (not a ring), selection fill animates (month grid does not).

## Related
- `date-picker.md` (selection policy, shared types), `date-picker-panel.md`
- `../../foundations/color.md`, `../../foundations/motion.md`, `../../foundations/interaction-and-accessibility.md`
