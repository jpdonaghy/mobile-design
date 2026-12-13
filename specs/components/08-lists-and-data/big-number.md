---
id: big-number
kind: component
family: lists-and-data
name: "AuraBigNumber"
summary: "The big headline number on a dashboard, with its label, change and date note."
status: built
size: L
logic: true
deps: [value-primitives, kicker, icon]
---
# AuraBigNumber

> The big headline number on a dashboard, with its label, change and date note.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Inset |

## Purpose
The large figure at the top of a dashboard. It shows a label, the value, how the value changed and a note below. You say whether up is good (a gain) or bad (a cost), and the change turns green or red to match.

**Use when**
- A dashboard needs one main number that people see first.
- Up is good or bad, and the change should show it in colour.

**Don't use when**
- You show several small figures together. Use [Stat](stat.md).
- The main value is a time, a span, a status or an empty value. Use [Big value](big-value.md).

## Anatomy
Top to bottom, start-aligned column:
1. Kicker row (optional): kicker text (expands) + optional top-right percent pill. Bottom padding `s2` 8.
2. Hero value (currency, percent, or plain).
3. Delta/percent line (gap `s2` 8 above): sparkline glyph, delta text, inline percent with eyebrow.
4. Trail line (gap `s2` 8 above).

Part ids, back to front: `kicker`, `percent-pill`, `sign`, `symbol`, `figure`, `decimals`, `sparkline`, `delta`, `eyebrow`, `percent`, `trail-line`.

## Variants
Value by `unit`:

| `unit` | Visual |
|---|---|
| `currency` (default) | `BigCurrency`: integer part `heroFigure` 40/44 · 700 (-2%) `ink.primary` (light `#121524` / dark `#F0F2F6`); currency symbol and decimal part `heroUnit` 20/24 · 500 `ink.secondary` (light `#26293D` / dark `#DCDFE9`). Symbol top-offset 10% of figure size (4), decimals top-offset 5% (2); 2 gap between symbol and integer at size 40, scaled with `size`; symbol on the locale's side (prefix or suffix). Negative amount: leading "−" in figure style, `ink.secondary`. Shrinks to fit width (scale-down only, start-aligned), never scales up. Optional `size` scales the figure and unit proportionally (`size / 40`). |
| `currencyKind: delta` | Whole figure coloured by sign (positive `positive.color` light `#026035` / dark `#8BD5AD`; negative `negative.color` light `#820500` / dark `#FFABA6`; zero `ink.primary`) and a leading plus/minus icon (size 45% of figure = 18, top offset 18% = 7.2, end gap `s1` 4) replaces the minus glyph. |
| `percent` | Row: `value` in `heroFigure` 40/44 · 700 `ink.primary` + "%" in `heroUnit` 20/24 · 500 `ink.secondary`, top padding 18 at text scale 1, scaled with the figure's drawn size (superscript-like), cross-axis start. |
| `plain` | `display` 40/44 · 700 `ink.primary`. |

Delta polarity: `deltaPos` null = delta text `ink.secondary` (light `#26293D` / dark `#DCDFE9`). Otherwise reads positive when (`gain` and up) or (`cost` and down) -> `positive.color`, else `negative.color`.

Percent placement (`pct` via `AuraPercent`, kind default `delta`, metric from `metric`):

| `pctPlacement` | Visual |
|---|---|
| `inline` (default) | Right of the delta (gap `s3` 12): optional eyebrow `AuraKicker` muted (kicker 14/20 · 500, `ink.secondary`) + 6 gap + inline percent (`metadata` 12/16 · 500 role at 12, tabular, coloured by polarity; flat (<= 0.1) shows "0%" `ink.tertiary`) |
| `topRight` | Pill in the kicker row: size lg (16 font), padding horizontal `s2` 8 / vertical 2, pill radius, background `positive.soft` (light `#DFF6EB` / dark `#102A22`) or `negative.soft` (light `#FFE5E7` / dark `#351B22`), `surface2` when flat. Without a `kicker` the pill sits at the end of a spacer row. |

