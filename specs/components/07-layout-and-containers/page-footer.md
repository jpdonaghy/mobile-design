---
id: page-footer
kind: component
family: layout-and-containers
name: "AuraPageFooter"
summary: "The bar pinned to the bottom of a full-screen page, above the scrolling content."
status: built
size: S
logic: false
deps: [toast]
---
# AuraPageFooter

> The bar pinned to the bottom of a full-screen page, above the scrolling content.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Full-bleed |

## Purpose
Holds one action or workflow step pinned at the bottom of a full-screen page, raised over the scrolling content. Toasts rise clear of it.

**Use when**
- A full-screen page has one action or step that stays in view below its content.

**Don't use when**
- It would sit inside a sheet. Use the footer of [Sheet](../09-overlays/sheet.md).
- The page is a root screen with the navigation dock.
- It would hold several unrelated actions. Keep to one job per footer.

## Anatomy
1. **Foot surface**: full-width filled rectangle with top border and upward shadow.
2. **Safe-area padding box** around the child.
3. **Child**: typically one full-width `AuraButton`.

Part ids, back to front: `foot-surface`, `safe-area-padding`, `child`.

## Variants
None; the fill depends on brightness.

| Part | Light | Dark |
|---|---|---|
| Fill | `surfaces.surface` `#FFFFFF` | `surfaces.surface2` `#26293D` |
| Top border | 1 px `hairlines.lineStrong` `#C1C5D0` | 1 px `hairlines.lineStrong` `#494F60` |
| Shadow | `navResting` mirrored vertically (cast upward), same in both themes | same |

Shadow layers (offset x,y · blur · color): 0,-4 · 16 · `rgba(15,18,26,0.102)`; 0,-1 · 3 · `rgba(15,18,26,0.0588)` (the `navResting` offsets 0,4 and 0,1 negated). No corner radius.

## Sizes / Dimensions

| Part | Value |
|---|---|
| Width | full width of the screen |
| Padding start / end | `padScreen` (comfortable 20; compact 16; spacious 24), or the side safe-area inset if larger |
| Padding top | `s5` (20) |
| Padding bottom | `s3` (12), or the device bottom safe-area inset if larger (home indicator) |
| Top safe area | not applied |
| Height | child height + 20 + max(12, bottom inset); the 1 px top border is drawn within it and adds nothing |

Example: a comfortable 48 px button on a device with no inset: 20 + 48 + 12 = 80.

## States
None on the footer itself; the child owns its states.

## Layout & behaviour
- Placed in a column under an expanded scrolling body: `Column[Expanded(body), AuraPageFooter(child)]`. The footer is not part of the scroll.
- Tells the toast stack how much of the bottom it covers, so transient toasts and snackbars rise above it. It registers only while on screen; a hidden tab or an offstage route does not count.
- The safe-area padding is a *minimum*: the larger of the listed padding and the device inset wins on each side.
- RTL: symmetric gutters.

## Motion
None. Toast clearance animates with the toast (owned by the toast).

## Accessibility
No role of its own; reading order follows the body then the foot. The child must meet 48 dp targets.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `child` | Widget | required | The foot content |

## Content guidelines
- One primary action or one workflow step (e.g. "Approve").
- Do not put navigation or multiple unrelated buttons here.

## Example
```dart
Column(
  children: [
    Expanded(child: body),
    AuraPageFooter(
      child: AuraButton(label: 'Approve', onPressed: approve),
    ),
  ],
)
```

## Related
[Composition & containment](../../foundations/composition-and-containment.md) · [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md)
