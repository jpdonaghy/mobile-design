---
id: value-primitives
kind: primitive
family: primitives
name: "Value primitives (AuraTweenNumber, AuraSemanticValue, AuraPercent, AuraDateRangeFormat)"
summary: "Helpers for showing values. A counting number, a spoken fact, a coloured percent, date ranges."
status: built
size: M
logic: true
deps: []
---
# Value primitives (AuraTweenNumber, AuraSemanticValue, AuraPercent, AuraDateRangeFormat)

> Helpers for showing values. A counting number, a spoken fact, a coloured percent, date ranges.

| | |
|---|---|
| Category | Primitives (atoms and formatting) |
| Tier | Atom · Inset |

## Tabular figures (shared by all)
Numerals that change or align use tabular (fixed-width) digits. Implementation detail (`AuraTypography.tabularSpan(text, style)`, an extension on `AuraTypography`, exported with the value primitives): if the style requests tabular figures, **only digit runs (`[0-9]+`) get the tabular feature**; all other characters (letters, spaces, punctuation, currency signs) use proportional figures, because the font's tabular feature also widens the space and would gap the words of a mixed string. Runs made only of bidi marks (U+200E, U+200F, U+2066 to U+2069) get zero letter spacing, whether or not the style is tabular. A text with no digits is drawn proportional. On platforms: enable tabular numerals only for digit runs (CSS `font-variant-numeric: tabular-nums` applied to spans around digits).

---

## AuraTweenNumber

> A reduced-motion-aware tabular numeral that tweens between live values.

### Anatomy
1. Number (`number`): the text.

Part ids: `number`.

### Behaviour
- First value renders immediately (no animation).
- A new `value` tweens from the **currently displayed** (mid-tween) value to the new one: `shown = from + (to - from) * decelerate(t)`, `t` linear 0 to 1 over `motion.compositionValueTween` = **280 ms**, `decelerate` = `cubic-bezier(0, 0, 0.2, 1)`. A change during a tween restarts from the current shown value.
- No tween (snaps to the new value) when `tween: false` or when the platform requests reduced motion.
- Each frame the interpolated double is passed to `formatter` and drawn as one tabular span. Tabular figures are added to the caller's style. The default formatter prints an integer when the value is whole (`12`), else the plain double string; frames between print with the target's decimal places; money, percent and unit formatting belongs in the caller's `formatter`.
- `textAlign` and `semanticLabel` pass through to the text (a semantic label replaces the animating digits for assistive tech).
- The style is the caller's (`style`, default empty); the component adds no colour, size or padding of its own.

### API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `value` | num | required | Target value |
| `formatter` | `AuraNumberFormatter` (`String Function(num)`) | whole ? int : double string | Formats each frame |
| `style` | TextStyle? | none | Type style |
| `textAlign` | TextAlign? | null | Alignment |
| `semanticLabel` | String? | null | Spoken label |
| `tween` | bool | true | Animate changes |

### Used by
`AuraStat` ([../08-lists-and-data/stat.md](../08-lists-and-data/stat.md); `numericValue`, style `figure`), `AuraListRow` ([../08-lists-and-data/list-row.md](../08-lists-and-data/list-row.md); right value, `label` tabular, end-aligned), `AuraCompositionBar` (segment values, end-aligned).

---

## AuraSemanticValue

> A preformatted fact with distinct visible, spoken and bidi-safe forms. Data only (no widget, no styling).

| Field | Type | Meaning |
|---|---|---|
| `visibleText` | String | What is drawn (already localised) |
| `spokenText` | String | What assistive tech reads (already localised) |
| `direction` | `contextual` / `isolated` | Whether it takes part in the surrounding bidi context |
| `kind` | `temporal` / `status` / `absence` | Semantic role (a clock/date/duration/range; a status; an absence marker such as "none") |
| `isolatedTextDirection` | TextDirection? | Only with `isolated`: forces LTR or RTL; null = first-strong |

`direction` and `kind` are required; there are no defaults.

Derived `displayText`:
- `contextual`: `visibleText` unchanged.
- `isolated`: `<isolate-open> visibleText U+2069`, with open = `U+2066` (LTR isolate) for `ltr`, `U+2067` (RTL isolate) for `rtl`, `U+2068` (first-strong isolate) when `isolatedTextDirection` is null.
- Isolate clocks, dates, durations, ranges and absence markers whose internal order must survive surrounding text. Constructor asserts `isolatedTextDirection` is set only with `isolated`.
- Callers localise both strings; the screen draws `displayText` and exposes `spokenText` as the semantic label.

### Used by
`AuraBigValue` ([../08-lists-and-data/big-value.md](../08-lists-and-data/big-value.md); its `value`), `AuraTimeline` ([../08-lists-and-data/timeline.md](../08-lists-and-data/timeline.md); `semanticSubtitle`, `semanticMetadata`, `semanticValue`).

---

## AuraPercent

> A semantically typed percentage: formatted, sign-aware, coloured by meaning.

### Parameters
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `value` | double | required | Percent as written (`11.65` = 11.65%) |
| `kind` | `delta` / `composition` / `warning` / `progress` | `delta` | Colour stop |
| `metric` | `gain` / `cost` | `gain` | Polarity for `delta`; `cost` flips good/bad |
| `size` | `sm` / `md` / `lg` | `md` | Font size 10 / 12 / 16 |
| `shape` | `inline` / `pill` | `inline` | Plain text or filled chip |
| `flatThreshold` | double | 0.1 | `abs(value) <= this` reads as flat |
| `multiplierThreshold` | double | 100 | `abs(value) >= this` switches to times-notation |
| `showSign` | bool? | `true` for `delta`, else `false` | Show `+` on positives |

