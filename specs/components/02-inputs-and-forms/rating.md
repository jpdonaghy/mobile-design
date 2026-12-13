---
id: rating
kind: component
family: inputs-and-forms
name: "AuraRating"
summary: "A row of stars that people tap to rate, or that shows a fixed rating."
status: built
size: S
logic: false
deps: [icon, pressable]
---
# AuraRating

> A row of stars that people tap to rate, or that shows a fixed rating.

| | |
|---|---|
| Category | Atoms |
| Tier | Atom · Inset |

## Purpose
A row of stars on a scale of 1 to 5, or any count you set. It takes taps as an input, or shows a rating that people cannot change.

**Use when**
- You want a star rating, as in a feedback survey.
- You want to show a fixed rating that people cannot change.

**Don't use when**
- It is one on or off choice, like a favourite. Use an icon inside [Pressable](../00-primitives/pressable.md).
- It shows progress or completion. Use a chart or a [Progress bar](../05-banners-and-alerts/progress-bar.md).

## Anatomy
1. Row of `count` cells, spread across the full available width (space-between).
2. Cell: 4 padding around the glyph.
3. Glyph: `sparkle` icon (the Aura star), filled or outline.
4. Input only: press wash behind each cell.

Part ids, back to front: `row`, `cell`, `press-layer`, `glyph`. The press wash is `press-layer`. `cell`, `press-layer` and `glyph` repeat, one per star.

## Variants
| Mode | Behaviour |
|---|---|
| Input (`onChanged` non-null) | each cell is tappable (48 minimum hit area), adjustable semantics |
| Display (`onChanged` null) | no tap targets, inert |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Glyph | `starSize` default 48 |
| Cell | glyph + `s1` (4) padding each side = 56 at default; hit area at least 48×48. A smaller star keeps a 48 cell, so the spread stays and the cell is bigger than glyph + 8 |
| Count | default 5 |
| Layout | children spread edge to edge (`space-between`); minimum width = count × cell (default 280) |
| Press wash radius | `radius.sm` (soft 10; sharp 6; pill 999) |

## States
| State | Glyph |
|---|---|
| Rated (index < value) | filled sparkle, `rating.star` (light `#CC730D` / dark `#E6B25D`) |
| Unrated | outline sparkle, `ink.quaternary` (`#54565A` / `#9AA1AD`) |
| Value 0 | all outline |
| Pressed (input) | `ink.primary` @ 6% wash over the cell, clipped to `radius.sm`, instant in, 120 ms ease-out (`easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)) out; haptic selection tick |
| Disabled | use display mode; there is no separate disabled style |

## Layout & behaviour
- Tapping star N reports `onChanged(N)` (1-based). Tapping the star that equals the current value does nothing; there is no way to clear to 0 by tapping.
- Whole control is one adjustable node; individual stars are not exposed.
- Keys, input only: the control is one Tab stop, and keyboard focus draws the canonical ring round the row of stars, on `radius.sm`. Up and the key toward the end are one star more; Down and the key toward the start are one less. Home is none and End is all of them. It stops at both ends. The keys do what the increase and decrease actions do, so they reach 0, which a tap cannot. See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- RTL: row mirrors (first star at the logical start).

## Motion
Only the press wash release (120 ms ease-out). Star colour and fill change instantly. Reduced motion: wash release 0 ms.

## Accessibility
- Input: one container node: label = `groupLabel` (plus `, requiredHint` if given), hint = `requiredHint`, value = `valueLabel(value)` or `"$value of $count stars"`. Increment/decrement actions move by 1; increase omitted at `count`, decrease omitted at 0; announced next/previous value text provided.
- Display: one non-adjustable node with label and value. It has no increase or decrease actions and no hint.
- `requiredHint` is spoken only; visual required marker is the caller's job.
- Each star >= 48×48 hit area.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `value` | `int` | required | Current rating, 0..`count` |
| `onChanged` | `ValueChanged<int>?` | null (display) | Reports 1-based position |
| `count` | `int` | 5 | Number of stars |
| `starSize` | `double` | 48 | Glyph size |
| `groupLabel` | `String?` | null | Accessible name |
| `valueLabel` | `String Function(int)?` | null | Localized spoken value |
| `requiredHint` | `String?` | null | Localized "required" for inputs |

## Content guidelines
- Always supply `groupLabel` and a localized `valueLabel`.
- Pair with a visible required marker if the rating is mandatory.
- Stars keep the same size and weight in every state. Only colour and fill show a rating.

## Example
```dart
AuraRating(value: rating, onChanged: (v) => setRating(v), groupLabel: 'Rating')
```

## Reconciliation notes
- The sparkle glyph geometry is defined by the icon set (`AuraIconName.sparkle`, outline and filled); see iconography.

## Related
- [AuraSegmentedControl](./segmented-control.md)
- [Iconography](../../foundations/iconography.md), [Color](../../foundations/color.md)
