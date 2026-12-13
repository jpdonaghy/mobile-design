---
id: toast
kind: component
family: banners-and-alerts
name: "AuraToast"
summary: "A short message that appears after you do something, then goes away."
status: review
size: L
logic: true
glass: true
deps: [banner, icon, pressable, glass]
---
# AuraToast

> A short message that appears after you do something, then goes away.

| | |
|---|---|
| Category | Banners and alerts |
| Tier | Composite (presented in an overlay above content; not part of the layout) |

## Purpose
A small dark message that floats above the page, holds for a moment, then leaves. It tells people what they did a moment ago, or shows work in progress that turns into done or failed.

**Use when**
- Something people did has worked and they should know.
- People can undo what they did for a moment.
- Work has started and will finish or fail soon.

**Don't use when**
- The message is about the whole page and has to stay. Use [Banner](banner.md).
- It is about one thing on the screen. Use [Inline alert](inline-alert.md).
- People have to choose before going on. Use a dialog or [Action sheet](../09-overlays/action-sheet.md).

## Anatomy
1. **Pill surface** - rounded dark container with a 1 hairline border and a level-2 shadow.
2. **Leading glyph** - a 20 tone icon, or a 16 indeterminate spinner while `working`. Optional (`hideIcon`).
3. **Message** - wraps, no truncation.
4. **Action pill** (optional) - outlined pill with a text label.
5. **Close (X)** (optional) - only for explicit persistence.

Body (glyph + message) is one group; action and close are separate sibling controls with their own hit areas. There is no accent rail and no countdown ring.

Part ids, back to front: `pill-surface`, `press-layer`, `focus-ring`, `leading-glyph`, `message`, `action-pill`, `close`.

## Variants
Tone is carried by the leading glyph color only. The glyph colors come from the DARK theme set regardless of the app brightness, so they read on the charcoal pill.

| Tone | Default glyph | Glyph color (same in light and dark app) |
|---|---|---|
| `neutral` (default) | `bell` | dark `ink.secondary` `#DCDFE9` |
| `info` | `spark` | dark `info.color` `#A8BFFF` |
| `success` | `check` | dark `positive.color` `#8BD5AD` |
| `warning` | `clock` | dark `warning.color` `#FFC17B` |
| `danger` | `close` | dark `negative.color` `#FFABA6` |
| `brand` | `sparkle` | dark `brand.primary` `#F0F2F6` |

While `working` the glyph is replaced by a spinner in `ink.onInverse` (`#FFFFFF`); `icon` and `hideIcon` have no effect then. `icon` otherwise overrides the tone glyph; `hideIcon` removes the glyph column (and its 12 gap).

Placement: `bottom` (default) and `top` (explicit opt-in).

## Sizes / Dimensions
| Part | Value |
|---|---|
| Surface fill | `surfaces.inverse`: light `#121524` / dark `#26293D` (dark in both themes) |
| Border | 1, `ink.onInverse` `#FFFFFF` @ 8% (lifts the pill off a near-black canvas) |
| Radius | `radius.lg` (soft 20; sharp 8; pill 28) |
| Shadow | `shadows.level2`: 0 2 4 rgba(15,18,26,.051) + 0 6 18 rgba(15,18,26,.0588) |
| Padding | 16 horizontal (`s4`), 12 vertical (`s3`) |
| Glyph | icon 20; spinner box 16 (`s4`), stroke 2 |
| Gap glyph to message | 12 (`s3`) |
| Message | `body` 16/24 · 400, color `ink.onInverse` `#FFFFFF`, wraps, no max lines |
| Gap message to action | 12 (`s3`) |
| Layout | The glyph centres on the message's first line; the action and the close centre on the pill. |
| Action pill | min height 44; radius pill (999); border 1 `ink.onInverse` @ 40%; padding 12 horizontal (`s3`) x 8 vertical (`s2`); label `label` 16/24 · 500 `ink.onInverse`. Visual height 40 within a 44 tap area |
| Gap to close | 8 (`s2`), from the action or, without one, from the message |
| Close | glyph `close` 16 (`s4`) in `ink.onInverse`; 44x44 tap target (`touchTarget`) |
| Minimum pill height | 48 (24 text + 24 padding) without action or close; 68 with an action or a close (44 + 24 padding) |
| Stack width | parent overlay width minus 16 (`s4`) on each side; no max width |

## States
| State | Visual |
|---|---|
| Default | As above. |
| Working | Spinner replaces glyph; holds indefinitely; no close unless `persistent: true`. |
| Morphed (via `update`) | Glyph, text and action crossfade in place over 200 ms; the pill (surface, border, shadow) stays. |
| Close pressed | Compress: scales to 0.97 plus 6% `ink.primary` wash; instant in, 120 ms ease-out release; selection haptic. |
| Action / body pressed | `ink.onInverse` at `affordance.tintOpacity`; instant in, 120 ms `easeOut` release; selection haptic. |
| Dragging | Follows the finger in the dismiss direction; opposite direction moves at 0.28x. |
| Paused | Clock pauses while any pointer is down on the toast, restarts (resumes) on release or cancel. |

