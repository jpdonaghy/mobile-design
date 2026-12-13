---
id: motion-primitives
kind: primitive
family: primitives
name: "Motion primitives (AuraSwap, AuraStagger, AuraStepTransition, AuraRoute)"
summary: "Four ways to animate change. Swap a body, reveal items, change steps or change pages."
status: built
size: L
logic: true
deps: [pressable, icon, section-header-scope]
---
# Motion primitives (AuraSwap, AuraStagger, AuraStepTransition, AuraRoute)

> Four ways to animate change. Swap a body, reveal items, change steps or change pages.

| | |
|---|---|
| Category | Primitives (patterns) |
| Tier | Pattern |

## Motion tokens used (all palettes)

| Token | Value |
|---|---|
| `motion.durFast` | 120 ms |
| `motion.durBase` | 180 ms |
| `motion.durMedium` | 220 ms |
| `motion.durSlow` | 320 ms |
| `motion.durReveal` | 160 ms |
| `motion.stepReveal` | 270 ms |
| `motion.stagger` | 40 ms |
| `motion.rise` | 10 px |
| `motion.stepTravel` | 6 px |
| `motion.routeEnter` / `routeExit` / `routeTravel` | 240 ms / 200 ms / 48 px |
| `motion.decelerate` | `cubic-bezier(0, 0, 0.2, 1)` |
| `motion.accelerate` | `cubic-bezier(0.4, 0, 1, 1)` |
| `motion.settle` | `cubic-bezier(0.05, 0.7, 0.1, 1)` |
| `motion.assistantEaseInOut` | `cubic-bezier(0.4, 0, 0.6, 1)` |
| `easeOut` (platform) | `cubic-bezier(0, 0, 0.58, 1)`; `easeIn` `cubic-bezier(0.42, 0, 1, 1)` |

---

## AuraSwap

> Directional fade-through when one settled body becomes another (a period switch, a tab change, a filter re-narrow).

### Contract
- Props: `sortValue` (double?, a monotonic scalar that only has to *order* the swappable space; null while nothing to order, e.g. loading) and `child` (must carry a key that changes with the content).
- Identity: the displayed child key is `"<child key value>@<sortValue>"`, so a same-keyed body over a new value is a distinct child and animates. The child is wrapped in a repaint boundary.
- Direction: on update, if both old and new `sortValue` are non-null and differ: `direction = +1` if new > old (enters from the right) else `-1` (enters from the left), in either reading direction. Direction persists between swaps; the first build has none (0) and does not animate. Direction is **not mirrored for RTL** (a raw +x offset).
- Place: the bodies share a stack, and a stack hides where the swap stands in a page's column. The swap reads its own slot (`section-header-scope`, Contract 2) and tells its body the same, so a body that opens on a section header keeps the space above it that it has standing in the column itself.

### Choreography
Total duration `durSlow` 320 ms, one linear timeline `t` (0..1) per child; the in/out curves of the switcher are **linear** (the curve lives in the interval only):

| Body | Opacity | Offset (fraction of the child's own width) |
|---|---|---|
| Incoming (t 0 to 1) | 0 for t <= 0.5; then `easeOut` over t 0.5 to 1, to 1 | `lerp(direction * 0.02, 0, curved)` (2% of width) |
| Outgoing (t 1 to 0) | 1 until t = 1 then `easeIn` toward 0 over t 1 to 0.5; 0 for t <= 0.5 | same tween: moves 0 toward `direction * 0.02` |

So the outgoing body fades and slides out during the **first 160 ms**, the incoming fades and slides in during the **last 160 ms**; at the 0.5 handoff exactly one body is visible (never both: a plain cross-fade would double every line). Both are stacked top-centre (a taller outgoing body and a shorter incoming one share the same top edge, so shared leading content is not painted twice).

Reduced motion: Swap changes at once.

### Used by
`AuraDocumentDownload` (glyph swapped per status, `sortValue = status index`), the chart datum navigator inside the charts (swaps the readout when the datum changes).

---

## AuraStagger (`AuraStaggerScope` + `AuraStaggerItem`)

> A staggered content reveal: each item fades in and rises a short distance, offset from the previous item.

### Contract
- `AuraStaggerScope(itemCount, timing, settleHaptic = true, step?)` owns **one** timeline for the whole surface (so a pinned head, a scrolling body and a pinned foot cascade as one). `AuraStaggerItem(index)` anywhere beneath it animates on its slice. Outside a scope an item is inert (renders its child unchanged).
- Item index is 0-based, in reveal order (head, body, foot); it must be `< itemCount`.
- Item look: `opacity = t`, `translateY = rise * (1 - t)` = `10 * (1 - t)` px (starts 10 px below), where `t = settle(interval progress)`; both ride `motion.settle`.
- Items before their start show opacity 0 (hidden), after their end opacity 1.
- Timeline starts after the first frame (tokens resolve post-frame).

### Timing modes
Let `n = max(itemCount, 1)`, `i` = item index, `T` = timeline total.

| Mode | When it starts | Timeline | Item window | Start of item i |
|---|---|---|---|---|
| `afterArrival` (default) | After an enclosing modal route finishes (`completed`), or immediately with no route | `T = step * (n - 1) + durSlow`; `step` defaults to `motion.stagger` 40 ms (a surface may pass its own, e.g. full-screen routes use `routeContentStagger` 60 ms) | `durSlow` 320 ms | `step * i` |
| `afterRouteArrival` | Same as above (waits for the route) | `T = durMedium` 220 ms | `min(durReveal, T)` = 160 ms | `adaptive * i`, `adaptive = n == 1 ? 0 : clamp((T - 160) / (n - 1), 0, 40 ms)` (e.g. n=3: 30 ms; n>=2 never above 40 ms) |
| `withRouteArrival` | Locked to the route's animation value (progress copies the route's `animation.value`; completes at 1.0 on route `completed` or `reverse`); no route or route already complete: resolved immediately | `T = durMedium` 220 ms | 160 ms | `startDelay + adaptive * i`, `startDelay = min(stagger 40, T - 160 = 60)` = 40 ms; `adaptive = n == 1 ? 0 : clamp((60 - 40) / (n - 1), 0, 40 ms)` |

