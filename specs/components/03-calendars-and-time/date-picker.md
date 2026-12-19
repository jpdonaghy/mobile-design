---
id: date-picker
galleryScreen: [360, 720]
kind: component
family: calendars-and-time
name: "AuraDatePicker"
summary: "A date field that opens a calendar sheet. Pick one day, a range, or several days."
status: built
size: L
logic: true
deps: [field, sheet, sheet-actions, button, text-button, toast, pressable, focus-and-keyboard, icon]
---
# AuraDatePicker

> A date field that opens a calendar sheet. Pick one day, a range, or several days.

| | |
|---|---|
| Category | Calendars and time (Forms) |
| Tier | Form · Full-bleed (sits in an `AuraField` control slot; paints no chrome of its own) |

## Purpose
A line inside a Field that shows the chosen date. Tapping it opens a sheet with a scrolling calendar and a button to confirm.

**Use when**
- People set a date as one day, a range, or several separate days.

**Don't use when**
- It asks for a time of day. Use [Time picker](time-picker.md).
- People move between fixed periods, like pay periods or weeks. Use [Sequence rail](../10-navigation/sequence-rail.md).
- You want a compact week strip. Use [Week picker](week-picker.md).
- A calendar sits in a sheet you already have. Use [Date picker panel](date-picker-panel.md).
- People cannot change the date. Use a [Definition row](../08-lists-and-data/definition-row.md).

## Anatomy

Collapsed tenant
1. Row, min height 48, whole row is the press target.
2. Text: `displayText`, else `placeholderText`, else the platform's "select date" help string. One line, end-ellipsis.
3. Chevron-down icon, trailing.

Sheet (top to bottom)
1. Sheet surface: `surfaces.surface`, top corners `radius.lg` (soft 20; sharp 8; pill 28), content-fitted up to full height.
2. Grab handle: the sheet's, 32 x 4, `hairlines.lineStrong`, pill, 8 (`s2`) from the top.
3. Head: optional kicker, optional sheet title, optional selection status, and a Clear text button at the trailing edge.
4. Weekday band (fixed, does not scroll): 7 columns of weekday labels.
5. Body: scrolling month blocks (heading, then week rows of day cells; hairline divider between months).
6. Footer: [AuraSheetActions](../09-overlays/sheet-actions.md): the voice line as its `status`, the fact row as its `detail`, the commit button as its primary. An optional polite live region (invisible) stays the date sheet's own.

Part ids, back to front: row, text, chevron, surface, head, clear, weekday-band, month-heading, divider, range-band, day-cell, shape, number, footer, status-line, detail, fact-row, primary.

Day cell: optional range band behind, a 38 x 38 pill "shape" (fill / ring / focus ring) containing the day number, inside a 52-high cell.

## Variants (day visuals)
The grid has seven visuals. A day is classified in this order: outside policy window, then blackout, then mode-specific membership.

| Visual | Number color | Shape fill | Other paint | Tappable |
|---|---|---|---|---|
| plain | `ink.primary` (light `#121524` / dark `#F0F2F6`) | none | none | yes |
| dead (outside `minDate`..`maxDate`) | `ink.quaternary` (`#54565A` / `#9AA1AD`) | none | none | no (inert, no press, no focus stop) |
| blackout | `ink.tertiary` (`#494F60` / `#C1C5D0`) | none | number struck through (line-through) | yes: tap voices the refusal, never selects; no press haptic |
| picked (single selection, a multi day, or a lone range endpoint / one-day range) | `selection.onIndicator` (`#F0F2F6` / `#121524`) | `selection.indicator` (`#121524` / `#F0F2F6`) | none | yes (tap withdraws) |
| rangeStart | `selection.onIndicator` | `selection.indicator` | band behind the **logical end half** of the cell | yes |
| rangeEnd | `selection.onIndicator` | `selection.indicator` | band behind the **logical start half** of the cell | yes |
| rangeSpan (strictly between start and end) | `selection.onRange` (`#121524` / `#F0F2F6`) | none | band across the full cell width | yes |

- Band: `selection.range` = light `rgba(18,21,36,0.1804)` / dark `rgba(242,243,243,0.149)`, rectangular (square corners), height 38 (same as the shape), vertically centered in the 52 cell. Start/end bands cover half the cell width so the band meets the endpoint circle's center. Because the band is 38 tall in a 52 row, there is 14 of air between week rows; bands stay square and break at week edges.
- A range counts as complete only when `start` and `end` are both set and are different days. If `start == end` or only one is set, that day renders as `picked`.
- Multi mode: each day is its own separate `picked` circle; no bands.
- Today marker (only when `today` equals the day and the shape has no fill): 1px ring in `ink.primary` around the 38 circle. A filled day (picked / rangeStart / rangeEnd) shows no ring; the "today" fact is still spoken.
- Keyboard focus ring (see States).

