---
id: sheet
kind: component
family: overlays
name: "AuraSheet"
summary: "A bottom sheet that shows more about a selected record without becoming a screen."
status: review
size: L
logic: true
glass: true
deps: [motion-primitives, toast, glass]
---
# AuraSheet

> A bottom sheet that shows more about a selected record without becoming a screen.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite · Full-bleed |

## Purpose
A bottom sheet that shows more about a selected record without becoming a screen. It has a pinned top, an optional pinned subject, one scrolling body and an optional footer with actions people are allowed to take. Only the body scrolls.

**Use when**
- A row or record needs a second level of detail without becoming a screen.
- A record shows plain facts and, when people are allowed, some actions.

**Don't use when**
- You list unrelated actions. Use [Action sheet](action-sheet.md).
- The task goes deeper than two layers. Use a [Full-screen modal](full-screen-modal.md).
- You want cards inside cards, scrolling inside scrolling, accordions or "show more" links.
- It is one yes or no question. Use [Confirm dialog](confirm-dialog.md).

## Anatomy
Top to bottom inside the sheet surface:

1. **Surface**: fills the sheet width, anchored to the bottom edge. Top corners rounded, bottom corners square, no border, no shadow.
2. **Grabber**: a pill centered at the top. Decorative (hidden from assistive technology).
3. **Head** (required): usually [AuraSheetHeader](sheet-header.md); any purpose-built widget is allowed (calendar navigation, search).
4. **Pinned subject** (optional): a compound subject that stays above the scroller. The sheet adds no padding around it.
5. **Below head** (optional): a pinned narrator such as a thinking bar.
6. **Body**: blocks in one scroller (or one lazy sliver). A fade at its top edge once it has scrolled.
7. **Footer** (optional): pinned, with a line on its top edge; its content is [AuraSheetActions](sheet-actions.md); only when a capability earns it.
8. **Scrim** (outside the sheet): the dimmed barrier behind it.

Part ids, back to front: `scrim`, `surface`, `grabber`, `head`, `pinned-subject`, `below-head`, `body`, `footer`, `footer-line`.

## Variants (sizing modes)

| Mode | `fitContent` | Behaviour |
|---|---|---|
| Detented (default) | `false` | Draggable between three resting heights; opens at `initialDetent` (default `half`). |
| Content-fit | `true` | Opens at the measured content height, capped at the full detent. No detents; body scrolls only when content overflows the cap. |

### Detents
Fractions of the height available to the sheet's modal: the modal's own height when it has one, otherwise the screen height (the full overlay viewport on a root overlay), less the keyboard when it is open: the fractions are of the height left above the keyboard.

| `AuraSheetDetent` | Fraction | Role |
|---|---|---|
| `peek` | 0.46 | Minimum resting height |
| `half` | 0.68 | Default opening height |
| `full` | 0.93 | Maximum height; also the content-fit cap |

**A rest never hides what is pinned.** Where the grabber, the head, the pinned subject, what stands below the head and the footer with its line together need more than a rest gives (a short screen, the keyboard up, large text), that rest is as tall as they need plus one row of body (`rowH`, the body's own insets included), and no taller than the `full` rest. A rest they fit in stays where it is, however little it leaves the body. Rests that come out equal are one rest. The drag, the snap and dismissal work from the rests as they come out, and a sheet standing at a raised rest goes back to its detent when the parts fit again. Where the pinned parts alone are taller than `full`, the sheet stands at `full`, the body gets nothing and what passes the sheet's foot is cut there. A second layer rises the same way, up to `full`. A sheet that fits its content stands at full when its pinned parts and body need more, as a raised rest does; where its pinned parts alone are taller, the body gets nothing and what passes its foot is cut there.

Snap points are exactly these three. Dragging is continuous between 0.46 and 0.93 and snaps on release.

## Sizes / Dimensions

| Part | Value |
|---|---|
| Surface fill | `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`) |
| Top corner radius | `radius.lg` (soft 20; sharp 8; pill 28), start and end top corners only |
| Grabber | 32 × 4 (`s7` × `s1`), fill `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`), `radius.pill` (decision `sheet-grabber`). Every sheet has this one, the action sheet too |
| Space above grabber | `s2` (8) |
| Head padding | start/end `padScreen` (comfortable 20; compact 16; spacious 24); top `s3` (12); bottom `s3` (12) |
| Below-head padding | start/end `padScreen`; top `s3` (12); bottom 0 |
| Body inset (default) | top `s3` (12), bottom `s3` (12) |
| Body inset (`flushBody`) | top 0, bottom 0 above a footer. With no footer, `s6` (24) stands under the last row, or the device bottom safe-area inset if larger; it is part of what scrolls (decision `flush-sheet-foot`) |
| Body horizontal padding | none added by the sheet: blocks span the full width and own their gutters |
| Bottom safe area, no footer | added to the default body's bottom inset (device inset, e.g. 34 on a home-indicator phone). A flush body takes the larger of it and 24, as above |
| Footer padding | start/end `padScreen`; top `s3` (12), under the line; bottom `s6` (24), or the device bottom safe-area inset if larger (decision `sheet-footer-padding`) |
| Footer line | 1 px `hairlines.line` (light `#DCDFE9` / dark `#393D50`), the sheet's full width, on the footer's top edge. It takes its own 1 px: the body ends on its top edge and the footer's padding starts under it, so a fitted sheet with a footer is 1 px taller. Always there when there is a footer, whether or not the body scrolls (decision `sheet-footer-line`) |
| Scroll-edge fade | at the body's top only: height `s7` (32), linear gradient `surfaces.surface` to the same color at 0% alpha |
| Keyboard | bottom padding of the whole frame = keyboard inset, so the footer rides above the keyboard |
| `inset` | uniform padding on all four sides of the frame (used by the stack); default 0 |