Fractions: `start_i / T`, `end_i = min(1, start_i/T + window/T)`.

Examples (comfortable): `afterArrival`, n = 5: T = 40 x 4 + 320 = 480 ms; item 0 runs 0 to 320, item 4 runs 160 to 480. `afterRouteArrival`, n = 4: adaptive = 60/3 = 20 ms; item 3 runs 60 to 220.

- Haptic: in default mode (`settleHaptic` true) one light impact fires when the timeline completes. Sheets pass `settleHaptic: false`.
- Reduced motion: the timeline jumps to its end (everything visible, no motion, no haptic).
- Modal route detection: the route's own animation is read; with no active route content resolves immediately (`withRouteArrival`) or starts immediately (others).

### Used by
`AuraSheet` ([../09-overlays/sheet.md](../09-overlays/sheet.md)) wraps its head/body/foot in a scope with `afterRouteArrival` and `settleHaptic: false` (a sliver body has `itemCount` 0); every surface built on `AuraSheet` inherits it.

---

## AuraStepTransition (`AuraStepTransitionController` + `AuraStepTransition`)

> One step of a surface becoming the next in place: the step clears, the surface resizes, the new content is revealed.

### Contract
`AuraStepTransitionController(vsync)` holds `visibility` (1 = settled, 0 = at the swap point), `isTransitioning`, `isLeaving`. `transition(context, swap)`:

```
if already transitioning: ignore the request
if reduced motion: swap(); return
isTransitioning = true; isLeaving = true
animate visibility 1 -> 0   over durFast 120 ms, curve accelerate (0.4,0,1,1)
swap()                       // must replace title, body and actions together (one setState)
isLeaving = false
wait durSlow 320 ms          // the surface resizes while the content is hidden
animate visibility 0 -> 1   over stepReveal 270 ms, curve settle (0.05,0.7,0.1,1)
isTransitioning = false
```
Total about 710 ms. `revealAfterFirstFrame(context)` starts hidden (visibility 0, transitioning) and runs only the final 270 ms `settle` reveal after the first frame; use when the first content is itself an arrival. No-op under reduced motion.

### Rendering (`AuraStepTransition`)
- Box content: wrapped in an animated size (top-centre aligned, `durSlow` 320 ms, `assistantEaseInOut` `cubic-bezier(0.4, 0, 0.6, 1)`, so the surface starts and lands at rest) around:
  - `opacity = visibility`
  - `translateY = 6 * (1 - visibility) * (isLeaving ? -1 : 1)` px: leaving content lifts up 6 px as it fades; arriving content rises from 6 px below.
  - While `isTransitioning`: input ignored and content hidden from assistive technology.
- Under reduced motion the box resizes at once.
- `AuraStepTransition.sliver`: lazy sliver content only fades (opacity = visibility); same pointer/semantics blocking; no resize (a sliver owns its extent).
- The child must carry a key that changes with the step.
- Pass the controller to `AuraSheetHeader.stepTransition` and `AuraSheetActions.stepTransition` so the title and actions move with the body and screen readers announce the new step.

### Used by
`AuraGuide` (multi-step guide), `AuraSheetHeader`, `AuraSheetActions` (accept the controller).

---

## AuraRoute

> A pushed, full-screen destination with canonical Aura motion and chrome.

### Transition
| Item | Value |
|---|---|
| Enter duration | `routeEnter` 240 ms |
| Exit (reverse) duration | `routeExit` 200 ms |
| Curve | forward `decelerate` `cubic-bezier(0, 0, 0.2, 1)`; reverse `accelerate` `cubic-bezier(0.4, 0, 1, 1)` flipped, since the clock runs backwards |
| Motion | `translateX = 48 * (1 - p) * dir`, `dir = +1` LTR, `-1` RTL (enters from the trailing edge, exits along the same axis) |
| Fade | `opacity = p` throughout |
| Reduced motion | fade only (no translation) |

### Anatomy
Part ids, back to front: `surface`, `top-bar`, `back`, `press-layer`, `focus-ring`, `chevron`, `title`, `body`.

### Surface
- Full-screen scaffold, background `surfaces.paper` (light `#F8F9FB` / dark `#13151D`), content inside the safe area; status-bar icons follow the theme (dark icons on light).
- Top bar (min height `standardTapTarget` 48, background `surfaces.paper`, no hairline): back chevron (`chevronLeft` icon, size 34, wrapped in `AuraPressable` with default `tint` treatment, `semanticLabel` default "Back", pops the route), `s1` 4 gap, title (`barTitle` 16/24 · 500, `ink.primary`, one line, ellipsis, header semantics), `padScreen` end padding (comfortable 20).
- Below the bar: the caller's body fills the rest (its own scroll, sections, actions; typically an `AuraScreen`, see [screen.md](screen.md)).
- `title` and `backSemanticsLabel` must be non-blank.

### Used by
Apps push it for full-screen destinations (use a sheet for one record or a decision about the current place). Within the library only the gallery's previews use it.

## Accessibility (all four)
Reduced motion: Stagger resolves instantly, StepTransition swaps instantly, Route fades only, Swap changes at once. Transitions never trap focus; StepTransition blocks input and semantics only for the duration of the step change.

## Related
- [../../foundations/motion.md](../../foundations/motion.md)
- [pressable.md](pressable.md)