## Sizes / Dimensions
All at default density (`comfortable`: `padScreen` 20). `affordance.standardTapTarget` = 48 (not density dependent).

### Collapsed tenant
| Part | Value |
|---|---|
| Min height | 48 (`standardTapTarget`) |
| Text | `label` 16/24 · 500, color `ink.primary`; `ink.quaternary` when showing placeholder (no `displayText`) or when the field is dependent-pending |
| Gap text to chevron | `s2` (8) |
| Chevron | `chevronDown`, size `s5` (20), `ink.quaternary` |
| Press | `tint` treatment (6% ink wash, radius `radius.sm`), tap fires after the 73 ms tap beat; hit area is the row (the 48 min height is the tap target) |

### Sheet chrome
| Part | Value |
|---|---|
| Top gap above handle | `s2` (8) |
| Handle | 32 x 4, `hairlines.lineStrong`, pill |
| Head padding | start `padScreen` (20), top `s3` (12), end 20, bottom 12 |
| Head min height | 48 |
| Weekday band container | padding start 20, top 12, end 20, bottom 0; plus 12 (`s3`) below the labels (reserved so month content never collides with them) |
| Body padding | top 12, bottom 12 (+ safe-area bottom only when there is no footer) |
| Footer padding | The [sheet](../09-overlays/sheet.md)'s: min start 20, top `s3` (12), end 20, bottom `s6` (24), or the safe area if larger |
| Footer stack gaps | the shared footer's: `s2` (8) under the voice line and under the fact row |

### Head
| Part | Style |
|---|---|
| Kicker (optional `sheetKicker`) | `kicker` 14/20 · 500, `ink.secondary`, digits tabular |
| Title (optional `sheetTitle`) | `sheetTitle` slot 24/28 · 700 (display face, -1% tracking), `ink.primary`, announced as a header; `s1` (4) gap below the kicker, as in the sheet header |
| Selection status (`copy.selectionStatus`) | `bodySmall` 14/20 · 400, `ink.secondary`, max 2 lines, end-ellipsis; 4 (`s1`) gap above it when a kicker or title is present |
| Clear | `AuraTextButton`, emphasis `ink` (label in `ink.primary`), label = `clearLabel`. Occupies layout always; invisible (but space kept) while the value is empty. Its label box meets the top edge of the head, as the sheet header's Close does (the 48 tap area extends above it) |

### Weekday band
7 equal columns across the content width (width minus 2 x 20). Each label centered, `weekday` slot 12/16 · 400 proportional, `ink.secondary` (`#26293D` / `#DCDFE9`). Excluded from accessibility.

### Month block
| Part | Value |
|---|---|
| Block padding | start 20, top 0, end 20, bottom `s4` (16) |
| Divider (months after the first) | 1 px line, inset by the block's side padding (20), `hairlines.line` (`#DCDFE9` / `#393D50`), zero vertical margin; then `s5` (20) gap before the heading. (So the spacing before a heading is 16 + 1 + 20; after it is only 8.) |
| Heading | `title` slot 20/24 · 500 (display face), `ink.primary`, start-aligned, announced as a header |
| Heading to grid | `s2` (8) |
| Week rows | `ceil((leadingBlanks + daysInMonth) / 7)` rows (4 to 6), each 7 equal columns |
| `leadingBlanks` | `(weekday(firstOfMonth) - firstDayOfWeek + 7) mod 7` (weekday numbered Mon=1..Sun=7) |
| Cells outside the month | empty, 52 high, no content (the calendar does not show neighbouring-month days) |

### Day cell
| Part | Value |
|---|---|
| Cell height | `standardTapTarget + s1` = 48 + 4 = **52**; width = column (content width / 7) |
| Shape (circle) | `standardTapTarget - s2 - s1/2` = 48 - 8 - 2 = **38** square, `radius.pill` (full circle) |
| Number | `label` 16/24 · 500, tabular figures, centered in the shape |
| Hit target | `AuraTapTarget.standard`: min(48, column width) wide and at least 48 high around the 38 shape, centered, clipped to a pill |
| Press feedback | `compress` treatment: scale to 0.97 (`affordance.pressScale`), applied on touch-down |
| Band | height 38; half-width for endpoints, full width for span |
| Focus ring | 1 px border on the 38 shape (see States) |

