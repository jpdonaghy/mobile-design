---
id: date-block
kind: component
family: calendars-and-time
name: "AuraDateBlock"
summary: "A small fixed block with a weekday over a day number, for agenda rows."
status: built
size: S
logic: false
deps: []
---
# AuraDateBlock

> A small fixed block with a weekday over a day number, for agenda rows.

| | |
|---|---|
| Category | Calendars and time (Atoms) |
| Tier | Atom · Inset |

## Purpose
A short weekday over the day number in a small rounded block. Its shade shows past, today or future, and an optional dot flags that the nearby record needs attention.

**Use when**
- A day starts a row in a [Timeline](../08-lists-and-data/timeline.md) or another agenda by date.
- The small size heads a compact day card.

**Don't use when**
- It stands for a status. Use a worded [Badge](../04-chips-badges-avatars/badge.md).
- People need to tap it.
- It stands alone as a section.
- You want the small size in a timeline. Timelines use the medium size.

## Anatomy
1. Well: rounded rectangle filled by tense.
2. Dashed outline (future only), drawn inside the well edge.
3. Weekday text (`dow`), over
4. Day-of-month number (`date`), stacked and centered.
5. Attention dot (optional), at the top end corner.

Part ids, back to front: `well`, `outline`, `dow`, `date`, `attention-dot`.

## Variants
Time (tense):
| `time` | Well fill | Text color (dow and number) | Outline |
|---|---|---|---|
| `past` (default) | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) | `ink.secondary` (`#26293D` / `#DCDFE9`) | none |
| `today` | `brand.primary` (`#121524` / `#F0F2F6`) | `brand.ink` (`#F0F2F6` / `#121524`) | none |
| `future` | `surfaces.paper` (`#F8F9FB` / `#13151D`) | `ink.secondary` (`#26293D` / `#DCDFE9`) | dashed, `hairlines.lineStrong` (`#C1C5D0` / `#494F60`) |

Attention (`attention: true`): a warning dot, combinable with any time value; it does not change the fill.

## Sizes / Dimensions
Fixed specimens (not density dependent: built from the spacing scale).

| | `md` (default) | `sm` |
|---|---|---|
| Width | `s8 + s2` = 40 + 8 = **48** | `s8 + s1/2` = 40 + 2 = **42** |
| Height | `s8 + s2 + s1/2` = 40 + 8 + 2 = **50** | `s8 + s1` = 40 + 4 = **44** |
| Corner radius | `radius.md` (soft 14; sharp 6; pill 999) | same |
| Weekday text | `metadata` strong: 12/16 · 500, tabular digits on digit runs, line height overridden to 1.05 (the component's own constant) = 12.6; 1 line, clipped | same |
| Number text | `title` 20 · 500 (display face), line height 1.05 = 21, tabular + lining figures | `label` 16 · 500, line height 1.05 = 16.8, tabular + lining figures |
| Content | column of two lines, centered both axes; no gap between them | same |

Dashed outline (future): stroke `s1/2` = 2, dash length `s1` = 4, gap 4, corner radius `radius.md`; the stroke path is inset by half the stroke width so the line stays inside the well. Drawn as stroked dash segments along the rounded-rectangle perimeter.

Attention dot: 6 x 6 (`badgeDot`) circle, fill `warning.color` (light `#772900` / dark `#FFC17B`), positioned at top 0 / logical end 0 of the well (inside the corner), with a 2 (`s1/2`) solid ring in `surfaces.paper` around it (a 0-blur shadow with spread 2) to separate it from the well. The ring may overhang the well edge by 2.

## States
Non-interactive: no hover, press, focus, disabled or loading. The only states are the `time` fill and `attention`.

## Layout & behaviour
- Intrinsic fixed size; callers place it as a leading element. Does not scale with density.
- At large text sizes the weekday and the number scale down together to fit the fixed block. Nothing clips.
- The 1.05 line height is the component's own constant, not a theme token.
- `date` must be 1 to 31 (asserted). `dow` is the host's short localized label (for example "Mon"); no internal formatting. Keep it short: it is clipped, not ellipsized, at one line.
- RTL: the dot uses logical `end` (leading-edge mirror); the text is centered so nothing else flips.
- The dot has no semantics of its own.

## Motion
None.

## Accessibility
- Announced as one text node `"<dow> <date>"` (for example "Mon 14"); children excluded.
- Tense and attention are visual only; the neighboring record must name them in words (badge text). Do not rely on the dot or fill alone.
- Contrast: each tense pairs its fill with an AA-checked ink token.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `dow` | `String` | required | Short localized weekday |
| `date` | `int` | required | Day of month, 1 to 31 |
| `time` | `AuraDateBlockTime` | `past` | `past`, `today`, `future` |
| `attention` | `bool` | `false` | Adds the warning dot |
| `size` | `AuraDateBlockSize` | `md` | `md` (48 x 50) or `sm` (42 x 44) |

Enums: `AuraDateBlockTime` = `past, today, future`; `AuraDateBlockSize` = `md, sm`.

## Content guidelines
- Fill answers only calendar tense; never use it for record status.
- Pair `attention` with a worded warning badge on the adjacent record.
- Timeline rails use `md`; day-card headers use `sm`.

## Example
```dart
const AuraDateBlock(
  dow: 'Tue',
  date: 18,
  time: AuraDateBlockTime.future,
  attention: true,
)
```
Certified previews: past / today / future; attention + small.

## Reconciliation notes
- The number is set in the `title` role, which is a known open misfit (a container role used for a figure); it stays as is in both themes.

## Related
- `date-picker.md`; timeline specs that host the block (leading element)
- `../../foundations/color.md`, `../../foundations/radii-elevation-surfaces.md`, `../../foundations/typography.md`
