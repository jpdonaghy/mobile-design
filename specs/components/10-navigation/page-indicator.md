---
id: page-indicator
kind: component
family: navigation
name: "AuraPageIndicator"
summary: "A row of dots that shows the current page and lets people jump to any page."
status: review
size: M
logic: false
glass: true
deps: [pressable, focus-and-keyboard, glass]
---
# AuraPageIndicator

> A row of dots that shows the current page and lets people jump to any page.

| | |
|---|---|
| Category | Navigation |
| Tier | Inset (naked) |

## Purpose
A row of dots under a swipeable set of pages. The current page is a longer pill and the others are small dots. Each dot is its own button. You control the pager, the carousel and the labels.

**Use when**
- The pager has two or more pages and people can also jump to a page directly.
- The number of pages can change as the screen changes.

**Don't use when**
- You show progress, finished steps or timed story segments.
- You need arrows or Next and Done buttons. Build those separately.
- You show text steps such as "2 of 5". The parent screen does that.

## Anatomy
1. **Row** — marks in a minimum-size horizontal row (direction follows ambient layout direction).
2. **Target** — one per page; exact 48x48 square (standard) or 44x44 floor (compact); carries button semantics, press wash and focus ring.
3. **Mark** — 9x9 dot (inactive) or 27x9 pill (current), centered in the target. The target is never narrower than the current mark plus 5 px either side.
4. **Focus ring/fill** — shown on the target when keyboard-focused.

Part ids, back to front: `row`, `target`, `focus-ring`, `mark`. `target` and `focus-ring` and `mark` repeat, one per page.

## Variants
| Variant | Mark size | Fill |
|---|---|---|
| Inactive | 9x9, fully rounded (`radius.pill` 999) | `hairlines.lineControl` light `#7B8290` / dark `#9AA1AD` |
| Current | 27x9 (`pageIndicatorActiveMarkWidth` x `pageIndicatorMarkExtent`), `radius.pill` | `brand.primary` light `#121524` / dark `#F0F2F6` |

Density (`AuraPageIndicatorDensity`) changes only the target, never the mark:

| Density | Target | Centre-to-centre pitch | Air between 9x9 marks |
|---|---|---|---|
| `standard` (default) | exactly 48x48 (`affordance.standardTapTarget`) | 48 | about 39 |
| `compact` | min 44 wide, exactly 44 high (`affordance.touchTarget`); grows wider only if a mark needs it. Today always 44x44 (the active pill 27 + 2x5 = 37 fits) | 44 | about 35 |

## Sizes / Dimensions
| Measure | Token | Value |
|---|---|---|
| Inactive mark | `pageIndicatorMarkExtent` | 9x9 |
| Active mark | `pageIndicatorActiveMarkWidth` x extent | 27x9 |
| Mark horizontal inset inside target | `pageIndicatorVisualMargin` | 5 each side |
| Target (standard) | `standardTapTarget` | 48x48 |
| Target (compact) | `touchTarget` | 44x44 |
| Mark/target radius | `radius.pill` | 999 |
| Focus border width | `s1 / 2` | 2 |
Target width is the larger of the density's target size and the active mark plus its two insets (27 + 2 x 5 = 37), so today it is always the target size.
Total width = itemCount x target width (+ no extra gaps; the active pill does not change target width). Spacing tokens are density-independent.

## States
| State | Visual |
|---|---|
| Inactive | 9x9 dot, `hairlines.lineControl` |
| Current | 27x9 pill, `brand.primary` |
| Pressed | 6% wash (`ink.primary` @ `tintOpacity` 0.06) over the target, clipped to a fully rounded shape (a circle at 48x48); appears instantly, eases out over 120 ms (`durFast`, `easeOut`). No press scale. Selection-tick haptic on touch-down |
| Focused (keyboard) | Target fill `brand.soft` (light `#F0F2F6` / dark `#26293D`) plus 2 px `brand.primary` border, fully rounded, filling the whole target |
| Disabled (`enabled: false`) | No press, no focus, no activation; looks identical (no dimming); selected semantics preserved |
| Reduced motion | Mark/target transitions duration 0 |
Hover: the pressable's tint on the target (content colour at `affordance.hoverMix`, 4%); a press replaces it.