Content-fit: maximum height = 0.93 × available height. The sheet is as tall as its content up to that cap, whether the body is blocks or one `bodySliver` (decision `multi-select-open-height`). A `bodySliver` is laid out only as far as the cap, so a long list stays lazy: a list that needs more than the cap gives a sheet exactly as tall as the cap.

## States

| State | Behaviour |
|---|---|
| Resting | Sits at a detent (detented) or its content height (fit). |
| Dragging a detented sheet | Surface follows the finger; head, body and footer move as one. Body drags always move the sheet before the body scrolls. |
| Body scrolled | Top fade (32 high) fades in once the body has scrolled; hidden at the top. |
| More content below | Nothing fades. The footer's line cuts the body where it meets the footer. With no footer nothing is drawn. |
| Fade transition | 120 ms (`durFast`), `standard` curve; instant under reduced motion. |
| Keyboard open | Frame lifts by the keyboard inset. |
| Second layer open (stack) | See AuraSheetStack below. |

## Layout & behaviour
- **One scroller.** Callers pass body blocks (a list of widgets) or one `bodySliver` (lazy list), never a scroll view. `body` and `bodySliver` are mutually exclusive.
- **Footer is not part of the scroll.** Its line lies on the body's bottom edge and its actions sit `s3` (12) under the line, with `s6` (24) kept under them, where the screen ends.
- **Detented body physics:** always scrollable so any vertical drag can move the sheet. **Content-fit body physics:** platform physics; scrolls only if content overflows; short content does not bounce and a downward drag falls through to dismissal.
- **Content-fit resizing.** When content height changes, the whole surface (head, body, footer) grows or shrinks as one over 240 ms (`motion.sheetResize`) with the `decelerate` curve; under reduced motion it changes at once. Growing reveals the taller frame beneath the rising top edge; shrinking lays the frame out at the animated height so everything travels with the descending edge. A clip of the top corners (radius `radius.lg`, inset by `inset`) is applied while revealing. Changes that arrive every frame (keyboard, nested animations) are tracked directly with no easing.
- **Footer pinned to the bottom edge** while content-fit is animating (space is placed between content and footer).
- **A fitted sheet that keeps its height** (`keepFitHeight`). It never gets shorter while it is open: it stays as tall as the tallest its content has needed, up to the cap as it is now. The room left over lies between the content and the footer. For a sheet whose list is searched or filtered, so the field being typed in stays where it is. Growing follows the resizing rule above. The height it keeps is the height above the keyboard: the keyboard lifts it, capped by the height it leaves, and when the keyboard goes it returns to that height.
- **Dismissal:** barrier tap (if `isDismissible`), downward drag (if `enableDrag`), Back/Esc. Barrier and drag dismissal can be disabled independently. A sheet released more than `s9` (56) below its lowest rest, or flung down faster than 700 px/s, dismisses; otherwise it springs back. Every dismissal (Back, Esc, the barrier, a pull) asks the route to pop, so a guard in the content holds for all of them.
- **Release after a drag:** a fling faster than 700 px/s moves the sheet one detent in its direction; a slower release settles on the nearest detent.
- **Open placement:** root navigator by default; see [Overlays](../../foundations/overlays.md).
- Layout direction: head and footer insets and corner radii use logical start/end; the sheet mirrors in RTL.

## Motion

