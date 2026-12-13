---
id: list-row
kind: component
family: lists-and-data
name: "AuraListRow"
summary: "The standard list row: leading icon, title, subtitle, and a value on the right."
status: built
size: L
logic: false
deps: [date-block, divider, icon, pressable, section-header-scope, value-primitives]
---
# AuraListRow

> The standard list row: leading icon, title, subtitle, and a value on the right.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Full-bleed |

## Purpose
The standard row for a list of labelled items, such as pay history, settings, links, deposit splits and index pages. One row is one record. It adds its own side margin unless the container already has one. Give it a tap action and the whole row is tappable, with an arrow at the end.

**Use when**
- You list labelled items, one record per row.
- The rows lead to other pages, like an index or a settings list.

**Don't use when**
- The content is complex and needs custom parts. Build a custom row.
- You show a name and a value with no leading icon. Use [Definition row](definition-row.md).
- You show a day-by-day agenda. Use [Timeline](timeline.md).

## Anatomy
1. Row surface: full width, min height `rowH`.
2. Leading slot (one of, precedence `dateBlock` > `image` > `svgAsset` > `icon`): date block, image circle, SVG tile, icon tile, or bare icon.
3. Text column: title (+ optional inline `titleBadge`), subtitle, `badge`, `meta`.
4. Right column: `right` / `rightValue` over `rightSub`.
5. `trailing` widget (e.g. a badge chip).
6. Chevron (tappable rows).
7. Rail (nested rows only): 1 px vertical guide line.
8. Bottom hairline (full width).

Part ids, back to front: `row-surface`, `bottom-hairline`, `rail`, `leading-slot`, `text-column`, `title`, `title-badge`, `subtitle`, `badge`, `meta`, `right-column`, `right-value`, `right-sub`, `trailing`, `chevron`, `press-layer`, `focus-ring`.

## Variants
Leading shapes (all `40` square wells; gap after leading = `s3` (12)):

| Leading | Visual |
|---|---|
| `dateBlock` | The `AuraDateBlock` widget as given (md: 48 x 50). Gap `s3`. |
| `image` | `ImageProvider`, `BoxFit.cover`, clipped to a circle, 40 x 40, excluded from semantics. |
| `svgAsset` | 40 x 40 tile, fill `iconBg` ?? `surface2` (light `#F0F2F6` / dark `#26293D`), radius `radius.md` (soft 14; sharp 6); SVG 20 x 20 (`s5`), contain, recoloured `ink.secondary` (light `#26293D` / dark `#DCDFE9`) with source-in blend. |
| `icon` | Same 40 x 40 tile; icon 18 (`listRowIcon`) centered, `ink.secondary`. |
| `bareIcon: true` (+ `icon`) | No tile. Icon 18 in a box whose height = `max(titleFontSize x titleLineHeight (16 x 1.5 = 24, scaled by text scale), 18)`; glyph centered in that box so it rides the first title line; gap to title `s2` (8). Glyph `ink.secondary`; with `groupTitle` it is `ink.primary` (light `#121524` / dark `#F0F2F6`). Title uses even leading. A changed glyph cross-fades in place (120 ms `easeOut`). |

Row modifiers:

| Modifier | Effect |
|---|---|
| `quietTitle` | Title `body` 16/24 · 400 instead of `label` 16/24 · 500. |
| `groupTitle` | Keeps `label` title; bare icon takes `ink.primary`. Exclusive with `quietTitle`. |
| `nested` | Start padding becomes `gutter + 18 + s2` = gutter + 26 so the title aligns under a bare-icon parent's title; title ink steps down to `ink.secondary`. Tap target, tint and divider stay full width. |
| `rail` (requires `nested`) | 1 px line, `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`), centered on the parent glyph: start offset `gutter + 9 - 0.5`, top 0, bottom 0 of the row (outside the content padding). On the `last` child it is only the top half of the row. It runs through the hairline to meet the next row's rail. |
| `contained` | Gutter 0 (container owns the inset). |
| `last` / `showDivider:false` | Suppress the bottom hairline. |
| `titleMatch` | Every case-insensitive occurrence of the (trimmed) match string inside the title is coloured `brand.primary`; family, size, weight, tracking unchanged. Null/blank/not found = plain title. Original casing preserved. |

