---
id: time-picker
kind: component
family: calendars-and-time
name: "AuraTimePicker"
summary: "Typed hour and minute boxes for a time of day, in a small or large size."
status: built
size: L
logic: true
deps: [field, pressable, focus-and-keyboard]
---
# AuraTimePicker

> Typed hour and minute boxes for a time of day, in a small or large size.

| | |
|---|---|
| Category | Calendars and time (Forms) |
| Tier | Form · Full-bleed |

## Purpose
A time of day typed into hour and minute boxes, with AM and PM where the locale uses them. It stays on the page and shows dashes until someone answers.

Two registers (`AuraTimePickerVariant`): `form` (default; compact segments inside an `AuraField` control slot) and `hero` (large enclosed units for a page whose only question is the time; never embed among other form fields).

**Use when**
- People enter exact times, like a missed punch, in and out times, or availability.
- A page asks only for the time. Use the large kind.

**Don't use when**
- The question is about a day. Use [Date picker](date-picker.md).
- People cannot change the time. Use a [Definition row](../08-lists-and-data/definition-row.md).

## Anatomy
1. Hour segment (numeric text field).
2. Colon separator.
3. Minute segment.
4. Meridiem pair (AM / PM) in a thin frame, the chosen side tinted, 12-hour mode only (decision `time-picker-meridiem`).
5. Optional suggestions block under the segments: kicker label plus a wrapping row of suggestion chips.

Part ids, back to front: `hour-segment`, `number`, `colon-separator`, `minute-segment`, `meridiem-pair`, `meridiem-fill`, `press-layer`, `focus-ring`, `meridiem-label`, `suggestions-label`, `suggestion-chip`, `chip-source`, `chip-label`.

## Variants
| | `form` | `hero` |
|---|---|---|
| Segment size | 48 x 48 (`standardTapTarget`) | width `controlH + s5` = 48 + 20 = **68**, height `controlH + s2` = 48 + 8 = **56** |
| Segment number | `label` 16/24 · 500, tabular | `headline` 32/36 · 700 (display face, -2% tracking), tabular |
| Colon | `label` 16/24 · 500, tabular, `ink.primary`; horizontal padding `s1` (4) | `headline` 32/36 · 700, `ink.primary`; horizontal padding `s2` (8) |
| Meridiem pair | 84 x 46: two buttons 40 x 44, `s1/2` (2) apart, in a frame with 1 of padding | 136 x 56: two buttons 66 x 54, 2 apart, 1 of padding |
| Meridiem label | `labelSmall` 14/20 · 500 | `label` 16/24 · 500 |
| Gap segments to meridiem | `s2` (8) via wrapping row (run spacing 8, so the meridiem drops under the segments if the width is short) | `s3` (12), single row; the whole row scales down (uniformly, start-aligned) to fit a bounded width, never wraps |
| Segment chrome | drawn by the segment only when the surrounding `AuraField` is containerless or absent; see Layout | always drawn |
`controlH` is density-dependent (comfortable 48; compact 40; spacious 52), so hero is 60 x 48 compact and 72 x 60 spacious. Form sizes do not change with density.

## Sizes / Dimensions
Segment (when it owns chrome):
| Part | Value |
|---|---|
| Fill | enabled: `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`); disabled: `surfaces.surface2` (`#F0F2F6` / `#26293D`) |
| Border | 1 px, color by state (see States) |
| Radius | `radius.md` (soft 14; sharp 6; pill 999) |
| Text | digits centred in their segment, form and hero alike |
| Placeholder | hour `–`, minute `––` in `ink.quaternary` (`#54565A` / `#9AA1AD`), same style as the value |
| Cursor | `brand.primary` (`#121524` / `#F0F2F6`); selection highlight `brand.soft` (`#F0F2F6` / `#26293D`) |
| Max length | 2 digits; digits only; numeric keyboard |
If the Field draws the container itself (scope present and `containerless: false`), the segment draws no fill, border or radius, only the text.

Meridiem pair:
| Part | Value |
|---|---|
| Frame | no fill; a 1 px edge in `hairlines.lineStrong` (`#C1C5D0` / `#494F60`) painted inside; radius `radius.md - 2` = 12; 1 of padding, in which the edge is drawn, and the two buttons `s1/2` (2) apart. A button is its own tap area: the 48 floor is not added round it |
| Button | radius `radius.md - 3` = 11, the frame's corner less its padding |
| Chosen side | fill `neutral.soft` (`#DCDFE9` / `#393D50`) over the whole button, label `ink.primary`. None while unanswered |
| Other side | no fill, label `ink.secondary` |
| Label color, disabled | `ink.quaternary` on both sides |
| Press | `tint` (ink @ 6%) over the button; hit area is the whole button |
| Focus ring | 1 px `brand.primary` border on the button, at the button's radius |