| What | Duration | Curve |
|---|---|---|
| Sheet enter and exit (route) | `durMedium` 220 ms both ways | `decelerate` `cubic-bezier(0, 0, 0.2, 1)` (platform bottom-sheet position easing, same shape) |
| Scrim fade | rides the route clock | platform default |
| Body block reveal (stagger) | each block fades 0 to 1 and rises 10 px to 0 (`motion.rise`) | `settle` `cubic-bezier(0.05, 0.7, 0.1, 1)` |
| Content-fit resize | 240 ms (`motion.sheetResize`) | `decelerate` |
| Snap to a detent after a drag | `durMedium` 220 ms | `decelerate` |
| Second layer enter and exit (stack) | `durMedium` 220 ms both ways | `decelerate` |
| Top edge fade | 120 ms (`durFast`) | `standard` `cubic-bezier(0.4, 0, 0.2, 1)` |

Stagger timing (`afterRouteArrival`): starts when the sheet route finishes arriving. Total window `durMedium` 220 ms; each block's own animation lasts `durReveal` 160 ms; block start offsets step by `min(stagger 40 ms, (220 - 160) / (n - 1))` ms for n blocks (n = 1: no offset). Only body blocks animate; head, pinned subject, footer and grabber are static. No haptic on settle. A sliver body is not staggered.

Reduced motion: route has no animation (instant), content-fit resize is instant, the top edge fade is instant, body blocks are fully visible immediately.

## Accessibility
- Opening the sheet requires a `barrierLabel` (the accessible name of the dismiss barrier).
- Grabber is excluded from semantics. Close lives in the head ([AuraSheetHeader](sheet-header.md)): the only dismiss button.
- The top edge fade and the footer's line are decorative and excluded from semantics and hit testing.
- The footer and its line sit in a region that toasts avoid (a toast rises above both instead of covering them).
- Content order: head, pinned subject, below head, body, footer.

## API

### `AuraSheet`

| Name | Type | Default | Purpose |
|---|---|---|---|
| `head` | Widget | required | Pinned identity and dismiss/back affordance. |
| `body` | List<Widget> | `[]` | Body blocks in the sheet's single scroller. |
| `bodySliver` | Widget? | null | One lazy sliver body; mutually exclusive with `body`. |
| `pinnedSubject` | Widget? | null | Compound subject pinned above the scroller. |
| `belowHead` | Widget? | null | Pinned narrator under the head. |
| `footer` | Widget? | null | Pinned actions, only when earned. |
| `initialDetent` | AuraSheetDetent | `half` | Opening height when `fitContent` is false. |
| `fitContent` | bool | false | Size to content up to the `full` cap. |
| `keepFitHeight` | bool | false | With `fitContent`: never get shorter while open. |
| `flushBody` | bool | false | Drop the body's `s3` top/bottom inset for rows that carry their own insets (e.g. action sheet rows). Other content in a flush sheet pads itself by `s3` vertically. |
| `inset` | double? | null | Uniform inset around the frame; recedes a first sheet when a second layer is present. |
| `AuraSheet.scrimOf(context)` | static, returns Color | none | The barrier's colour: the page dim, half of it under a sheet of glass. |

### `showAuraSheet<T>(context, ...)`

| Name | Type | Default | Purpose |
|---|---|---|---|
| `barrierLabel` | String | required | Accessible name of the barrier. |
| `builder` | WidgetBuilder | required | Returns the `AuraSheet`. |
| `useRootNavigator` | bool? | null (resolves from `AuraOverlayScope`, default true) | Explicit value overrides the scope. |
| `isDismissible` | bool | true | Barrier tap dismisses. |
| `enableDrag` | bool | true | Drag-down dismisses. |

Modal chrome applied by the helper: full-height scrollable modal, transparent route background, no elevation, no route shape or border (the frame draws the surface).

Barrier: the page dim, `surfaces.scrim` (light `#121524`, dark `#0B0D14`) at 48% in light, 62% in dark (decision `overlay-dim`; see [overlays](../../foundations/overlays.md)). The scrim always darkens the content behind it in both themes.

### `AuraSheetFrame`
The structural frame used by `AuraSheet` and by two-layer hosts: same slots plus a required scroll controller, `fitContent`, `flushBody`, `inset`. It owns chrome, pinned regions, keyboard avoidance and the one-scroller rule.

### `AuraSheetDetent`
`peek` (0.46), `half` (0.68), `full` (0.93).

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `surface` | A pane with the top corners above, tinted `surfaces.surface` at 0.8. Its sides and foot are the screen's edges and are cut: no rim, bend or shadow there. With the keyboard open it is cut at the keyboard's edge. A side that is not the screen's edge, as on a sheet that is inset, keeps its rim |
| `scrim` | Half of the above under a sheet of glass: 24% in light, 31% in dark. A caller that builds its own barrier reads it from `AuraSheet.scrimOf(context)` |
| `grabber`, `head`, `pinned-subject`, `below-head`, `body`, `footer` | As above, on the pane |

