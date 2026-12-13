---
id: badge
kind: component
family: chips-badges-avatars
name: "AuraBadge"
summary: "A small status pill that labels a row or value in one or two words."
status: built
size: M
logic: true
deps: [icon]
---
# AuraBadge

> A small status pill that labels a row or value in one or two words.

| | |
|---|---|
| Category | Chips, badges, avatars |
| Tier | Atom · Inset |

## Purpose
A small pill that shows a status or a short label. People cannot tap it. It has soft, solid and outline looks, a dot-only form, an optional icon and an optional pulsing live dot.

**Use when**
- A row or value needs a status, like success, warning, danger or info.
- Something is live. Turn on the dot and the pulse.
- You show a count. Counts over 9 read "9+".
- You show how many people reacted to a post.

**Don't use when**
- People should tap it. Use [Chip](chip.md).
- Solid badges would sit side by side. Keep to one solid badge per row.
- It needs a sentence, a date, an amount or more than 2 words.

## Anatomy
1. Pill container (radius `radius.pill` 999), fill and optional 1px border.
2. Leading status dot (optional, `dot: true`).
3. Leading icon (optional).
4. Label (`badge` type role), single line, ellipsised.

`variant: dot` renders only the dot (no pill, no label).

Part ids, back to front: `container`, `dot`, `icon`, `label`.

## Variants (colors, palette `cool`)
Tone pairs (`color` / `soft` / `softForeground`), light then dark:

| Tone | `color` | `soft` | `softForeground` |
|---|---|---|---|
| `success` | `positive.color` `#026035` / `#8BD5AD` | `positive.soft` `#DFF6EB` / `#102A22` | = color |
| `warning` | `warning.color` `#772900` / `#FFC17B` | `warning.soft` `#FCECDB` / `#332319` | = color |
| `danger` | `negative.color` `#820500` / `#FFABA6` | `negative.soft` `#FFE5E7` / `#351B22` | = color |
| `info` | `info.color` `#20219E` / `#A8BFFF` | `info.soft` `#EBEEFE` / `#1C2440` | = color |
| `neutral` (default) | `ink.secondary` `#26293D` / `#DCDFE9` | `neutral.soft` `#DCDFE9` / `#393D50` | `ink.secondary` |
| `brand` | `brand.primary` `#121524` / `#F0F2F6` | `brand.soft` `#F0F2F6` / `#26293D` | `brand.press` `#393D50` / `#C1C5D0` |
| `accent` | `brand.accent` `#334DC7` / `#A8BFFF` | `brand.accentSoft` `#EBEEFE` / `#1C2440` | `brand.accent` |

Variant mapping:

| Variant | Fill | Border | Label + icon |
|---|---|---|---|
| `soft` (default) | tone `soft` | none | tone `softForeground` |
| `solid` | tone `color` | none | `brand.ink` (`#F0F2F6` / `#121524`) |
| `outline` | none (transparent) | 1px tone `color` | tone `color` |
| `dot` | none | none | no label; dot filled tone `color` |

On a `solid` badge with `dot: true`, the dot takes the label colour (`brand.ink`), since a dot in tone `color` would vanish on the fill.

`AuraBadge.impressions` overrides two colors: the heart is `reaction.heart` (`#D21F4A` / `#FF6B8A`) and the fill is `surfaces.surface2` (`#F0F2F6` / `#26293D`), the bed the heart's contrast is stated on (color foundation). Its label is `ink.secondary`, as a neutral badge's.

## Sizes / Dimensions
Label type is always the `badge` role for every size (a larger badge keeps the same type size and gains padding only): 12 · 500, line height forced to 1 (12px line box), lining figures; tabular figures only when the label has no letters. Pill height = 12 + 2 × padY.

| Size | padX (start/end) | padY (top/bottom) | Pill height |
|---|---|---|---|
| `xs` | dot-only. A labeled `xs` promotes to `sm` metrics | | |
| `sm` (default) | `s2` (8) | `badgePadSmY` 3 | 18 |
| `md` | `badgePadMdX` 10 | `badgePadMdY` 5 | 22 |
| `lg` | `badgePadLgX` 12 | `badgePadLgY` 7 | 26 |

| Part | Value |
|---|---|
| Icon size | label size + `badgePadSmY` = 12 + 3 = 15. The icon is centred and does not add to the pill height; it may reach into the padding. |
| Gap icon → label | `s1` (4) |
| Gap dot → next element (in-pill dot) | `badgeGap` 5 |
| Border (outline) | 1px |

Dot sizes (the same dimension drives in-pill `dot` and `variant: dot`):