Suggestions:
| Part | Value |
|---|---|
| Position | under the segments, gap `s2` (8); always present when `suggestions` is non-empty (so focus changes never reshape the screen) |
| Label (`suggestionsLabel`) | `kicker` 14/20 · 500, `ink.secondary`, followed by 4 (`s1`) gap; hidden from accessibility |
| Chip row | wrap, spacing 8, run spacing 8 |
| Chip | min 48 x 48, fill `surfaces.surface`, 1 px border `hairlines.lineStrong` (`#C1C5D0` / `#494F60`) or `brand.primary` on keyboard focus, `radius.pill`, horizontal padding `s3` (12) |
| Chip content | source in `kicker` 14/20 · 500 `ink.secondary` (tabular digits), 4 gap, label in `metadata` 12/16 · 400 `ink.secondary` (tabular); row centered |
| Chip press | `tint` treatment (6% wash) |

## States
| State | Change |
|---|---|
| Empty | dashes `–` and `––` in `ink.quaternary`; neither side tinted, both labels `ink.secondary` |
| Focused segment | border `brand.primary`; the whole segment text is selected on focus or tap; blinking cursor in `brand.primary`. Unfocused digits show no selection |
| Focused and empty | the dash hides under the caret |
| Default border | `hairlines.lineStrong` |
| Error (enclosing `AuraFieldScope.hasError`) | border `negative.color` (`#820500` / `#FFABA6`); focus color is replaced by the error color only when not disabled; error wins over focus |
| Disabled (`enabled: false`, or dependent-pending) | fill `surfaces.surface2`, border `hairlines.line` (`#DCDFE9` / `#393D50`), text `ink.quaternary`, no input; the colon is `ink.quaternary`; meridiem buttons inert with `ink.quaternary` labels, the frame's edge `hairlines.line` and the chosen side's fill `surfaces.surface2`; suggestion chips inert, with a `surfaces.surface2` fill, a `hairlines.line` border and `ink.quaternary` text |
| Meridiem selected | the chosen half is tinted (AM = logical start, PM = logical end) |
| Keyboard focus on meridiem or chip | 1 px `brand.primary` ring (see above) |
| Pressed (meridiem, chip) | `tint` |
| Large text | a segment grows to its digits, an AM/PM button to its label, and heights to the line; a chip wraps its time under its source |

## Layout & behaviour
- **Value model**: `value` seeds the segments (null = unanswered). `onChanged(AuraTimeOfDay?)` reports a composed time when every required segment is answered and null when a previously answered value becomes partial; it only fires when the composed answer changes. A host echo of the exact value it just received does not reseed the segments, so partial in-progress input survives a rebuild. `onCompleted(AuraTimeOfDay)` fires once per newly completed answer (never for partial); kept for compatibility, prefer `onChanged`. A different `value` from the host reseeds the segments.
- **12h / 24h** (`use24HourFormat`, required): 12h hour range 1 to 12 with the AM/PM pair; 24h hour range 0 to 23 and the pair is removed entirely (no dead space). Flipping the flag at runtime composes the answer in the old mode first (5 PM becomes 17) and then reseeds. With a partial answer the minute is kept; the hour is kept only where it converts without a guess (a 12-hour hour needs its AM or PM). In 12h the hour is `h24 mod 12` shown as 12 for 0 and 12; `isPm = h24 >= 12`.
- **Hour typing**: non-digits stripped; if more than 2 digits are entered the field keeps only the last digit typed; a value above the max (12 or 23) collapses to just the digit typed (a stray "9" after "1" becomes a fresh "9"). Auto-advances to the minute segment after two digits, or after one digit whose tenfold exceeds the maximum (for 12h: 2 to 9; for 24h: 3 to 9). In 12h an hour of 0 is incomplete (not composable).
- **Minute typing**: same stripping; a value above 59 collapses to the last digit typed; shown zero-padded to 2 digits when set programmatically or via arrows; no auto-advance.
- **Arrow Up/Down** on a focused hour/minute segment: +1 / -1 with wraparound (hour within the min..max range, minute 0..59); from empty, Up goes to the minimum and Down to the maximum. The segment text is re-selected after nudging.
- **Meridiem**: tap AM or PM sets it; Enter/Space activate the focused button. Each answer change recomposes: composition needs hour, minute (0..59), hour within bounds, and in 12h a meridiem.
- **Suggestions**: tapping a chip fills hour, minute and meridiem in one gesture and emits. Empty list renders no rail and no label. Suggestions are static, so no layout shift as focus moves.
- **Sizing**: form wraps within the Field slot; hero scales down to fit a bounded width (uniform scale, start-aligned) and is intrinsic width when unbounded.
- **In a Field**: segments read the enclosing `AuraFieldScope` for the label (spoken as "<field label> <hour/minute label>"), required hint, error and dependent-pending state. Chrome ownership: a segment draws its own box when it is in hero, when there is no field scope, or when the field is `containerless`.
- RTL: the row follows reading direction; AM sits at the logical start of the pair.