## Layout & behaviour

### Placement and clearance
- Hosted in an overlay. One stack per overlay, chosen by the overlay scope (`AuraOverlayScope.rootOverlay(context)`); the root overlay by default.
- **Bottom** (default): column anchored to the bottom, left/right 16. Distance from the bottom edge = `max(keyboardInset + safeAreaBottom, obstructionExtent, focusedFieldExtent) + 8 (s2) + edgeInset`. `edgeInset` is the largest `edgeInset` among the visible bottom toasts.
- **Top** (explicit): column anchored `safeAreaTop + 8 (s2) + edgeInset` from the top, left/right 16.
- **Obstructions** (see below) raise the bottom base so toasts sit above the nav pill, sheet footer and pinned page footer.
- **Focused field**: while the keyboard is open, if a focused field overlaps the bottom stack and the lifted stack still fits (`extent + gap + stackHeight <= overlayHeight - safeAreaTop`), the base rises to clear the field's top. Otherwise it is ignored.
- Placement is fixed for the life of a request.

### Stacking and queue
- At most **3** visible across both placements combined; one shared FIFO queue. Extra calls wait and present as slots free (strict head-of-line; a one-frame delay before the next enters so the reflow reads separately).
- Oldest sits nearest its edge; newer toasts stack inward. Gap between toasts 8 (`s2`).
- Space guard: if `topStackHeight + bottomStackHeight > overlayHeight - safeAreaTop - bottomBase - 16 (s4)`, no further toast is admitted until it fits. It reads only the stacks already on screen, since a waiting toast cannot be measured until it is shown.
- When one leaves, survivors slide into its slot as a continuing transition (never re-enter).

### Timing
- Default hold **5 s**; **8 s** when an action is present; `duration` overrides. The hold starts when the toast comes on screen. `dismissed` completes when the exit fade ends.
- `persistent: true` or `working: true` hold indefinitely. `persistent` shows the close X (requires a localized close label); `working` alone shows no X.
- The clock pauses while a finger is down, resumes on release. An `update` restarts the clock (leaving `working` without re-asserting `persistent` drops persistence).
- No countdown indicator.

### Dismissal
Each request resolves exactly once with a reason (`AuraToastDismissReason`):
`timeout`, `swipe`, `close`, `action`, `programmatic` (handle `dismiss()`, including queued or never-mounted), `overlayDisposed` (overlay torn down).
- **Swipe**: vertical drag; direction follows entry: up for top, down for bottom. Commits at >= 40 px of drag; otherwise springs back (220 ms, easeOutBack). Dragging the wrong way is rubber-banded at 0.28x.
- **Action**: tapping the action latches reason `action`, runs `onAction`, then dismisses (even if the callback throws).
- A body `onTap` never dismisses on its own.
- Route-agnostic: toasts are not dismissed on navigation; the caller uses the handle.
- Actionable toasts should not rely on auto-dismiss alone (WCAG 2.2.1): use `persistent: true` when the action is the only way to finish (e.g. Undo).

### Obstruction registry (`AuraToastObstruction`, internal)
A pass-through wrapper (no layout, semantics or hit-test change) that registers its visible bounds with a per-overlay registry. Aura wraps its bottom-anchored surfaces: the nav pill, the sheet footer and the page footer. The toast stack takes `max over obstructions of (overlayHeight - obstruction.top)` as its bottom clearance and re-measures on layout change, route animation end, focus change and registration change. It ignores obstructions that are unmounted, not in the same overlay, or in an inactive (ticker-disabled) subtree. A custom bottom bar on another platform should do the same: report its top edge so toasts sit above it.

## Motion
| What | Duration | Curve |
|---|---|---|
| Enter | 260 ms | cubic-bezier(0.34, 1.32, 0.48, 1) (overshoots and settles): opacity 0 to 1 (clamped), scale 0.97 to 1, translate 10 from the edge (down-to-up for bottom, up-to-down for top) |
| Morph (content crossfade in place) | 200 ms | ease-out in, ease-in out; outgoing content overlaps incoming; height never jumps |
| Exit | 140 ms | linear, opacity only, no movement |
| Reflow (survivors) | 220 ms | cubic-bezier(0.22, 1, 0.36, 1): collapse of the departed toast's height, anchored to its edge |
| Swipe spring back | 220 ms | easeOutBack |
| Press release (close) | 120 ms | cubic-bezier(0.2, 0.7, 0.2, 1) |

Reduced motion: enter is 120 ms ease-out with opacity only (no translate, no scale, no overshoot); morph instant; exit fades then removes at once (no animated reflow).