## Sizes / Dimensions
Defaults: comfortable density.

| Item | Value |
|---|---|
| Min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Horizontal padding | `padScreen` (20; compact 16; spacious 24) each side; 0 when `contained` |
| Vertical padding | `s3` (12) top and bottom (counted as top inset by a preceding section header) |
| Leading well | 40 x 40 (`listRowWell`); gap to text `s3` (12) |
| Gap text column to right column | `s2` (8); right to trailing `s2` (8); to chevron `s2` (8) |
| Chevron | icon `chevron` 26 (no token), centred on the row and adds nothing to its height, `ink.quaternary` (light `#54565A` / dark `#9AA1AD`) |
| Hairline | 1 px, `hairlines.line` (light `#DCDFE9` / dark `#393D50`), full width, no inset. It sits below the row's surface, so rows repeat every row height plus 1; the press wash does not cover it |
| End value to line under it | 1 (`listRowLineGap`) |
| Subtitle gap | 1 (`listRowLineGap`) below title. With the 12 above and below, this is the one figure for every row with two lines (decision `row-two-line-metrics`) |
| `badge` gap | `s2` (8) below subtitle/title |
| `meta` gap | `s1` (4) below the last line above |
| `titleBadge` | Wrap, `s2` (8) horizontal gap after title; wrapped chip drops under the title with `s1` (4) run gap; vertically centered |

## Typography and ink
| Part | Role | Ink |
|---|---|---|
| Title | `label` 16/24 · 500 (`quietTitle`: `body` 16/24 · 400) | `ink.primary` (nested: `ink.secondary`) |
| Subtitle | `bodySmall` 14/20 · 400 | `ink.secondary` |
| Meta | `bodySmall` 14/20 · 400 | `ink.secondary` |
| `right` / `rightValue` | `label` 16/24 · 500, tabular digits | `ink.primary` |
| `rightSub` | `bodySmall` 14/20 · 400 | `ink.secondary` |

"Tabular digits" = tabular figures on digit runs only; punctuation keeps natural width.

## States
| State | Visual |
|---|---|
| Default | As above. |
| Pressed (only with `onTap`) | Full-bleed (no radius) 6% wash of `ink.primary` over the whole row (excl. divider), fades in/out 120 ms `easeOut`; selection haptic on touch-down. Drag-off cancels. No scale. |
| Focused (keyboard, only with `onTap`) | The ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); the row stands full width. Enter or Space activates it. |
| Disabled / loading | None defined. |
| `reserveChevronSpace` with `showChevron:false` | Chevron invisible but its 26 + `s2` space stays reserved so content does not shift. |

## Layout & behaviour
- Text column fills remaining width (`Expanded`), vertically centered; right column and trailing are intrinsic width; right column aligned to end, text end-aligned.
- Title wraps freely unless `titleMaxLines` (then ellipsis). Subtitle/meta wrap.
- Large text: when text scale >= 1.5 (`rowStackTextScale`) the right column and trailing move under the text column (stacked, start-aligned, `listRowLineGap` (1) above, wrap gap `s2`/1) so nothing is squeezed.
- Chevron appears only when `onTap != null && showChevron` (or reserved). Keep chevron for drill-down; hide only for rows that replace the current workspace object (side panels).
- `right` and `rightValue` are mutually exclusive. `rightValue` + `rightFormatter` animates numerically.
- Logical start/end (mirrors in RTL); border, rail and padding are directional.
- Divider is part of the row: omit on the last row via `last`.

## Motion
- Press wash: 120 ms (`durFast`), cubic-bezier(0.2, 0.7, 0.2, 1.0) (`easeOut`); duration 0 with reduced motion.
- `rightValue` change: number tweens 280 ms, cubic-bezier(0, 0, 0.2, 1) (`decelerate`) from the current displayed value; no tween when `tweenRight:false` or reduced motion.
- Bare-icon glyph swap: cross-fade 120 ms `easeOut` (0 with reduced motion).

