---
id: big-value
kind: component
family: lists-and-data
name: "AuraBigValue"
summary: "A large headline for a time, a span, a status or a missing value."
status: built
size: S
logic: true
deps: [value-primitives]
---
# AuraBigValue

> A large headline for a time, a span, a status or a missing value.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Inset |

## Purpose
A large headline for a value that is not a plain number: a time, a span, a duration, a date range, a status or no value. It wraps on narrow screens and follows the text size people choose. It never shrinks to fit and never limits the text size. It does not animate, so reduced motion changes nothing.

**Use when**
- The main value is a time, span, duration, date range, status or empty value.
- Another component around it supplies the small label, caption and actions.

**Don't use when**
- The main value is a number or an amount of money. Use [Big number](big-number.md).
- You show a labelled figure among others. Use [Stat](stat.md).

## Anatomy
Single text run (no container, padding, icon).

Part ids, back to front: `text`.

## Variants
| `value.kind` | Ink |
|---|---|
| `temporal`, `status` | `ink.primary` (light `#121524` / dark `#F0F2F6`) |
| `absence` | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |

## Sizes / Dimensions
| Item | Value |
|---|---|
| Type | `display` 40/44 · 700, -2% tracking, display family, even leading; tabular + lining figures (applied to digit runs only; punctuation keeps natural width) |
| Width | fills what the parent gives; soft-wraps; overflow visible (no clipping, no fit-scaling) |
| Padding | none |

## States
Static; none.

## Layout & behaviour
- Text shown is `displayText`: `visibleText`, wrapped in a bidi isolate when `direction` is `isolated` (U+2066 for LTR, U+2067 for RTL, U+2068 when unspecified; closed with U+2069), so ranges like `14:00–22:30` keep their order in RTL.
- Wraps at narrow widths and 200% text; start-aligned (logical).

## Motion
None.

## Accessibility
Single node, label `value.spokenText` (children excluded). Caller must supply meaningful spoken text (e.g. "2 PM to 10:30 PM", "No recorded hours").

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `value` | AuraSemanticValue | required | The value to show |

`AuraSemanticValue` — `visibleText` String, `spokenText` String, `direction` AuraSemanticValueDirection (`contextual` | `isolated`), `kind` AuraSemanticValueKind (`temporal` | `status` | `absence`), `isolatedTextDirection` TextDirection? (LTR/RTL; only valid with `isolated`).

## Content guidelines
Caller owns formatting and localization. Do not pass temporal or status strings as plain numerics. Use `absence` kind (e.g. "—") for missing data. The component around the figure supplies the small label, caption, support text and actions.

## Example
```dart
const AuraBigValue(
  value: AuraSemanticValue(
    visibleText: '14:00–22:30',
    spokenText: '2 PM to 10:30 PM',
    direction: AuraSemanticValueDirection.isolated,
    kind: AuraSemanticValueKind.temporal,
    isolatedTextDirection: TextDirection.ltr,
  ),
)
```

## Related
[AuraBigNumber](big-number.md) · [AuraTimeline](timeline.md) · [Typography](../../foundations/typography.md)
