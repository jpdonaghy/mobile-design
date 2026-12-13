---
id: divider
kind: component
family: core
name: "AuraDivider"
summary: "A thin line that separates rows and sections."
status: built
size: S
logic: false
deps: []
---
# AuraDivider

> A thin line that separates rows and sections.

| | |
|---|---|
| Category | Core |
| Tier | Atom · Full-bleed (fills parent width) |

## Purpose
A thin horizontal line, solid or dashed, that separates rows and sections without adding more cards.

**Use when**
- You separate list rows.
- You separate the parts of a [Section container](../07-layout-and-containers/section-container.md).
**Don't use when**
- It would only decorate. Use [Group](../07-layout-and-containers/group.md) to give a page its structure.

## Anatomy
1. Line (`line`): the 1 px rule.

Part ids: `line`.

## Dimensions
| Item | Value |
|---|---|
| Line thickness | 1 |
| Vertical margin (above and below) | `y`, default `s2` (8). Total height = 1 + 2 × margin = 17 by default |
| Horizontal margin | none; spans the parent's full width |

## Variants
| Variant | Color | Drawing |
|---|---|---|
| Solid (default) | `hairlines.line` (light `#DCDFE9` / dark `#393D50`) | 1px filled rule |
| Dashed (`dashed: true`) | `hairlines.lineStrong` (`#C1C5D0` / `#494F60`) | 1px stroke, dash 4, gap 4, starting with a dash at the reading start (the left edge; the right edge in right-to-left), last dash clipped at the far edge |

## States / Motion
None.

## Accessibility
Decorative; no semantics.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `y` | `double?` | null (`s2` = 8) | Vertical margin above and below (not the thickness). |
| `dashed` | `bool` | `false` | Dashed, lighter-structure variant. |

## Example
```dart
const AuraDivider()
const AuraDivider(dashed: true, y: 0)
```

## Related
[../../foundations/color.md](../../foundations/color.md), [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md)