## Accessibility
- Tappable: single button node, label `semanticLabel ?? title`; child semantics excluded, so include any `titleBadge`/`subtitle` meaning in `semanticLabel`. Tap target is the full row (>= `rowH`, so >= 48 at all densities).
- Non-tappable: one container node for a screen reader; its text is read as written.
- `titleMatch` emphasis is presentational only.
- A row has no mark for "the current one" (decision `list-row-current`). Say it in the label where it matters.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `title` | String | required | Primary label |
| `titleMatch` | String? | null | Substring emphasised in brand ink |
| `titleBadge` | Widget? | null | Chip after title, wraps under it |
| `badge` | Widget? | null | Chip on its own line under subtitle/title |
| `subtitle`, `meta` | String? | null | Second and third text tiers |
| `dateBlock` | AuraDateBlock? | null | Leading date well |
| `image` | ImageProvider? | null | Circular leading image |
| `svgAsset` | String? | null | Monochrome SVG in tile |
| `icon` | AuraIconName? | null | Line icon in tile (or bare) |
| `iconBg` | Color? | `surface2` | Tile fill for icon/SVG; ignored with `image` |
| `bareIcon` | bool | false | Tile-less icon, compact gap |
| `nested` | bool | false | Align under a bare-icon parent |
| `rail` | bool | false | Guide line (needs `nested`) |
| `right` | String? | null | End value (exclusive with `rightValue`) |
| `rightValue` | num? | null | Animated numeric end value |
| `rightFormatter` | AuraNumberFormatter? (`String Function(num)`) | default number format | Formats `rightValue` |
| `tweenRight` | bool | true | Animate `rightValue` changes |
| `rightSub` | String? | null | Line under the end value |
| `trailing` | Widget? | null | End-pinned chip/affordance |
| `onTap` | VoidCallback? | null | Makes row tappable, shows chevron |
| `semanticLabel` | String? | title | Spoken label when tappable |
| `showChevron` | bool | true | Chevron on tappable rows |
| `reserveChevronSpace` | bool | false | Keep hidden chevron's space |
| `titleMaxLines` | int? (>0) | null | Title line cap with ellipsis |
| `quietTitle` | bool | false | Body-weight title |
| `groupTitle` | bool | false | Group (folder) row |
| `contained` | bool | false | No own gutter |
| `last` | bool | false | No bottom hairline |
| `showDivider` | bool | true | Hairline independent of position |

Asserts: `right` xor `rightValue`; `titleMaxLines > 0`; not both `quietTitle` and `groupTitle`; `rail` requires `nested`. Arbitrary widgets are not accepted in the leading slot.

## Content guidelines
- Title is the one primary fact; subtitle qualifies it; `meta` is supplementary provenance only.
- Use `titleBadge` for a status qualifying the row's fact; `badge` for a chip that always sits on its own line; `trailing` for an end-side cue ("PDF", "NEW").
- `quietTitle` only for dense navigation indexes where all rows are peers.

## Example
```dart
AuraListRow(
  icon: AuraIconName.bank,
  title: 'Direct deposit',
  subtitle: 'Checking ••4821',
  right: r'$3,737.00',
  rightSub: 'May 12',
  onTap: openDeposit,
)
```

## Reconciliation notes
- `meta` is `ink.secondary` (an earlier description says Micro and `ink.quaternary`); a bare icon is `ink.secondary` (an earlier description says `ink.tertiary`); `titleMatch` recolours every occurrence in brand ink (an earlier description says a weight step). These win.

## Related
[AuraDefinitionRow](definition-row.md) · [AuraList](list.md) · [AuraTimeline](timeline.md) · [Color](../../foundations/color.md) · [Typography](../../foundations/typography.md) · [Spacing](../../foundations/spacing-and-layout.md)
