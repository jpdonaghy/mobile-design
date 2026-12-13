---
id: fixed-percent-picker
kind: component
family: inputs-and-forms
name: "AuraFixedPercentPicker"
summary: "Entry for an amount that is either a currency value or a percentage."
status: built
size: L
logic: true
deps: [field, pressable, focus-and-keyboard]
---
# AuraFixedPercentPicker

> Entry for an amount that is either a currency value or a percentage.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed (tenant of `AuraField`) |

## Purpose
A box for typing an amount, with two small buttons inside that say whether it is money or a percentage. It sits inside a Field, which supplies the label and messages.

**Use when**
- An answer can be a currency amount or a percentage.
- People should see the chosen unit inside the box.

**Don't use when**
- The amount always has the same unit. Use [Text input](text-input.md) with the amount type.
- People only read the amount. Use [Definition row](../08-lists-and-data/definition-row.md).
- You need money worked out from a percentage. Your own code has to do that.

## Anatomy
Inside the Field enclosure (16 horizontal padding from the Field), one row with 4 vertical padding:
1. **Amount editor** (expanded): borderless numeric text field with placeholder.
2. **Gap** `s2` (8).
3. **Unit toggle** (intrinsic width): a muted track holding a sliding **thumb** and two equal **unit buttons** (currency symbol, percent symbol).

Part ids, back to front: `label`, `enclosure`, `tenant`, `amount-editor`, `placeholder`, `amount-text`, `unit-toggle`, `thumb`, `unit-button`, `press-layer`, `focus-ring`, `unit-label`.

## Variants
One form. Units: `AuraAmountUnit.currency` (default), `AuraAmountUnit.percent`.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row vertical padding | `s1` (4) top and bottom; row height = 48 + 8 = 56 at comfortable density (Field floor is `controlH` 48, so the Field grows) |
| Editor min height | 48 (`standardTapTarget`); vertically centered; the whole editor area focuses the field on tap |
| Amount text | `label` 16/24 · 500 with tabular figures; `ink.primary` (light `#121524` / dark `#F0F2F6`); `ink.quaternary` (`#54565A` / `#9AA1AD`) when disabled |
| Placeholder | the locale-formatted zero at the active precision (e.g. `0.00`; `0` for JPY), `label` 16/24 · 500 tabular, `ink.quaternary` |
| Cursor | `brand.primary` |
| Track | fill `surfaces.surface2` (`#F0F2F6` / `#26293D`), radius `radius.md` (soft 14; sharp 6; pill 999), no border |
| Unit button min size | 48 x 48 each (`standardTapTarget`); so the track is at least 96 x 48; width follows the wider label; both buttons equal width |
| Unit button padding | 8 (`s2`) all sides, label centered |
| Unit label | `labelSmall` 14/20 · 500; selected `ink.primary`, unselected `ink.secondary` (`#26293D` / `#DCDFE9`), disabled `ink.quaternary` |
| Thumb | half the track width, inset `binaryChoiceInset` = 3 on all sides (so 42 high at 48); fill `surfaces.surface` (`#FFFFFF` / `#1F222D`); border 1 px `ink.tertiary` enabled, `hairlines.line` (`#DCDFE9` / `#393D50`) disabled; radius `radius.md - 3` = 11; shadow `level1` when enabled (0 1 2 rgba(15,18,26,0.0392), 0 1 3 rgba(15,18,26,0.0392)), none when disabled |
| Keyboard focus ring on a unit button | 1 px `brand.primary` border at radius 11 (no layout change) |
| Currency symbol / precision | come from the package's own money tables, by the ISO `currencyCode` and the locale. Digits typed in any script are read; the display uses the locale's own digits. Percent precision `percentDecimalDigits`, default 2, range 0-10 |

## States
| State | Behaviour |
|---|---|
| Empty | Placeholder shown; amount null, unit retained |
| Focused (editor) | Field border `brand.primary`; text shows editing format: the value's own digits with trailing zeros dropped (`1234.5`), the locale's decimal separator, no grouping, no currency symbol or % sign; whole content selected on focus |
| Left with a partial entry | A trailing separator is dropped and the number kept ("12." gives 12); a lone minus or separator clears |
| Blurred with value | Currency: full currency format (symbol, grouping, precision). Percent: number padded to `percentDecimalDigits` (`6.00%`), followed by the locale percent symbol. A negative is signed with the true minus |
| Unit selected | Thumb under that button; label `ink.primary` |
| Unit pressed | compress (scale 0.97 plus 6% ink wash), selection haptic on touch-down, release 120 ms |
| Disabled (`enabled: false` or Field dependent-pending) | Amount and unit labels `ink.quaternary`; thumb keeps its position with softer outline and no shadow; entry and unit selection inert. Set `enabled` identically on `AuraField` and the picker so the Field enclosure recedes (fill `surface2`, border `line`, label `ink.secondary`) |
| Error | Drawn by the Field (border, inline alert) |
| Pending | Same toggle treatment as disabled while an earlier answer is pending |