### Footer
| Part | Value |
|---|---|
| Voice line | `bodySmall` 14/20, `ink.secondary` (`#26293D` / `#DCDFE9`), polite live region, in the sheet and when embedded, so a refused pick is spoken |
| Fact row | space-between row; term `labelSmall` 14/20 · 500 `ink.secondary` (flexible, wraps); 8 gap; value `label` 16/24 · 500 tabular, `ink.primary`, or `negative.color` (`#820500` / `#FFABA6`) when `isNegative` |
| Commit button | The footer's primary: brand, md, full width, label = `copy.footerLabel`. Never rendered disabled |

## States

### Collapsed tenant
| State | Change |
|---|---|
| Value present | text `ink.primary` |
| Empty | placeholder text in `ink.quaternary` |
| Pressed | 6% ink tint wash (`tintOpacity` 0.06), instant in, eased out over 120 ms |
| Disabled (`enabled: false`) | no tap action, no press; semantics `enabled: false` (any dimming comes from the surrounding `AuraField`) |
| Dependent-pending (`AuraFieldScope.dependentPending`) | treated as inactive; text forced to `ink.quaternary`; no tap |

### Day cell
| State | Change |
|---|---|
| Rest | per visual table above |
| Pressed | `compress`: shape scales to 0.97 on touch-down, releases over 120 ms with the shared ease-out `cubic-bezier(0.2, 0.7, 0.2, 1.0)` |
| Keyboard focus (only when the platform is in "traditional" keyboard highlight mode; never on touch) | 1 px ring on the 38 shape: `brand.primary` (`#121524` / `#F0F2F6`) when the shape is unfilled, `selection.onIndicator` when filled. Replaces the today ring while focused |
| Selected | filled `selection.indicator` circle (see Variants); announced as selected for picked, rangeStart, rangeEnd, rangeSpan |
| Today | 1 px `ink.primary` ring on unfilled days (see Variants) |
| Dead | dimmed number, fully inert: no focus stop, no press, announced as disabled |
| Blackout | struck number, still focusable and tappable (see Behaviour); no haptic |

### Sheet
| State | Change |
|---|---|
| Selection empty | Clear invisible (space reserved) |
| Selection non-empty | Clear visible |
| Incomplete selection | footer still enabled and tappable; tap shows a status toast with `incompleteMessage` (falls back to `footerLabel`) and keeps the sheet open |
| Complete | footer tap dismisses the sheet and returns the value |
| Refusal | the voice line is replaced by the refusal text until the next accepted action |

## Layout & behaviour

### Month window and scrolling
- The host supplies the full list of months in scroll order (`months`), usually the policy window plus a fringe month for orientation. Months scroll vertically as one list.
- With **4 or fewer** months all months are laid out eagerly in the sheet body. With **more than 4** (`_lazyMonthThreshold = 4`) the body becomes a lazy list that builds months near the viewport.
- On open the sheet scrolls so today's day cell is vertically centered (alignment 0.5, no animation) when `today` is supplied and lies in the window. It steps by one viewport at a time until today's month mounts. There is no month paging control: scrolling is continuous.
- Days outside `[minDate, maxDate]` are rendered, dimmed, and never interact. A calendar that hid them would misrepresent the month's shape. Both bounds compare by calendar day.
- `firstDayOfWeek` (1 = Monday .. 7 = Sunday, default 7 Sunday) orders the month grid; `weekdayLabels` (exactly 7, pre-formatted) must already be ordered from that day.

### Selection rules (tap on day `d`; `d` is normalized to a date with no time)
Applies to dead first: a dead day does nothing. Blackout next: the tap sets the voice line to `dayLabel(d) · blackout.label` and changes nothing else (no onChanged, no haptic). Otherwise by mode:

| Mode | Behaviour |
|---|---|
| `single` | Tap the selected day: selection becomes empty. Any other day: `start = d` (end/days cleared). |
| `multi` | Toggle membership of `d` in `days`. |
| `range` | See table below. |

Range reducer (in order, first match wins; `start`/`end` are the current value):
1. `start == d` and `end` is null: `end = d` (one-day range).
2. `start == d` and `end == d`: clear both.
3. `start == d` (end is a different day): `start = end`, `end = null` (withdraw the start; the old end becomes the new lone start).
4. `end == d`: `end = null`.
5. `start` is null, or `end` is already set: start a new range, `start = d`, `end = null`.
6. `d` is before `start`: `start = d` (move the start earlier).
7. Otherwise (`d` after `start`, `end` null): walk each calendar day from `start` through `d`; if any is a blackout, **refuse** (value unchanged) and set the voice line to `rangeCrossesBlackoutPrefix + " " + dayLabel(blackoutDay) + " · " + blackout.label`; else `end = d`.

