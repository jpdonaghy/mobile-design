---
id: icon
kind: component
family: core
name: "AuraIcon"
summary: "The set of line icons, all drawn at the same stroke weight."
status: built
size: M
logic: false
deps: []
---
# AuraIcon

> The set of line icons, all drawn at the same stroke weight.

| | |
|---|---|
| Category | Core |
| Tier | Atom · Inset |

## Purpose
Draws one icon from the set of 152 names, in one color, in a square box. Every component that takes an icon takes one from this set. The set is closed.

**Use when**
- You need an icon inline.
- A component asks for an icon from the set.
**Don't use when**
- You need a brand illustration or a product mark.
- You need an icon the set does not have.

## Anatomy
One monochrome glyph drawn in a square `size` × `size` box on a 24-unit grid. No container, padding or background.

## Sizes / Dimensions
| Item | Value |
|---|---|
| Default size | 22 |
| Grid | glyph authored on a 24-unit grid, scaled to `size` |
| Sizes used by components | 14 (chip, badge icons ≈ 15), 16, 20, 22 (default), 24 |
| Stroke | nominal 1.8 (`strokeWidth`); a no-op: glyphs are Material outline glyphs with their own ~2-unit-at-24 stroke. Do not vary it |
| Box | square; the glyph keeps its own internal padding |

## Color
| Rule | Value |
|---|---|
| Default | `ink.primary` (light `#121524` / dark `#F0F2F6`) |
| Override | caller passes a theme token color (e.g. `brand.primary`, `ink.tertiary`); applied as a single flat tint |
| Never | hard-coded hex; multi-color; opacity to fake disabled (use an ink token) |

## States
No states of its own. `filled: true` swaps to the solid glyph when one exists (selected nav destinations, "yours" reactions); otherwise the outline glyph is drawn. Glyphs with a solid counterpart are listed in [foundations/iconography.md](../../foundations/iconography.md).

## Layout & behaviour
- The set is closed. Use `AuraAsset` for artwork, and `AuraSpotIllustrationWidget` or `AuraAsset` for branded illustrations or product marks.
- Intrinsic size = `size` × `size`; the caller aligns it.
- The glyphs come from the Material Icons font. The host app sets `uses-material-design: true` so the font is in its bundle; a package cannot do that for it.
- RTL: glyphs flagged as directional mirror automatically in a right-to-left layout (chevrons, forward arrow, send, trend and list glyphs); see the foundation for the list. `northEast` never mirrors.
- `northEast` is the forward-arrow glyph rotated -45 degrees.

## Accessibility
Icons are excluded from semantics (decorative). The parent control or adjacent text supplies the label; an icon-only control must carry its own accessible name.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `name` | `AuraIconName` | required | Glyph (see foundation for all names). |
| `size` | `double` | `22` | Box side in logical px. |
| `color` | `Color?` | null (`ink.primary`) | Tint. |
| `filled` | `bool` | `false` | Solid variant when available. |
| `strokeWidth` | `double` | `1.8` | Reserved; no effect. |

## Example
```dart
AuraIcon(name: AuraIconName.spark, color: aura.colors.brand.primary)
AuraIcon(name: AuraIconName.home, filled: true, size: 24)
```

## Related
[../../foundations/iconography.md](../../foundations/iconography.md), [../../foundations/color.md](../../foundations/color.md)