| Size | Dot diameter | Pulse box |
|---|---|---|
| `md` | `badgeDotLarge` 8 | `badgePulseExtentLarge` 16 |
| any other | `badgeDot` 6 | `badgePulseExtent` 12 |

A `dot` variant badge occupies the dot size, or the pulse box when a pulse runs. For an in-pill dot, the layout slot is the dot's diameter; the pulse ring paints past the slot and adds no width.

## States
| State | Visual |
|---|---|
| Default | Per variant. |
| Pulse (`pulse: true` and a dot is shown) | A 1px ring in the tone `color`, same size as the dot, centred in the pulse box, scales 1 → 2× while opacity goes 1 → 0, repeating, behind the solid dot. Pulse has no effect without a dot. |
| Pulse ends | The ring in flight finishes and fades, then the dot holds still. |
| Label changes | Old label cross-fades to the new one and the pill width eases to match; the dot's pulse is not restarted. |
| Reduced motion | No pulse (static dot), label swaps instantly. |
| Interactive states | None: badges are inert. |

## Layout & behaviour
- Row: [dot] [icon] [label], intrinsic width; label is flexible with single-line ellipsis.
- Padding is symmetric horizontal, so RTL needs no special handling; element order follows logical start.
- `AuraBadge.count`: label = the number, or `9+` when count > 9; negative counts are invalid.
- `AuraBadge.impressions`: heart icon (outline, or solid when `mine`) plus a locale-aware compact count at two significant digits: exact below 1,000 (`999`), then `1.2K`, `12K`, `123K`, `1.2M`; other locales' formats differ in length, so measure rather than assume width. Neutral tone, soft variant. Count must be >= 0.

## Motion
| What | Duration | Curve |
|---|---|---|
| Pulse ring | `badgePulse` 1600ms, repeating | ease-out (Flutter `Curves.easeOut`) |
| Label cross-fade and pill width | `durBase` 180ms | `standard` cubic-bezier(0.4, 0, 0.2, 1) |

## Accessibility
- One container node, children excluded; spoken label = `semanticLabel` ?? `label`.
- Use `semanticLabel` to say what the tone conveys ("Warning: overdue"). `impressions` requires one that says the plain number ("1,234 hearts, including yours").
- Tone must not be the only carrier of meaning; the label states it. Dot-only badges need a `label`/`semanticLabel` for screen readers.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | Visible text. |
| `tone` | `AuraBadgeTone` | `neutral` | `success`, `warning`, `danger`, `info`, `neutral`, `brand`, `accent`. |
| `variant` | `AuraBadgeVariant` | `soft` | `soft`, `solid`, `outline`, `dot`. |
| `size` | `AuraBadgeSize` | `sm` | `xs`, `sm`, `md`, `lg`. |
| `icon` | `AuraIconName?` | null | Leading glyph. |
| `iconFilled` | `bool` | `false` | Solid glyph variant of `icon`. |
| `dot` | `bool` | `false` | Leading status dot. |
| `pulse` | `bool` | `false` | Pulse the dot. |
| `semanticLabel` | `String?` | null | Spoken label override. |

Constructors:
- `AuraBadge.count({count, tone = neutral, variant = soft, size = sm})`: label is `count` or `9+`. It takes no `label` argument.
- `AuraBadge.impressions({count, mine, semanticLabel (required), size = sm})`: heart icon (`AuraIconName.heart`, solid when `mine`), formatted count; no `label` argument. Its `label` field is empty and the visible text is the formatted count.

## Content guidelines
One or two words ("Done", "Overdue", "3 working"). Counts cap at 9+. One solid badge per row. Choose tone by meaning (success/warning/danger/info), `brand`/`accent` for non-status labels.

## Example
```dart
AuraBadge(label: 'Success', tone: AuraBadgeTone.success)
AuraBadge(label: 'Live', tone: AuraBadgeTone.danger, dot: true, pulse: true)
AuraBadge(label: '', tone: AuraBadgeTone.brand, variant: AuraBadgeVariant.dot, size: AuraBadgeSize.xs)
AuraBadge.count(count: 12)  // "9+"
AuraBadge.impressions(count: 1234, mine: true, semanticLabel: '1,234 hearts, including yours')
```

## Reconciliation notes
- An earlier description lists `xs` as dot-only; with `variant: soft/solid/outline` an `xs` badge renders as `sm`.

## Related
[chip.md](chip.md), [../06-core/icon.md](../06-core/icon.md), [../../foundations/color.md](../../foundations/color.md), [../../foundations/motion.md](../../foundations/motion.md)