## Motion
| What | Duration | Curve |
|---|---|---|
| Press release (meridiem, chip) | 120 ms | `cubic-bezier(0.2, 0.7, 0.2, 1.0)`; press-in instantaneous |
No other motion: the tint changes sides at once.

## Accessibility
- Hour and minute: text-field semantics, label = `"<field label> <hourSemanticLabel|minuteSemanticLabel>"` (or just the unit label with no Field), hint = the Field's localized required context; the labels default to "Hour" and "Minute"; hosts pass localized strings. The colon is hidden. When disabled the dash placeholder is exposed as the semantic value (not part of the name).
- Meridiem: AM and PM are two buttons in a mutually exclusive group, `selected` on the active one, named `"<meridiemSemanticLabel or field label> <AM/PM label>"`, with the same hint. No extra group label.
- Suggestions: each chip is a button named `"<source> <label>"` (for example "Scheduled 5:00 PM"); one focus stop each; the kicker label is hidden from accessibility.
- Each segment, AM, PM and each chip is one focus stop; the Field foot owns help and error live announcements.
- Tap targets: segments 48 high (hero 56); chips min 48 x 48.
- Contrast: values `ink.primary`; placeholders `ink.quaternary`; borders `lineStrong` on surface.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `use24HourFormat` | `bool` | required | Locale clock mode |
| `value` | `AuraTimeOfDay?` | null | Seed; null = unanswered |
| `onChanged` | `ValueChanged<AuraTimeOfDay?>?` | null | Nullable composed answer |
| `onCompleted` | `ValueChanged<AuraTimeOfDay>?` | null | Completion-only compatibility callback |
| `suggestions` | `List<AuraTimeSuggestion>` | `[]` | Candidate answers; empty renders none |
| `suggestionsLabel` | `String?` | null | Kicker above the chips (e.g. "Suggested times") |
| `enabled` | `bool` | `true` | |
| `hourSemanticLabel`, `minuteSemanticLabel`, `meridiemSemanticLabel` | `String?` | null | Localized overrides; null is "Hour" and "Minute" (the meridiem one is the field-context prefix) |
| `amLabel`, `pmLabel` | `String?` | null | Visible and spoken AM/PM text; null is "AM" and "PM" |
| `variant` | `AuraTimePickerVariant` | `form` | `form` or `hero` |

`AuraTimeSuggestion`: `source` (kicker, drawn as written, e.g. `Scheduled`, `Now`), `label` (host-formatted time text, e.g. `5:00 PM`), `time` (`AuraTimeOfDay`: hour 0..23, minute 0..59; the whole answer a tap fills).

`AuraTimeOfDay`: `hour` 0..23, `minute` 0..59. It is the time type for `value`, both callbacks and `AuraTimeSuggestion.time`.

Enum `AuraTimePickerVariant`: `form`, `hero`.

## Content guidelines
- Segment labels (field label plus hour/minute) are spoken only; the visible label belongs to the enclosing `AuraField`.
- Suggestions name where the answer came from (`Scheduled`, `Now`, an adjacent punch); keep sources one word. Offer none rather than guess: an absent schedule shows no rail.
- Use `hero` only on a dedicated page whose single question is the time; use `form` everywhere else.
- Never pre-fill a guessed value; a seed must come from known data or a suggestion tap.
- Your code decides whether the time uses 12 or 24 hours, from the locale. People never switch it.

## Example
```dart
AuraField(
  label: 'Punch out',
  helpText: 'Scheduled: 5:00 PM',
  containerless: true,
  child: AuraTimePicker(
    variant: AuraTimePickerVariant.form,
    use24HourFormat: false,
    value: punchOut,
    onChanged: (t) => setState(() => punchOut = t),
  ),
)
```
Hero preview: kicker "Time correction", label "Punch out" (`labelSmall`, `ink.secondary`), then `AuraTimePicker(variant: hero, suggestions: [Scheduled 5:00 PM, Now 6:12 PM], suggestionsLabel: 'Suggestions')`.

## Related
- `date-picker.md`, `week-picker.md`
- `../../foundations/color.md`, `../../foundations/typography.md`, `../../foundations/interaction-and-accessibility.md`