## Layout & behaviour
- Renders nothing when `itemCount == 0`.
- `currentIndex` is clamped to `0..itemCount-1` for display only (handles 3 to 2 to 1 reflow); `onSelected` always passes the source index tapped.
- Tapping the current mark still invokes `onSelected` with that index (no dedupe).
- Keyboard: Enter and Space activate the focused target. Standard focus traversal moves between targets (each is a focus stop).
- Row is as narrow as its content; the parent positions it (typically centered under the pager). RTL reverses order.
- The component does not own swipe/pager state; the caller updates `currentIndex` in response to `onSelected` and to swipes.

## Motion
| What | Duration | Curve |
|---|---|---|
| Mark width change (9 to 27, 27 to 9) | `motion.durMedium` 220 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Target decoration (focus ring) | 220 ms | decelerate |
Reduced motion (platform disable-animations): both durations become 0.

## Accessibility
- One node per target: `button`, localized label from `semanticLabelBuilder(index, itemCount)` (non-blank; 0-based index so add 1 for people), `selected` for the current one, `enabled` follows `enabled`. Tap action activates. Visual marks are excluded from semantics.
- The parent pager owns the group/carousel announcement.
- Tap target 48 (standard) or 44 (compact) at every mark.
- Inactive mark vs surface contrast is the `lineControl` token (meets 3:1 for non-text); focus ring uses `brand.primary`.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `row` | As above. The page indicator has no rail, so nothing here is a pane |
| `mark` | The inactive marks are as above, beneath the lens. The current mark is a lens: at rest the 27 x 9 pill in `brand.primary` |
| `focus-ring` | A capsule round the row, drawn by the track: `brand.primary` at `s1 / 2`, with no `brand.soft` fill |
| `target` | None. The row is one lens track with a slot for each page, each as wide as the target above. The lens opening is the pressed state, so there is no press wash |

- **Moving.** The current mark glides from its page's place to the next instead of two marks changing width in place. While it travels it is open: clear glass 33 wide and 15 tall that enlarges the marks it passes. It closes to the pill where it lands. Every page keeps a 9 dot beneath, so the row's width does not change as the mark moves.
- **Press.** Holding a target opens the lens over it.
- **Drag.** The mark can be dragged along the row. Let go, it glides to the nearest page and `onSelected` fires once, for that page.
- **Tap.** A tap glides the mark to the page tapped and calls `onSelected`, as above.
- **Keys.** The row is one focus stop. Left and right move the mark one page, in reading order; Home and End go to the ends. Each calls `onSelected`. The arrow keys wrap past the ends, where in the flat form traversal stops at them.
- **Parts.** In glass the parts are `row`, `glass-rail` and `glass-lens`. The track paints the marks, the slots and the ring in one picture, so `target`, `focus-ring` and `mark` are not parts of their own.
- **Motion.** The glass springs replace the mark's `durMedium` width change.
- **Disabled.** No lens opens and nothing can be dragged.
- **Stands in.** As the foundation says; opaque and reduced motion draw and move the marks as above.
- Estimated: every number here. No reference picture has been measured for the page indicator.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `currentIndex` | `int` | required | Controlled zero-based current page |
| `itemCount` | `int` | required | Number of marks (>= 0) |
| `onSelected` | `ValueChanged<int>` | required | Index activated by pointer, semantics, Enter or Space |
| `semanticLabelBuilder` | `String Function(int index, int itemCount)` | required | Caller-localized label |
| `enabled` | `bool` | true | Disables every target |
| `density` | `AuraPageIndicatorDensity` | `standard` | `standard`, `compact` |

## Content guidelines
- Labels name the destination page, e.g. "Go to update 2 of 3". Localize; never blank.
- Past about five pages, a page indicator is the wrong component.
- Do not use for progress. Use `compact` only when the 48 pitch stops reading as one group under a carousel.

## Example
```dart
AuraPageIndicator(
  currentIndex: pageIndex,
  itemCount: items.length,
  semanticLabelBuilder: (index, total) => 'Go to update ${index + 1} of $total',
  onSelected: onPageSelected,
)
```

## Related
- [AuraTabs](tabs.md)
- [Motion](../../foundations/motion.md), [Interaction & accessibility](../../foundations/interaction-and-accessibility.md), [Color](../../foundations/color.md)