An accepted action clears any refusal voice (the voice reverts to `voiceIdleText`). The shared logic is exactly `AuraDateSelectionPolicy` (below); the sheet embeds an identical reducer.

### Commit model
- The sheet works on a local copy of `value`. `onChanged` fires **once**, when the footer is tapped while `copy.complete` is true; the sheet then closes and returns the value. Dismissing the sheet any other way (scrim, drag) discards in-sheet changes.
- `copyBuilder(mode, value)` is re-run on every in-sheet change and returns the footer text, status line, completeness and announcements. The component never composes date strings itself.
- `derivedFact(value)` is likewise re-run per change; return null to hide the fact row.
- `voiceIdleText` is the idle policy statement above the footer (for example "Requires 7 days notice. Open through Nov 30"); omitting it gives a quieter sheet, and refusals then show only in the voice line when they occur.

### `showAuraDatePickerSheet`
Top-level function that opens the same sheet without the collapsed tenant (use when another trigger already owns launch, such as a period-switcher). Takes the same parameters as the widget minus `value/onChanged/displayText/placeholderText/enabled/semanticLabel`, plus `initialValue` (defaults to `AuraDatePickerValue.empty`) and `useRootNavigator` (optional; when null it follows the overlay scope above, and with none opens on the root navigator), and returns a `Future<AuraDatePickerValue?>` (null when dismissed). The barrier label defaults to the platform's date-picker help text.

### Keyboard
Each non-dead day is a focus stop.
- Left / Right: previous / next day (reversed in RTL, so arrows always follow visual direction); Up / Down: -7 / +7 days. An arrow into a day that cannot be picked is used and focus stays. An arrow past the first or the last month passes on.
- Enter, numpad Enter or Space: same as tapping the focused day.
- If the neighbor's month cell is not mounted, the list animates by 75% of a viewport (`durBase` 180 ms, `standard` curve), then focus moves. If the neighbor's month is not in the window, the key is ignored.
- Focus changes scroll the day into view with a `durBase` / `standard` animation, keeping it clear of the body's edge fade at whichever edge it is heading for, start or end.
- Calendar-day arithmetic is used everywhere (add days to year/month/day), never fixed 24-hour durations, so DST transitions cannot repeat or skip a date.

### Value normalization
`AuraDatePickerValue` strips time from every date; `days` becomes an unmodifiable set. `AuraDatePickerValue.empty` is the empty value; `isEmpty` is true when start, end and days are all empty. Equality compares start, end and the days set.

### RTL
Layout uses start/end insets; range endpoint halves mirror (the start half is the logical start side); left/right arrow keys swap.

## Motion
| What | Duration | Curve |
|---|---|---|
| Press release | 120 ms (`durFast`) | `cubic-bezier(0.2, 0.7, 0.2, 1.0)`; press-in has no animation |
| Collapsed tenant tap beat | 73 ms (`tapBeat`) before the sheet opens | n/a |
| Keyboard scroll / focus reveal | 180 ms (`durBase`) | `standard` `cubic-bezier(0.4, 0, 0.2, 1)` |
| Initial scroll to today | 0 (jump) | n/a |
| Sheet open/close, height changes | by `AuraSheet` | see overlay spec |

Selection paint changes instantly (no cross-fade in the month grid). Reduce-motion: the grid has no decorative motion beyond the above; follow platform reduce-motion for the sheet transition.

## Accessibility
- Collapsed tenant: one semantic button; label = `semanticLabel`, else the enclosing Field's label; value = the displayed text; hint = the Field's required context; exposes a tap action only while enabled (disabled and dependent-pending have no actions). Its visual children are hidden from accessibility.
- Day cell: a button. Label = `dayAccessibilityLabel(date)` followed by `, `-joined status words: unavailable (dead), `blackoutSemanticLabel: blackout.label` (blackout), selected / rangeStart / rangeEnd / rangeSpan labels, then `todaySemanticLabel` if today. Selected flag is true for picked, rangeStart, rangeEnd and rangeSpan. Dead cells are disabled buttons. Membership is always spoken, never conveyed by paint alone (WCAG 1.4.1).
- Month headings are semantic headers; the weekday band is hidden from accessibility.
- Selection status is a polite live region (label = `copy.announcement`, else the status). When there is no `selectionStatus`, an invisible polite live region in the footer speaks `copy.announcement ?? copy.footerLabel` on every change.
- Footer: button; spoken label = `copy.footerSemanticLabel ?? copy.footerLabel`; always enabled.
- Touch targets: day hit areas are min(48, column width) by 48; Clear and the footer follow their own components.
- Contrast: selected numbers use `selection.onIndicator` on `selection.indicator`; span numbers use `selection.onRange` over a translucent band; dead and blackout stay legible but dim. Focus ring is brand ink, visible only on keyboard focus.

