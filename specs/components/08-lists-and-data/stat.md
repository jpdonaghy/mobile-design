---
id: stat
kind: component
family: lists-and-data
name: "AuraStat"
summary: "One labelled figure, shown as a tinted tile in a grid, or flat with no fill in a row of figures."
status: built
size: M
logic: false
deps: [value-primitives, icon, pressable]
---
# AuraStat

> One labelled figure, shown as a tinted tile in a grid, or flat with no fill in a row of figures.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Inset |

## Purpose
A label over a large figure, with an optional status line below. The tile kind has a tint and no border or shadow. A stat is never shown alone.

**Use when**
- You show labelled figures as tiles in a grid.
- You show figures side by side in a row with no fill. Use the flat kind.

**Don't use when**
- You show one headline figure. Use [Big number](big-number.md).
- The tile is a tappable row that leads somewhere. Use [List row](list-row.md).

## Anatomy
1. Container: tile (tinted rounded rect) or flat (transparent, optional leading hairline).
2. Label (kicker).
3. Value figure (or em dash).
4. Sub line (optional, only part that can be tinted).
5. Chevron (tile + `onTap` only).

Part ids, back to front: `container`, `label`, `value`, `sub`, `chevron`, `press-layer`, `focus-ring`.

## Variants
| Variant | Fill | Border | Padding | Radius |
|---|---|---|---|---|
| `tile` (default) | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) | none | start/end `s3` 12; top/bottom `s3 + 2` = 14 | `radius.md` (soft 14; sharp 6) |
| `flat` | none | `divider: true`: 1 px start-edge line `hairlines.line` (light `#DCDFE9` / dark `#393D50`) wrapping the padded body | `divider` or centered: horizontal `s2` 8 each side; else end `s2` 8 only | none |

`alignment`: `start` (default) or `center` (stack and text centered).

Put tiles in a grid of 2 or 3 columns.

## Typography and ink
| Part | Role | Ink |
|---|---|---|
| Label | `kicker` 14/20 · 500 (not uppercased) | `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |
| Value | `figure` 24/28 · 700, -1% tracking, display family, tabular digits | `ink.primary` (light `#121524` / dark `#F0F2F6`); never tinted |
| Empty value | "—" at the same size | `ink.secondary` (not `0`, no spinner) |
| Sub | `bodySmall` 14/20 · 400 | `tint` ?? `ink.secondary` |
| Chevron | icon 22 | `ink.tertiary` (light `#494F60` / dark `#C1C5D0`) |

## Sizes / Dimensions
- Vertical gaps: label to value `s1` 4; value to sub `s1` 4.
- Tile with `onTap`: stack expands, gap `s2` 8, chevron 22.
- Width comes from the parent (grid cell); height is content-driven. With no width from its parent, a stat hugs its content.

## States
| State | Visual |
|---|---|
| Default | As above |
| Pressable (tile + `onTap`) | 6% `ink.primary` wash clipped to radius `md`, 120 ms `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1); selection haptic; whole tile is the target (min 48 hit area enforced) |
| Flat | Never pressable; `onTap` ignored |
| Empty value | Em dash |
| `tint` | Colours the sub only (use positive/negative/warning status colours, only for a genuine judgment) |

## Layout & behaviour
- Value text wraps if needed (soft wrap); label and sub wrap.
- Chevron iff `onTap` (tile only).
- `numericValue` + `valueFormatter` animates in place on change.
- Logical start/end; RTL mirrors.

## Motion
- Press wash 120 ms `easeOut`.
- `numericValue` change: tween 280 ms, `decelerate` cubic-bezier(0, 0, 0.2, 1); none with `tweenValue:false` or reduced motion.

## Accessibility
- Tappable: one button node, label `semanticsLabel` ?? `"label, value"` (value formatted by `valueFormatter`; empty value reads "—"), child semantics excluded.
- Non-tappable: label, value and sub read as separate text.
- Sub tint is never the only signal; include the sign/words in the sub text.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Caption |
| `value` | String? | null | Pre-formatted figure (null/empty = "—"); exclusive with `numericValue` |
| `numericValue` | num? | null | Animated raw figure |
| `valueFormatter` | AuraNumberFormatter? | default | Formats `numericValue` |
| `tweenValue` | bool | true | Animate changes |
| `sub` | String? | null | Caption under the value |
| `tint` | Color? | null | Status colour for sub |
| `onTap` | VoidCallback? | null | Tile press + chevron |
| `variant` | AuraStatVariant (`tile`, `flat`) | `tile` | Surface treatment |
| `divider` | bool | false | Flat only: leading hairline |
| `alignment` | AuraStatAlignment (`start`, `center`) | `start` | Stack alignment |
| `semanticsLabel` | String? | `label, value` | Spoken label |

## Content guidelines
Label is a short noun ("Gross"); value is pre-formatted; sub is a short comparison ("+11.7% vs last"). Never show `0` for missing data.

## Example
```dart
const AuraStat(label: 'Gross', value: r'$5,210', sub: '+11.7% vs last')
```

## Related
[AuraBigNumber](big-number.md) · [AuraDefinitionRow](definition-row.md) · [Radii](../../foundations/radii-elevation-surfaces.md)