Delta line parts: synthetic sparkline glyph (shown if `deltaSparkline` && `deltaPos != null`): 20 x 10 (`s5` x `s2 + 2`), 5-point polyline (ascending `2,3,2,4,5`; descending `5,4,5,3,2`), stroke 1.5 round caps/joins, coloured like the delta, gap 6 (`s1 + 2`) to text. Delta text: body role at font size 12 (line-height ratio 1.5 -> 18), delta colour, flexible.

Trail: `note` 14/20 · 400 `ink.secondary`.

## States
| State | Visual |
|---|---|
| Default | As above |
| `obfuscated` | Value replaced with X-masked digits (format of 1111.11 with digits -> X); no sign/delta colouring; `delta` and `pct` lines (and top-right pill) suppressed; `trail` kept; no value tween |
| Value change | Currency value tweens in place (see Motion) |
| Loading / error | None defined |

## Layout & behaviour
- Kicker column fills the row; do not pass a `kicker` when a headline or section header above already frames the number.
- Delta text flexible (wraps/ellipsis by parent); sparkline, pct fixed-size.
- The delta line wraps: when the delta and the inline percent do not fit on one line, the percent moves below the delta. Gap between runs `s1` 4.
- Currency formatting is locale-correct from `currencyCode` (ISO 4217); percent/plain values are caller-formatted strings.
- Logical start alignment; RTL mirrors. Only the number's place on the line mirrors, never the order of its pieces: digits run left to right and `%` stays after the number. The sparkline mirrors.

## Motion
- Currency value change: numeric tween 280 ms, `decelerate` cubic-bezier(0, 0, 0.2, 1), from the currently displayed value; off with `tween:false`, `obfuscated`, or reduced motion.

## Accessibility
- One merged node (children excluded). Label = `kicker, value, delta, pct, trail` joined by ", ": value spoken as currency (simple currency format) / `"<value>%"` / plain; `pct` as abs value with one decimal if < 10 else integer + "%". Obfuscated: `obfuscatedSemanticLabel` only (required then).
- Colour never the only signal: delta text should carry sign words.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `kicker` | String? | null | Label above |
| `value` | String | `''` | Pre-formatted value for `percent`/`plain` (required then) |
| `currencyValue` | num? | null | Raw amount (required for `currency`) |
| `currencyCode` | String? | null | ISO 4217 (required for `currency`) |
| `currencyKind` | AuraBigCurrencyKind (`amount`, `delta`) | `amount` | Signed-change treatment |
| `tween` | bool | true | Animate currency changes |
| `unit` | AuraBigNumberUnit (`currency`, `percent`, `plain`) | `currency` | Value type |
| `size` | double? | null (40) | Currency figure size |
| `metric` | AuraBigNumberMetric (`gain`, `cost`) | `gain` | Delta polarity |
| `delta` | String? | null | Caller-formatted delta text |
| `deltaPos` | bool? | null | Arithmetic sign of the delta |
| `deltaSparkline` | bool | true | Show glyph |
| `pct` | double? | null | Percent figure |
| `pctEyebrow` | String? | null | Label beside inline percent |
| `pctKind` | AuraPercentKind? | `delta` | Percent kind (`delta`, `composition`, `warning`, `progress`) |
| `pctPlacement` | AuraBigNumberPctPlacement (`inline`, `topRight`) | `inline` | Percent placement |
| `trail` | String? | null | Trailing caption |
| `obfuscated` | bool | false | Mask amount |
| `obfuscatedSemanticLabel` | String? | null | Required when `obfuscated` |

## Content guidelines
Delta strings are caller-formatted ("$184.25 from last pay"). Use `metric: cost` for taxes/expenses. Trail is metadata ("May 12 deposit"), not a magnitude.

## Example
```dart
AuraBigNumber(
  kicker: 'Take-home pay',
  currencyValue: 3737.00,
  currencyCode: 'USD',
  delta: r'$184.25 from last pay',
  deltaPos: true,
  pct: 5.2,
  pctEyebrow: 'vs LAST PERIOD',
  trail: 'May 12 deposit',
)
```

## Related
[AuraBigValue](big-value.md) · [AuraStat](stat.md) · [Typography](../../foundations/typography.md)