## Layout & behaviour
Data rules:
- The value is atomic: `AuraAmountValue(amount: num?, unit)`; default `amount: null`, `unit: currency`. Amount must be finite.
- Negatives accepted (leading minus). No range validation (including no percent ceiling).
- Entry accepts only digits, the locale decimal separator and a minus sign (`^-?\d*\.?\d*$` after canonicalization: currency symbol, code, percent symbol, grouping separators, whitespace and directional marks are stripped; locale digits and minus are mapped). Anything else is rejected (the edit is discarded). Text under IME composition is left alone until composition ends.
- Excess precision is rounded on entry/paste: half away from zero, done in exact decimal arithmetic (1.005 at 2 places gives 1.01); the text is replaced with the rounded value.
- A trailing separator ("12.") or empty text emits `amount: null` (partial entry); the unit is retained.
- Switching units keeps the number, rounds it half away from zero to the destination precision (currency precision from the currency; percent from `percentDecimalDigits`), and emits the rounded amount and new unit together. Discarded digits never return (JPY: 12.75% becomes 13 yen, back to 13%; -12.5 becomes -13). Tapping the already-selected unit does nothing.
- Initial/external values and configuration changes (currency, precision) are normalized the same way; if normalization changes the answer, `onChanged` is called after the frame.
- Echoing the callback into `value` preserves partial text. A parent-driven different value replaces the answer.
- Keyboard: decimal numeric keypad, signed; Done action unfocuses. Autocorrect/suggestions off. Tapping outside the picker unfocuses (the unit buttons count as inside).
- Toggle is in a mutually exclusive group; Enter/Space activate a unit button.
- RTL: the thumb start/end positions are logical (currency at start, percent at end). The amount is set left to right and aligned to the reading start.

## Motion
| What | Duration | Curve |
|---|---|---|
| Thumb slides between units | `durBase` 180 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1); instant under reduced motion |
| Unit label colour changes | `durBase` 180 ms | `standard`; at once under reduced motion |
| Unit button press | 0 ms in; 120 ms out | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
| Field border changes | 180 ms | `standard` (Field) |

## Accessibility
- Editor: text field node; label = `"{semanticLabel or Field label} {unit name}"` where the unit name is the currency's `currencySemanticLabel` (default: the ISO code, not an ambiguous symbol like `$`) or the locale's percent symbol; hint = Field `requiredLabel`.
- Each unit button: button, selected state, mutually-exclusive group, label `"{label} {unit name}"`; visible glyph excluded from semantics.
- Targets: 48 x 48 for editor and each unit.
- The editor and toggle are separate nodes.
- No contrast tokens beyond those above: unselected label `ink.secondary` (4.5:1+), disabled uses `ink.quaternary`.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `currencyCode` | `String` | required, non-empty | ISO code for symbol and precision |
| `currencySemanticLabel` | `String?` | `currencyCode` | Localized spoken currency name |
| `value` | `AuraAmountValue` | `AuraAmountValue()` | Atomic amount + unit |
| `onChanged` | `ValueChanged<AuraAmountValue>?` | null | Normalized amount and unit together |
| `percentDecimalDigits` | `int` | 2 | Max percent precision, 0-10 |
| `enabled` | `bool` | true | Disables entry and unit selection; match the Field |
| `semanticLabel` | `String?` | Field label | Spoken name |
| `focusNode` | `FocusNode?` | internal | Editing focus |

`AuraAmountUnit`: `currency`, `percent`. `AuraAmountValue`: `amount` (`num?`, default null), `unit` (default `currency`); value equality on both.

## Content guidelines
- The Field supplies label ("Contribution"), help ("Currency: USD") and error copy ("Enter a contribution within your plan limit"); the picker has none of its own.
- Do not express a percent as a fraction; the consumer owns conversion and range checks.
- A percent is the number shown: 12.75 means 12.75%, never 0.1275. The picker never converts between units.

## Example
```dart
AuraField(
  label: 'Contribution',
  errorText: contributionError,
  child: AuraFixedPercentPicker(
    currencyCode: 'USD',
    value: contribution,
    onChanged: (value) => setState(() => contribution = value),
  ),
)
```

## Related
- [AuraField](field.md), [AuraTextInput](text-input.md)
- [../../foundations/motion.md](../../foundations/motion.md), [../../foundations/color.md](../../foundations/color.md)
