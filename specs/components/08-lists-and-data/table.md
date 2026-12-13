---
id: table
kind: component
family: lists-and-data
name: "AuraTable"
summary: "A table that runs edge to edge, with aligned columns and even-width digits."
status: built
size: S
logic: false
deps: []
---
# AuraTable

> A table that runs edge to edge, with aligned columns and even-width digits.

| | |
|---|---|
| Category | Lists and data |
| Tier | Data · Full-bleed |

## Purpose
A table that runs the full width of the screen. Thin lines cross the whole width and the text sits inside the side margin. It has no card, shadow, border or rounded corner. Type and space show the order.

**Use when**
- You show records with number columns that must line up, such as deposits or earnings.

**Don't use when**
- You show a single name and value pair. Use [Definition row](definition-row.md).
- The content is free-form. Use [List row](list-row.md).

## Anatomy
1. Header row: column labels.
2. 1 px hairline under the header.
3. Body rows, a 1 px hairline between consecutive rows.
4. Optional total row: heavier rule above, canvas fill, then a closing 1 px hairline (`closing-hairline`).

Part ids, back to front: `header-row`, `header-hairline`, `body-row`, `row-hairline`, `total-rule`, `total-row`, `closing-hairline`.

## Variants
| Variant | Visual |
|---|---|
| Default | Body rows min height `rowH`, vertical padding `s3` |
| `dense: true` | No min height, vertical padding `s2` (header and body) |
| `total` | Summary row appended |
| Column `mono: true` | Body cells `labelSmall` 14/20 · 500 `ink.primary`, tabular digits (for numbers) |
| Column default | Body cells `labelSmall` 14/20 · 500 `ink.secondary` |
| Column `align` | `start` (default), `end`, `center`; use `end` + `mono` for numbers |

## Sizes / Dimensions
Comfortable density.

| Item | Value |
|---|---|
| Row horizontal padding | `padScreen` 20 (compact 16; spacious 24) |
| Row vertical padding | `s3` 12 (dense `s2` 8) |
| Body row min height | `rowH` 56 (compact 48; spacious 64); none when dense |
| Header row | `kicker` role (14/20 · 500, text as written), padding as above, no min height, no line above it |
| Columns | all columns share the row width equally (equal flex); content aligned inside the cell |
| Hairline | 1 px `hairlines.line` (light `#DCDFE9` / dark `#393D50`), full width |
| Total rule | 1.5 px `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`) |
| Total fill | `surfaces.canvas` (light `#F0F2F6` / dark `#191B24`) |

## Typography and ink
| Part | Role | Ink |
|---|---|---|
| Header label | `kicker` 14/20 · 500 (not uppercase) | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |
| Body cell | `labelSmall` 14/20 · 500 | `ink.secondary` (light `#26293D` / dark `#DCDFE9`); `mono`: `ink.primary` |
| Total cell | `labelSmall` 14/20 · 500 | `ink.primary` (light `#121524` / dark `#F0F2F6`) for all columns; emphasis comes from rule, fill and ink, not weight; cells of a `mono` column use tabular digits |

## States
Static display only: no hover, press, selection or sorting. Missing cell key renders empty.

## Layout & behaviour
- Rows are `Map<String,String>` keyed by column key; the same keying applies to `total`.
- Cell text wraps within its column (no ellipsis); alignment mirrors in RTL (`start`/`end` are logical).
- No top hairline above the header and no closing hairline when `total` is absent.
- The hairline under the header is always drawn, also with no rows. A hairline falls only between consecutive body rows, never after the last one. When `total` follows, the total rule comes directly after the last row, or after the header hairline when there are no rows.
- Composes edge-to-edge inside a screen; do not inset.

## Motion
None.

## Accessibility
No semantics added beyond text; each cell reads as plain text. Provide meaningful header labels; avoid relying on column position alone.

## API
`AuraTable`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `columns` | List<AuraTableColumn> | required | Column descriptors |
| `rows` | List<Map<String,String>> | required | Records |
| `dense` | bool | false | Compact ledger |
| `total` | Map<String,String>? | null | Summary row |

`AuraTableColumn` — `key` String (required), `label` String (required), `align` AuraTableAlign (`start` | `end` | `center`, default `start`), `mono` bool (false).

## Content guidelines
Numeric columns: `align: end`, `mono: true`. Pre-format all values (currency, dates). Use `total` only for ledgers that sum.

## Example
```dart
AuraTable(
  columns: [
    AuraTableColumn(key: 'date', label: 'Date'),
    AuraTableColumn(key: 'desc', label: 'Description'),
    AuraTableColumn(key: 'amt', label: 'Amount', align: AuraTableAlign.end, mono: true),
  ],
  rows: [{'date': 'May 12', 'desc': 'Direct deposit', 'amt': r'$3,737.00'}],
)
```

## Related
[AuraDefinitionRow](definition-row.md) · [AuraListRow](list-row.md) · [Typography](../../foundations/typography.md)