## Accessibility
- The toast is a live region with the message as its label; glyph and visible text are excluded from the tree so it is read once. Outgoing crossfade content is excluded.
- Message, action, close and whole-toast activation are independent nodes. Action and close are buttons; the close label is caller-localized and required.
- Whole-toast `onTap` is a button node over glyph + message only, requires a non-empty `semanticLabel`, and may coexist with the close X.
- The action, the close button and the tappable body take keyboard focus. Their rings are `ink.onInverse`: the action and the close 2 outside, the body inset `s1`.
- Tap targets: action >= 44 high; close 44x44.
- Text is `ink.onInverse` white on `#121524` / `#26293D`.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `pill-surface` | A pane in the pill's shape, tinted `surfaces.inverse` at 0.7: dark glass in both themes. The 1 px border and the level 2 shadow are not drawn |
| `leading-glyph`, `message`, `action-pill`, `close` | As above, on the pane, in the on-inverse ink |
| `press-layer`, `focus-ring` | As above |

- **Contrast.** At 0.7 the message keeps 4.5:1 over a white page, the worst that can lie behind it (measured 6.8:1 in light and 5.5:1 in dark). The tone glyphs keep 3.0:1 or more there (info 3.04:1 and danger 3.06:1 in dark).
- **In and out, the morph, the swipe, the reflow.** As above. The pane follows the pill's box, scale and opacity, and on every frame the pill moves it reads the page where the pill now stands.
- **Joining.** A toast does not join other glass; it rests 8 clear of a bar, as above.
- **Behind it.** Whatever its overlay covers: the page, and a sheet or bar if it stands over one.
- **Stands in.** Glass is drawn only where the page is declared behind the toast, transparency is on and more contrast is not asked for. Otherwise the toast is drawn as above.
- Estimated: every number here. No reference picture has been measured for the toast.

## API

### `AuraToast` (renderer)
Production code calls `showAuraToast`, which owns placement, stacking, timing and dismissal. `AuraToast` only draws the toast.

| Name | Type | Default | Purpose |
|---|---|---|---|
| `message` | `String` | required | Text. |
| `tone` | `AuraBannerTone` | `neutral` | Glyph color/default glyph. |
| `icon` | `AuraIconName?` | tone glyph | Override glyph (ignored when working). |
| `hideIcon` | `bool` | `false` | Hide glyph (not while working). |
| `working` | `bool` | `false` | Spinner state. |
| `actionLabel` / `onAction` | `String?` / `VoidCallback?` | null | Outlined action pill; given together. |
| `morphDuration` | `Duration` | 200 ms | Content crossfade; zero disables. |
| `showClose` | `bool` | `false` | Close X; requires `closeSemanticLabel`. |
| `closeSemanticLabel` / `onClose` | `String?` / `VoidCallback?` | null | Close control. |
| `onTap` / `semanticLabel` | `VoidCallback?` / `String?` | null | Whole-toast activation; label required; exclusive with the action. |

### `showAuraToast(context, ...)` returns `AuraToastHandle`
`message` (required), `tone = neutral`, `icon`, `hideIcon = false`, `working = false`, `actionLabel`, `onAction`, `duration` (default 5 s / 8 s with action), `persistent = false`, `placement = AuraToastPlacement.bottom`, `edgeInset = 0` (finite, >= 0, additive), `onTap`, `semanticLabel`, `closeSemanticLabel` (required when `persistent`), `onDismissed(reason)` (called once, after the `dismissed` future completes).

`showAuraToastOnOverlay(overlay, ...)`: same parameters except `hideIcon`; for callers above the navigator's overlay (app-wide listeners). Reduced motion is read from the overlay's media settings.

Rules (asserted): `actionLabel` and `onAction` together; `onTap` excludes the action pair and needs `semanticLabel`; `persistent`/`showClose` need a non-empty close label.

### `AuraToastHandle`
- `isActive` - queued or on screen and not leaving.
- `dismissed` - `Future<AuraToastDismissReason>`; resolves exactly once.
- `dismiss()` - reason `programmatic`.
- `update({message, tone, icon, clearIcon, working, actionLabel, onAction, clearAction, onTap, semanticLabel, clearActivation, persistent, duration, closeSemanticLabel, clearCloseSemanticLabel})` - morphs in place; omitted fields stay; a `clear*` flag cannot be combined with its replacement; the candidate state is validated whole and an invalid update changes nothing; restarts the hold clock.

### Enums
`AuraToastPlacement { top, bottom }`; `AuraToastDismissReason { timeout, swipe, close, action, programmatic, overlayDisposed }`; tone uses `AuraBannerTone`.

## Content guidelines
- Past-tense confirmation, short ("Copied", "Punched out · 8h 12m"). Working text ends in an ellipsis ("Recording punch…").
- Action is one verb ("Undo", "Retry"). Use `persistent` with a localized close label when an action is the only way to complete the task.

## Example
```dart
final toast = showAuraToast(context, message: 'Recording punch…', working: true);
toast.update(tone: AuraBannerTone.success, message: 'Punched out · 8h 12m', working: false);
```

## Related
- [banner.md](banner.md) (message-component decision table), [inline-alert.md](inline-alert.md)
- [../../foundations/motion.md](../../foundations/motion.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md)
