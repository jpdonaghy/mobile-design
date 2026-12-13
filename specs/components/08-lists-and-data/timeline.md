---
id: timeline
kind: component
family: lists-and-data
name: "AuraTimeline"
summary: "A day-by-day list. Each day has a date on the left and its entries beside it."
status: built
size: L
logic: true
deps: [list, date-block, section-header, section-header-scope, badge, value-primitives, icon, pressable]
---
# AuraTimeline

> A day-by-day list. Each day has a date on the left and its entries beside it.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Full-bleed |

## Purpose
A list grouped by day, for timecards, schedules, holidays and time-off requests. Each day has one date block and one or more entries beside it. You write every visible and spoken string yourself, and times, statuses and missing values go through the special value type that carries both the shown and spoken form.

**Use when**
- You show anything organised by day, such as an agenda or time-off requests.

**Don't use when**
- People pick a date. Use [Date picker](../03-calendars-and-time/date-picker.md).
- You show one flat list of tappable rows. Use [List row](list-row.md).
- The left side is not a date. Use [List](list.md).

## Anatomy
1. Month heading (optional `monthKicker`): an `AuraSectionHeader` (H3) above the day.
2. Date anchor: `AuraDateBlock` md, inert, excluded from semantics.
3. Entry column: entries separated by hairlines.
4. Entry: title (+ inline badge), subtitle, metadata, value, trailing icon slot.
5. Hairline after the day (omitted before a month heading, before a band, and after the last day).
6. Band (optional): full-width neutral summary strip.

Part ids, back to front: `band`, `band-title`, `band-description`, `month-heading`, `day-row`, `date-anchor`, `entry-column`, `entry`, `press-layer`, `focus-ring`, `title`, `badge`, `subtitle`, `metadata`, `value`, `trailing-icon-slot`, `trailing-icon`, `entry-hairline`, `day-hairline`, `empty-label`.

## Variants
Day `time` (date block): 

| `time` | Fill | Date ink |
|---|---|---|
| `past` (default) | `surface2` (light `#F0F2F6` / dark `#26293D`) | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |
| `today` | `brand.primary` (light `#121524` / dark `#F0F2F6`) | `brand.ink` (light `#F0F2F6` / dark `#121524`) |
| `future` | `paper` (light `#F8F9FB` / dark `#13151D`) + dashed rounded outline `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`), stroke 2, dash 4, gap 4 | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |

`attention: true` adds one 6 px dot (`warning.color` light `#772900` / dark `#FFC17B`) at the block's top-end corner with a 2 px `paper` halo; independent of `time`; always pair with a worded badge.

Date block md: 48 wide x 50 high, radius `radius.md` (soft 14; sharp 6); weekday `metadata` strong 12/16 · 500 (tight line height 1.05), date `title` 20/24 · 500 tabular+lining.

Entry flavours:

| Flavour | Title | Notes |
|---|---|---|
| Default | `body` 16/24 · 700, `ink.primary`, letter-spacing -0.16 (-1% of 16), even leading | |
| `quiet` | `body` 16/24 · 400, `ink.secondary`, even leading | For a day with nothing on it; carries no value or badge |
| `affordance: open` (default) | trailing chevron | needs `onTap` to show |
| `affordance: add` | trailing plus (same slot/size/ink) | requires `onTap` + `actionHint` |

## Sizes / Dimensions
Comfortable density (compact; spacious in parentheses).

| Item | Value |
|---|---|
| Day row horizontal padding | `padScreen` 20 (16; 24) both sides |
| Entry min height | `max(rowH + gapList, 48)` = 68 (56; 80) |
| Entry vertical padding | `gapList` 12 (8; 16) |
| Date block to entry column gap | `s3` 12 |
| Date anchor top offset | `(entryMinHeight - 50) / 2` = 9 (3; 15): centers on the first entry |
| Subtitle gap | `s1/2` = 2 under title |
| Metadata gap | 2 under title if no subtitle, else `s1` 4 under subtitle |
| Badge | inline after title; wrap gap `s2` 8, run gap `s1` 4; centered; must be `AuraBadge` size `sm` |
| Content to value gap | `s3` 12 |
| Gap before the icon slot | `s3` 12, whether or not there is a value |
| Trailing icon slot | layout width `s3` 12, height 26; icon 26, `ink.quaternary` (light `#54565A` / dark `#9AA1AD`), end-aligned and overflowing toward the start; static entries reserve the same empty 12 slot so values align |
| Hairlines | 1 px `hairlines.line` (light `#DCDFE9` / dark `#393D50`); begin at the entry column, never under the anchor; end at the trailing gutter |
| Bottom padding of whole timeline | `s2` 8 |
| Top inset reported | `gapList` 12; 0 if the timeline is empty, the first day has a `monthKicker` or a band precedes the first day |
| Band | full width (no side inset); fill `surface2`, a bare tint with no line above or below; padding `padScreen` horizontal, `s3` 12 vertical; title `bodySmall` 14/20 · 700 `ink.secondary`; `s1` 4 gap; description `bodySmall` 14/20 · 400 `ink.secondary` |
| Empty | vertical padding `s4` 16, side padding `padScreen`, centered `emptyLabel` (default "Nothing to show") `bodySmall` `ink.secondary` |