## API

### Enums and data classes
| Type | Definition |
|---|---|
| `AuraDatePickerMode` | `single`, `range`, `multi` |
| `AuraDatePickerValue` | `start: DateTime?`, `end: DateTime?`, `days: Set<DateTime>` (factory normalizes to date-only); `empty`; `isEmpty` |
| `AuraDatePickerMonth` | `month: DateTime` (any date within it), `label: String` (pre-formatted heading, e.g. "September 2026") |
| `AuraDatePickerBlackout` | `date: DateTime`, `label: String` (host-formatted reason, e.g. "Blackout · Inventory week") |
| `AuraDatePickerFact` | `term: String`, `value: String`, `isNegative: bool = false` (value in `negative.color`) |
| `AuraDatePickerCopy` | `footerLabel` (required, concise visible footer text, e.g. "Oct 12 –"), `complete` (required, bool: can commit), `footerSemanticLabel?`, `selectionStatus?` (visible status under the title), `incompleteMessage?` (toast text when footer tapped incomplete; falls back to `footerLabel`), `announcement?` (spoken on each change; falls back to `footerLabel`) |
| `AuraDatePickerCopyBuilder` | `AuraDatePickerCopy Function(AuraDatePickerMode mode, AuraDatePickerValue value)` |
| `AuraDatePickerFactBuilder` | `AuraDatePickerFact? Function(AuraDatePickerValue value)` |

### `AuraDatePicker` props
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `mode` | `AuraDatePickerMode` | required | Answer shape; chosen by the composer, never the user |
| `value` | `AuraDatePickerValue` | required | Controlled selection |
| `onChanged` | `ValueChanged<AuraDatePickerValue>` | required | Fires once, on commit |
| `months` | `List<AuraDatePickerMonth>` | required | Window months, scroll order |
| `weekdayLabels` | `List<String>` | required | Exactly 7, ordered from `firstDayOfWeek` |
| `dayLabel` | `String Function(DateTime)` | required | Short day text used to compose voice and refusal strings (e.g. "Sep 16"); not used for the cell number |
| `dayAccessibilityLabel` | `String Function(DateTime)` | required | Full spoken day (e.g. "Tuesday, September 16") |
| `copyBuilder` | `AuraDatePickerCopyBuilder` | required | Footer and status copy |
| `clearLabel` | `String` | required | Clear button text |
| `rangeCrossesBlackoutPrefix` | `String` | required | Prefix of the refused-range message |
| `unavailableSemanticLabel`, `blackoutSemanticLabel`, `selectedSemanticLabel`, `rangeStartSemanticLabel`, `rangeEndSemanticLabel`, `rangeSpanSemanticLabel`, `todaySemanticLabel` | `String` | required | Spoken status words |
| `firstDayOfWeek` | `int` (1 to 7) | `7` (Sunday) | Week start |
| `minDate`, `maxDate` | `DateTime?` | null | Policy window; outside days are dead |
| `blackouts` | `List<AuraDatePickerBlackout>` | `[]` | Barred days inside the window |
| `displayText` | `String?` | null | Collapsed text (verbatim); null shows the placeholder |
| `placeholderText` | `String?` | null | Empty copy; falls back to the platform date help text |
| `sheetTitle`, `sheetKicker` | `String?` | null | Sheet head |
| `voiceIdleText` | `String?` | null | Idle policy line above the footer |
| `barrierLabel` | `String?` | null | Modal barrier label; falls back to `placeholderText` then platform text |
| `derivedFact` | `AuraDatePickerFactBuilder?` | null | Live fact row |
| `today` | `DateTime?` | null | Day to mark as today (supplied for determinism); also the initial scroll target |
| `enabled` | `bool` | `true` | |
| `semanticLabel` | `String?` | null | Overrides the Field label as the button name |