- **The top edge fade and the footer's line.** As above, over the pane.
- **Detents, the drag, content that fits, the keyboard.** As above. The pane follows the sheet's box. While a fitted sheet grows, the pane starts at the rising edge and its rim travels with it.
- **Shadow.** The pane casts the primitive's soft shadow above its top edge. The "no shadow" in the Anatomy is the flat form's.
- **Close.** The header's Close keeps its solid circle on the pane, as on a flat sheet (decision `sheet-close-glass`).
- **Two layers.** Both are panes, and each reads the page.
- **Stands in.** Glass is drawn only where the page is declared behind the sheet, transparency is on and more contrast is not asked for. Otherwise the sheet is drawn as above, with its full scrim.
- Estimated: every number here. No reference picture has been measured for the sheet.

## AuraSheetStack (two-layer rule)

`AuraSheetStack` (opened with `showAuraSheetStack`) holds at most two related sheets in **one** modal route under **one** barrier. A third layer is structurally impossible: only a primary `AuraSheetLayer` plus one registered layer opener exist.

| Item | Rule |
|---|---|
| Layer data | `AuraSheetLayer`: `head`, `body`, `bodySliver`, `pinnedSubject`, `belowHead`, `footer`, `initialDetent` (half), `fitContent` (false), `onDispose`. Each layer chooses detent or content-fit independently. `keepFitHeight` is `AuraSheet`'s alone. |
| Opening layer two | Primary layer gets `inset` = `s3` (12) on all sides, becomes non-interactive (no pointer, focus, semantics or body scroll) and keeps its draft state. A detented primary animates to the `full` detent over `durMedium` 220 ms, `decelerate`, and stays at `full` after the second layer closes. The second layer's body blocks start their stagger as it arrives. |
| Layer two size (detented) | Fixed (not draggable): fraction = `0.93 - (s5 + s1/2) / viewportHeight`, i.e. its top edge sits 22 px (`s5` 20 + 2) below the full-detent top; clamped between 0.46 and 0.93. Layer two cannot be dragged or resized. A content-fit layer two follows the content-fit rule, capped at the second layer's fraction. |
| Dismissal order | Layer two closes first for Back, barrier, and pull-down; then the route. |
| Pull to close | Native route drag is disabled. The stack tracks a downward pull while the active body is scrolled to the top: cumulative downward travel of `s9` (56) dismisses the active layer (layer two closes; on layer one it calls the route's `dismiss`). |
| `canDismiss` guard | When provided, Back and header dismissal on layer one only proceed if it returns true; barrier and pull dismissal are then disabled. |
| Focus | Focus moves into layer two; closing restores the prior focus on layer one (or the layer one scope). |
| Resources | `onDispose` on a secondary layer runs exactly once on close, replacement or stack disposal. |
| Layer opener | `registerLayerOpener((openLayer) {...})`; `openLayer(builder)` where `builder(closeLayer)` returns an `AuraSheetLayer`. |

`showAuraSheetStack<T>(context, barrierLabel, primaryBuilder(context, dismiss), registerLayerOpener, useRootNavigator, isDismissible, enableDrag, canDismiss)`: same barrier (the page dim; half of it under a sheet of glass, `AuraSheet.scrimOf(context)`) and route motion as `showAuraSheet`.

## Content guidelines
- Head is the identity (title, subtitle, status). Body is flat facts and rows; no cards in cards.
- Footer only when the record offers actions the person's capabilities earn; omit it entirely otherwise.
- A guided sheet that changes step in place shares one step controller across header, body and actions.
- A workflow deeper than two layers belongs on a full screen.

## Example
```dart
showAuraSheet<void>(
  context,
  barrierLabel: 'Time off request details',
  builder: (_) => AuraSheet(
    head: AuraSheetHeader(...),
    body: const [AuraDefinitionRow(term: 'Status', value: 'Approved')],
    footer: AuraSheetActions(primary: AuraSheetAction(...)),
    fitContent: true,
  ),
)
```

Neutral equivalent: modal {scrim, the page dim; surface bottom-anchored, top radius 20} > grabber 32x4 > head (20 side padding, 12 vertical) > scroller (12 inset) > footer (12 top, 24 bottom, 20 sides).

## Related
- [AuraSheetHeader](sheet-header.md), [AuraSheetActions](sheet-actions.md), [AuraActionSheet](action-sheet.md), [AuraConfirmDialog](confirm-dialog.md), [AuraFullScreenModal](full-screen-modal.md)
- [Overlays foundation](../../foundations/overlays.md), [Motion](../../foundations/motion.md), [Radii and surfaces](../../foundations/radii-elevation-surfaces.md)
