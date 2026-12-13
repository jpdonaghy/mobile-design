---
id: definition-row
kind: component
family: lists-and-data
name: "AuraDefinitionRow"
summary: "One fact about a record: a name on the left and its value on the right."
status: built
size: M
logic: false
deps: [icon, pressable, section-header-scope]
---
# AuraDefinitionRow

> One fact about a record: a name on the left and its value on the right.

| | |
|---|---|
| Category | Lists and data |
| Tier | Atom · Inset (self-gutters; place full-bleed in groups) |

## Purpose
A row that pairs a name with its value, with a thin line below. Amounts line up digit for digit. Give the row a tap action and it shows an arrow at the end and the whole row is tappable. A row with no tap action never shows an arrow.

**Use when**
- A sheet lists facts about one record. Rows people can change are tappable.
- A detail card lists names and values.
- A statement or ledger shows summary lines with amounts.

**Don't use when**
- The row needs a leading icon or is one record among many. Use [List row](list-row.md).
- You want a label above a figure. Use [Stat](stat.md).

## Anatomy
1. Term (start, up to 2 lines).
2. Value block (end): value, optional `trailing` figure, optional `sub` line.
3. Chevron (only with `onTap`).
4. Bottom hairline (full-bleed or inset).

Part ids, back to front: `hairline`, `term`, `value`, `trailing`, `sub`, `chevron`, `focus-ring`.

## Variants
| Axis | Value | Visual |
|---|---|---|
| `format` | `text` | value `label` 16/24 · 500 |
| | `amount` | same role, tabular digits; value never truncates (wraps, no line cap, no ellipsis) |
| `valueTone` | `neutral` | `ink.primary` (light `#121524` / dark `#F0F2F6`) |
| | `positive` | `positive.color` (light `#026035` / dark `#8BD5AD`) |
| | `negative` | `negative.color` (light `#820500` / dark `#FFABA6`) |
| `emphasized` | true | Term becomes `emphasis` 16/24 · 500 `ink.primary` (default: `pairLabel` 16/24 · 400 `ink.secondary` light `#26293D` / dark `#DCDFE9`). Geometry unchanged. |
| `valueDirection` / `trailingDirection` | `isolated` | Text wrapped in U+2068 ... U+2069 (first-strong isolate) so dates, ranges, times keep order in RTL. `contextual` = as is. |

Colour is never the only sign signal: callers keep a true minus (U+2212) on negatives.

## Sizes / Dimensions
Comfortable density.

| Item | Value |
|---|---|
| Min height | `rowH` 56 (compact 48; spacious 64) |
| Padding | horizontal `padScreen` 20 (0 if `contained`); vertical `s3` 12 |
| Term to value gap | `s2` 8 |
| Value max width | 70% of the padded row width (`definitionRowValueMaxWidthFraction` 0.7) |
| Value to `trailing` gap | `s3` 12 |
| `sub` gap | `s1/4` = 1 below value |
| Chevron | `chevron` icon 26 (takes one text line, 24, in layout, so every density keeps `rowH`), `ink.quaternary` (light `#54565A` / dark `#9AA1AD`), gap `s2` 8 |
| Hairline | 1 px `hairlines.line` (light `#DCDFE9` / dark `#393D50`); full width, or with `insetDivider` padded by `padScreen` each side (0 if `contained`); omitted when `last`. Drawn over the bottom edge of the row, so it adds no height |

## Typography and ink
| Part | Role | Ink |
|---|---|---|
| Term | `pairLabel` 16/24 · 400 (emphasized: `emphasis` 16/24 · 500) | `ink.secondary` (emphasized: `ink.primary`) |
| Value | `label` 16/24 · 500 | by `valueTone` |
| `trailing` | `metadata` 12/16 · 400, tabular | `ink.primary` |
| `sub` | `bodySmall` 14/20 · 400 | `ink.secondary` |

## States
| State | Visual |
|---|---|
| Static (no `onTap`/`onLongPress`) | Inert: no chevron, no press, not a button. Read as a labelled container with its children excluded. |
| Pressable | Full-bleed 6% `ink.primary` wash over the row (120 ms, `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)); selection haptic. |
| Focused (keyboard, only with `onTap`) | The ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); the row stands full width. Enter or Space activates it. |
| `onLongPress` only | Pressable but no chevron (chevron iff `onTap`). |
| Disabled/loading/error | None defined. |

## Layout & behaviour
- Term takes the width the value leaves (the only flexible child); value hugs its content, end-aligned, capped at 70%. Term wraps to 2 lines then ellipsizes.
- Value: single line with ellipsis for `text` unless `wrapValue`; `amount` and `wrapValue` wrap/never clip.
- Text scale >= 1.5 (`rowStackTextScale`): stacked layout; term (unlimited lines), `s1` gap, then value block, all start-aligned; chevron stays at the end.
- Logical start/end (RTL mirrors). Counted as `s3` top inset by a preceding section header.

## Motion
Press wash only (above); no wash animation with reduced motion.

## Accessibility
- Whole row merged into one node: label = `semanticLabel` ?? `term, value, sub, trailing` joined by ", " (uses `valueSemanticLabel` / `trailingSemanticLabel` when given). Children excluded.
- With a handler: button; no min-tap enforcement beyond row height (>= 48).
- Value text carries its own spoken label via `valueSemanticLabel` (e.g. durations).

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `term` | String | required | Leading label |
| `value` | String | required | Trailing value |
| `sub` | String? | null | Qualifier under the value |
| `format` | AuraDefinitionRowFormat (`text`, `amount`) | `text` | Value typesetting |
| `valueTone` | AuraDefinitionRowValueTone (`neutral`, `positive`, `negative`) | `neutral` | Value colour |
| `valueDirection` | AuraDefinitionRowDirection (`contextual`, `isolated`) | `contextual` | Bidi isolation of value |
| `valueSemanticLabel` | String? | value | Spoken value |
| `trailing` | String? | null | Compact figure after the value |
| `trailingSemanticLabel` | String? | trailing | Spoken trailing |
| `trailingDirection` | AuraDefinitionRowDirection | `contextual` | Bidi isolation of trailing |
| `wrapValue` | bool | false | Allow value to wrap |
| `semanticLabel` | String? | folded | Override announcement |
| `insetDivider` | bool | false | Inset hairline to the gutter |
| `contained` | bool | false | No own gutter |
| `emphasized` | bool | false | Promote (total) row |
| `onTap` | VoidCallback? | null | Tap + chevron |
| `onLongPress` | VoidCallback? | null | Long press (no chevron) |
| `last` | bool | false | No hairline |

## Content guidelines
- Keep terms short; a term that routinely needs two lines is the wrong label.
- Use `amount` for money/quantities, with true minus on negatives plus `valueTone`.
- `sub` is a one-line qualifier ("through Jul 31"), never a continuation of the value.

## Example
```dart
AuraDefinitionRow(
  term: 'Net YTD',
  value: r'$28,399.80',
  sub: 'through Jul 31',
  format: AuraDefinitionRowFormat.amount,
)
```

## Related
[AuraListRow](list-row.md) · [AuraStat](stat.md) · [AuraTable](table.md) · [Color](../../foundations/color.md) · [Typography](../../foundations/typography.md)
