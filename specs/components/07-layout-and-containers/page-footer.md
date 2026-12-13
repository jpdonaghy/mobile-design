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
Holds one action or workflow step pinned at the bottom of a full-screen page, under the scrolling content, with a line between them. Toasts rise clear of it.

**Use when**
- A full-screen page has one action or step that stays in view below its content.

**Don't use when**
- It would sit inside a sheet. Use the footer of [Sheet](../09-overlays/sheet.md).
- The page is a root screen with the navigation dock.
- It would hold several unrelated actions. Keep to one job per footer.

## Anatomy
1. **Foot surface**: a full-width rectangle on the page's ground, with a line on its top edge.
2. **Safe-area padding box** around the child.
3. **Child**: typically one full-width `AuraButton`.

Part ids, back to front: `foot-surface`, `safe-area-padding`, `child`.

## Variants
None. The bar is a line on the page's colour, as a sheet's footer is (decision `page-footer-look`).

| Part | Light | Dark |
|---|---|---|
| Fill | `surfaces.paper` `#F8F9FB`, the page's ground | `surfaces.paper` `#13151D` |
| Top border | 1 px `hairlines.line` `#DCDFE9` | 1 px `hairlines.line` `#393D50` |
| Shadow | none | none |

No corner radius.

## Sizes / Dimensions

| Part | Value |
|---|---|
| Width | full width of the screen |
| Padding start / end | `padScreen` (comfortable 20; compact 16; spacious 24), or the side safe-area inset if larger |
| Padding top | `s3` (12) |
| Padding bottom | `s6 + s1` (28), or the device bottom safe-area inset if larger (home indicator) |
| Top safe area | not applied |
| Height | child height + 12 + max(28, bottom inset); the 1 px top border is drawn within it and adds nothing |

Example: a comfortable 48 px button on a device with no inset: 12 + 48 + 28 = 88.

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