Asserts: `weekdayLabels.length == 7`; `firstDayOfWeek` 1..7.

## AuraDateSelectionPolicy
Shared calendar-day policy and selection reducer, used by `AuraWeekPicker`. It is pure logic with identical rules to the sheet.

Constructor: `AuraDateSelectionPolicy({required mode, required value, minDate?, maxDate?, blackouts = []})`.

| Member | Behaviour |
|---|---|
| `isUnavailable(date)` | true when the date's day is before `minDate` or after `maxDate` (both compared as dates) |
| `blackoutFor(date)` | the matching `AuraDatePickerBlackout` for that calendar day, else null |
| `visualFor(date)` | `AuraDateSelectionVisual`: `unavailable` first, then `blackout`, then by mode: multi/single give `selected` or `plain`; range gives `rangeStart`, `rangeEnd`, `rangeSpan` (only when start and end are different days) else `selected` for a lone/one-day endpoint, else `plain` |
| `select(date, {enabled = true})` | returns `AuraDateSelectionResult`. Order: not enabled gives `disabled`; unavailable gives `unavailable`; blackout gives `blackout` (+ `blockingBlackout`); otherwise the mode reducer (same tables as above); a range that would cross a blackout gives `rangeCrossesBlackout` (+ the first blocking blackout) with the value unchanged |
| statics | `normalize`, `normalizeNullable` (strip time), `shiftCalendarDate(date, days)` (calendar-day arithmetic), `startOfWeek(date, firstDayOfWeek)` (`date - ((weekday - first + 7) mod 7)` days), `sameDay` |

Enums: `AuraDateSelectionVisual` = `plain, unavailable, blackout, selected, rangeStart, rangeEnd, rangeSpan` (maps 1:1 to the grid visuals: unavailable = dead, selected = picked). `AuraDateSelectionRejection` = `disabled, unavailable, blackout, rangeCrossesBlackout`. `AuraDateSelectionResult` = `{value, rejection?, blockingBlackout?}` with `accepted` true when `rejection` is null.

## Shared parts
The grid, month block, week row, day cell, weekday band and keyboard controller live in one internal file. The date picker panel reuses them.

## Content guidelines
- All strings are host-supplied and pre-localized. Day cell numbers are the only thing the control derives.
- Footer label is a concise receipt (`Oct 12 –`, `Oct 12 – Oct 14`, or a verb phrase such as "Use dates" when empty); put explicit action wording in `footerSemanticLabel` (for example "Use Oct 12 – Oct 14").
- Visible guidance goes in `selectionStatus` ("Choose a start date", "Choose an end date", or the completed range).
- Blackout labels state the policy reason ("Blackout · Inventory week"); they are spoken verbatim on tap and in the semantic label.
- Policy statements (notice period, window end) belong in `voiceIdleText` and the surrounding Field's help text.
- Both the sheet title and the month headings use the `title`-class type roles, so keep the title short.
- Your code formats every date, month name, weekday label and spoken string. The picker only works out the day number.

## Example
```dart
AuraField(
  label: 'Dates',
  child: AuraDatePicker(
    mode: AuraDatePickerMode.range,
    value: value,
    onChanged: (v) => setState(() => value = v),
    months: months,
    weekdayLabels: const ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    dayLabel: (d) => hostFormatShort(d),
    dayAccessibilityLabel: (d) => hostFormatFull(d),
    copyBuilder: (mode, v) => hostCopyFor(mode, v),
    clearLabel: copy.clear,
    rangeCrossesBlackoutPrefix: copy.rangeCrosses,
    unavailableSemanticLabel: copy.unavailable,
    blackoutSemanticLabel: copy.blackout,
    selectedSemanticLabel: copy.selected,
    rangeStartSemanticLabel: copy.rangeStart,
    rangeEndSemanticLabel: copy.rangeEnd,
    rangeSpanSemanticLabel: copy.rangeSpan,
    todaySemanticLabel: copy.today,
    displayText: value.isEmpty ? null : hostFormatRange(value),
  ),
)
```

Certified previews: range with a 7-day policy window and a blackout week; field states (empty, chosen range, dependent-pending); sheet open (chosen range, today, blackout week, policy voice, a negative fact).

## Not included
Older calendar widgets are not specified; use this component.

## Related
- `date-picker-panel.md`, `week-picker.md`, `time-picker.md`
- `../../foundations/color.md`, `../../foundations/typography.md`, `../../foundations/spacing-and-layout.md`, `../../foundations/motion.md`, `../../foundations/interaction-and-accessibility.md`
