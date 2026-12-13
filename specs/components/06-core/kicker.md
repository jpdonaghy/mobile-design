---
id: kicker
kind: component
family: core
name: "AuraKicker"
summary: "A small label above a title, a number or a section."
status: built
size: S
logic: false
deps: []
---
# AuraKicker

> A small label above a title, a number or a section.

| | |
|---|---|
| Category | Core |
| Tier | Atom · Inset |

## Purpose
A small label that always sits above another element and says what it is about, like "Today" or "Recommended".

**Use when**
- You put a small label above a title or a main number.
- You open a section with a small label.
**Don't use when**
- It would stand alone. Use [Badge](../04-chips-badges-avatars/badge.md) for a label on its own.

## Anatomy
1. Text (`text`): a single text run. No container.

Part ids: `text`.

## Dimensions and type
| Item | Value |
|---|---|
| Type | `kicker` role: 14/20 · 500, the theme's family, not tabular |
| Case | shown as written (no automatic uppercase) |
| Letter spacing | role default (the `tracking` parameter has no effect) |

## Variants (color)
| `color` | Token | Resolved light / dark |
|---|---|---|
| `muted` (default) | `ink.secondary` | `#26293D` / `#DCDFE9` |
| `primary` | `ink.secondary` (same as muted) | `#26293D` / `#DCDFE9` |
| `brand` | `brand.primary` | `#121524` / `#F0F2F6` |

## Layout & behaviour
Intrinsic text size; no padding. Callers place it with a gap above the element it labels (`AuraChipRail` uses `s2` = 8). Wraps like normal text.

## Accessibility
Plain text. Contrast: all inks clear 4.5:1.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `text` | `String` | required | Eyebrow text. |
| `tracking` | `AuraKickerTracking` | `normal` | `inline`, `normal`, `display`: kept for compatibility; every value renders identically. |
| `color` | `AuraKickerColor` | `muted` | `muted`, `primary`, `brand`. |

## Content guidelines
One to three words. Write the casing you want displayed ("Try asking", "TODAY").

## Example
```dart
AuraKicker(text: 'Try asking')
AuraKicker(text: 'Net pay', color: AuraKickerColor.brand)
```

## Related
[../04-chips-badges-avatars/chip-rail.md](../04-chips-badges-avatars/chip-rail.md), [../../foundations/typography.md](../../foundations/typography.md)