### Anatomy
1. Container (`container`): the filled chip, `pill` shape only.
2. Label (`label`): the text.

Part ids, back to front: `container`, `label`.

### Formatting algorithm
```
if abs(value) <= flatThreshold:  text = "0%"                     // never signed
sign = value < 0 ? "−" (U+2212 true minus, never hyphen)
       : (showSign ?? kind == delta) ? "+" : ""
if abs(value) >= multiplierThreshold:
    m = abs(value) / 100
    text = sign + (m < 10 ? m.toFixed(1) : m.toFixed(0)) + "×"   // 245 -> "+2.5×"
else:
    a = abs(value)
    text = sign + (a < 10 ? a.toFixed(1) : a.toFixed(0)) + "%"
```
Examples: `11.65` delta -> `+12%`; `-3.456` -> `−3.5%`; `0.05` -> `0%`; `245` -> `+2.5×`; `-1200` -> `−12×`; composition `42.4` -> `42%`; `7.25` composition -> `7.3%` (toFixed rounding).

### Colour (palette cool)
`readsNegative` (delta only) = `metric gain ? value < 0 : value > 0`.

| Case | Text colour | Pill fill |
|---|---|---|
| Flat | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) |
| delta, good | `positive.color` (light `#026035` / dark `#8BD5AD`) | `positive.soft` (light `#DFF6EB` / dark `#102A22`) |
| delta, bad | `negative.color` (light `#820500` / dark `#FFABA6`) | `negative.soft` (light `#FFE5E7` / dark `#351B22`) |
| composition | `ink.primary` (light `#121524` / dark `#F0F2F6`) | `surfaces.surface2` |
| warning | `warning.color` (light `#772900` / dark `#FFC17B`) | `warning.soft` (light `#FCECDB` / dark `#332319`) |
| progress | `brand.primary` (light `#121524` / dark `#F0F2F6`) | `brand.soft` (light `#F0F2F6` / dark `#26293D`) |

Meaning is carried by the sign character and the label, not colour alone.

### Dimensions
| Item | Value |
|---|---|
| Type | `metadata` role (400 weight, tabular digits) at the size override: sm 10, md 12, lg 16; line-height ratio is the role's 16/12 (so sm about 13.3, md 16, lg about 21.3) |
| Pill padding | horizontal `s2` 8, vertical 2 |
| Pill radius | `radius.pill` 999 |
| Inline | text only, no padding |

### Accessibility
The visible text is hidden from assistive tech; one spoken label replaces it: `−` becomes "negative ", `+` becomes "positive ", `%` becomes " percent", `×` becomes " times" (e.g. "positive 12 percent", "negative 3.5 percent", "positive 2.5 times"). Flat reads "0 percent".

### Used by
`AuraBigNumber` ([../08-lists-and-data/big-number.md](../08-lists-and-data/big-number.md)): inline after the delta at the default size `md`, or as a `pill` at size `lg` in the top-end placement. Rounds; for exact decimals format the number yourself.

---

## AuraDateRangeFormat

> Locale-aware presentation of exact calendar ranges. It only formats the endpoints given; it never derives, sorts or normalises them. `start` after `end` is an error (`start must not be after end`).

### `compactVisible(start, end, {locale, isolateEndpoints = false, includeYearWithinSameYear = true})`
Removes repeated components. The separator is a spaced en dash: `" – "`. Patterns come from the locale's abbreviated-month date format (`yMMMd`), e.g. en-US `MMM d, y`.

| Case (en-US) | Result |
|---|---|
| Same day | `Oct 1, 2026` |
| Same month and year | `Oct 1 – 5, 2026` |
| Same year, different month | `Oct 30 – Nov 3, 2026` |
| Different year | `Dec 30, 2026 – Jan 3, 2027` |
| `includeYearWithinSameYear: false`, same day | `Oct 1` |
| same, same month | `Oct 1 – 5` |
| same, different month | `Oct 30 – Nov 3` |
| `includeYearWithinSameYear: false`, different year | as the full rows above (the year is needed) |

Locale ordering (from the position of `y`, `M`, `d` in the pattern):
- Month before day (en-US): same-month range = `monthDay(start) – day(end)<year suffix>`; the year suffix is whatever follows month-day in the formatted end date (`, 2026`).
- Day before month, year last (en-GB `d MMM y`): same month `1 – 5 Oct 2026`; same year `30 Oct – 3 Nov 2026`; (no year: `1 – 5 Oct`, `30 Oct – 3 Nov`).
- Year first (e.g. ja, zh `y年M月d日`): same month `2026年10月1日 – 5日`; same year `2026年10月30日 – 11月3日`; (no year: `10月1日 – 5日`, `10月30日 – 11月3日`).
- `isolateEndpoints: true` wraps each endpoint in U+2068 ... U+2069 so a mixed-direction endpoint keeps its order.

### `fullSpoken(start, end, {rangeSeparator, locale, isolateEndpoints = true})`
Uses the full format `yMMMMEEEEd` (en-US `Thursday, October 1, 2026`); same day returns one endpoint; otherwise `"<start> <rangeSeparator> <end>"`, e.g. with separator `to`: `Thursday, October 1, 2026 to Monday, October 5, 2026`. `rangeSeparator` is localised by the caller and must not be blank (error). Endpoints are isolated by default.

`locale` is a required `Locale`. The order of `start` and `end` is checked on calendar dates, so an earlier hour on the same day is fine. A blank separator, or `start` after `end`, throws `ArgumentError`.

### Used by
App code formats its visible and spoken ranges with it; no Aura widget calls it directly.

## Related
- [../../foundations/typography.md](../../foundations/typography.md), [../../foundations/color.md](../../foundations/color.md)