## Typography and ink (entry)
| Part | Role | Ink |
|---|---|---|
| Subtitle | `bodySmall` 14/20 · 400 | `ink.secondary` |
| Metadata | `metadata` 12/16 · 400, tabular | `ink.secondary` |
| Value | `body` 16/24 · 700 (display family), tabular + lining, even leading | `ink.primary`; absence (kind `absence` or "—"): weight 500, `ink.secondary` |

## States
| State | Visual |
|---|---|
| Static entry | Inert; merged label; empty icon slot reserved |
| Tappable entry | Trailing icon visible; press = 6% `ink.primary` wash clipped to radius `radius.sm` (soft 10; sharp 4), over the entry only (not the date block), 120 ms `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1); selection haptic |
| Disabled / loading | None defined |

## Layout & behaviour
- Entry column expands; value and icon are intrinsic and vertically centered against the full entry height; with no subtitle/metadata, title, badge, value and icon share the date anchor's centerline.
- Month kicker: the heading is an `AuraSectionHeader` at h3; its `first` only for the opening month when no band precedes it and no host section slot exists; entries' `gapList` counts toward the heading's bottom gap. The day above a month heading drops its divider.
- Bands appear after `afterDayIndex` (or before the first day with `-1`, must be -1 <= i < days.length) and replace that day's trailing divider.
- Row height does not change with even-leading text. RTL: mirrors, temporal values stay in logical order via isolates.

## Motion
Press wash only (instant with reduced motion).

## Accessibility
- Each entry one node, label: `day label, title, badge label, subtitle, metadata, value, actionHint` joined by ", ". Day label = `dateSemanticLabel` ?? `"<dow> <date>"`. A plain subtitle, metadata or value that is only "—" is not spoken; typed values speak `spokenText`.
- Static entries use label-only semantics; tappable are buttons (min height >= 48 at all densities).
- Add entries append the localized `actionHint` (e.g. "Add time") to the label.
- Warning dot has no semantics; the badge must name the condition. Bands read "title. description".

## API
`AuraTimeline`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `days` | List<AuraTimelineDay> | required | Rendered days in order |
| `bands` | List<AuraTimelineBand> | `[]` | Interruptions |
| `emptyLabel` | String | `'Nothing to show'` | Empty text |

`AuraTimelineDay` — `dow` String (required), `date` int 1-31 (required), `dateSemanticLabel` String?, `monthKicker` String?, `time` AuraDateBlockTime (`past` | `today` | `future`, default `past`), `attention` bool (false), `entries` List<AuraTimelineEntry> (required, non-empty).

`AuraTimelineEntry` — `title` String (required); `subtitle` String? xor `semanticSubtitle` AuraSemanticValue?; `metadata` String? xor `semanticMetadata`; `value` String? xor `semanticValue`; `badge` AuraBadge? (size sm); `onTap` VoidCallback?; `quiet` bool (false); `affordance` AuraTimelineEntryAffordance (`open` | `add`, default `open`); `actionHint` String? (required for, and only for, `add`; `add` requires `onTap`). Plain subtitle/metadata/value are for non-temporal prose only.

`AuraTimelineBand` — `afterDayIndex` int (-1 = before first day), `title` String, `description` String.

`AuraSemanticValue` — `visibleText`, `spokenText`, `direction` (`contextual` | `isolated`), `kind` (`temporal` | `status` | `absence`), `isolatedTextDirection` (LTR | RTL, only with `isolated`; null = first-strong isolate). Display text wraps visible text in U+2066 (LTR) / U+2067 (RTL) / U+2068, closed by U+2069.

## Content guidelines
- Caller formats and localizes all strings; temporal facts use typed values, not plain strings.
- Badges are worded and `sm`; the attention dot never stands alone.
- A day with nothing on it: one `quiet` entry ("No time recorded").
- Values stay short: a value never wraps or shrinks.
- Summarize repeated omitted days with a band, not a date's entry.

## Example
One `AuraTimelineDay(dow: 'FRI', date: 22, monthKicker: 'May 2026', time: past, attention: true)` with an entry titled "Hours Worked", isolated temporal subtitle `8:00 AM–4:30 PM`, absence value `—`, warning badge "Missing punch", and an `AuraTimelineBand(afterDayIndex: 0, title: 'Mon 25–Tue 26 · routine', description: '2 scheduled days, 8:00 each.')`.

## Related
[AuraList](list.md) · [AuraListRow](list-row.md) · [AuraBigValue](big-value.md) · [Color](../../foundations/color.md) · [Spacing](../../foundations/spacing-and-layout.md)
