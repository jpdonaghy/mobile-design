---
id: motion
kind: foundation
name: "Motion"
summary: "How long things take to move, how they ease, and what changes when motion is off."
status: spec
---
# Motion

> How long things take to move, how they ease, and what changes when motion is off.

Related: [interaction-and-accessibility](interaction-and-accessibility.md) (press affordance), [radii-elevation-surfaces](radii-elevation-surfaces.md#paper-tokens) (paper art motion), [spacing-and-layout](spacing-and-layout.md).

Global constants: motion tokens are not axis-driven; they do not change with palette, density, radius, card style or brightness. Durations are in milliseconds, distances in logical px.

## Principles

- Surfaces arrive quickly and settle softly. No overshoot, no spring, no bounce.
- Press-in is instant (0 ms); only the release animates (asymmetry rule): animating press-in makes the app feel deaf.
- The one sanctioned idle motion is the pulse of a live dot (`badgePulse`): the ring around a live badge dot, and the unread dot of a quick link.
- Short sequences stagger by `stagger` per item so a set reads as the record assembling, not items flying in.
- Motion never carries meaning alone; state is also in color, text or shape.
- Selection and activity states are carried by color/background, not by animating type weight.

## Curves

All are cubic Beziers with control points (x1, y1, x2, y2) on the unit square; progress is the CSS `cubic-bezier` value.

| Curve | Value | Use | Token path |
|---|---|---|---|
| `easeOut` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Press release (and Assistant transitions). Quick start, soft stop | `affordance.easeOut` |
| `decelerate` | `cubic-bezier(0, 0, 0.2, 1)` | A whole surface travelling a known distance to a known rest: sheet rise, pill fill, snap-scroll. Enters fast, settles soft, no overshoot | `motion.decelerate` |
| `settle` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | Content reveal (fade + short rise): quick take-off that flattens hard through the final third so items glide the last pixels. Use many small items in a stagger | `motion.settle` |
| `standard` | `cubic-bezier(0.4, 0, 0.2, 1)` | Non-physical interpolation: color and other state turns | `motion.standard` |
| `accelerate` | `cubic-bezier(0.4, 0, 1, 1)` | A surface leaving the viewport: exits quickly without overshoot | `motion.accelerate` |
| `assistantEaseInOut` | `cubic-bezier(0.4, 0, 0.6, 1)` | Assistant loop curve (symmetric ease in-out) | `motion.assistantEaseInOut` |

`assistantLinear` is a linear curve (identity) used for continuous Assistant loops.

## Durations

| Token | Value | Use |
|---|---|---|
| `durFast` | 120 ms | Release ease after a press; short transitions (`affordance.durFast`; the Assistant fast clock equals it) |
| `durReveal` | 160 ms | One content block's fade-and-rise window while its parent surface is arriving; shorter than `durMedium` so a small cascade fits inside the surface transition |
| `durBase` | 180 ms | Control-state travel: switch thumb, binary-choice thumb, badge label cross-fade |
| `durMedium` | 220 ms | A surface's arrival: bottom-sheet rise, barrier fade; segmented-control thumb; Assistant shared navigation clock |
| `durSlow` | 320 ms | Content settling after the surface arrives (per-item reveal) and swapping one settled body for another; the single duration for "one composed thing changing" |
| `stagger` | 40 ms | Per-item delay (maximum) for staggered reveals |
| `tapBeat` | 73 ms | Pause between a selection haptic and the surface it opens beginning to move (a third of `durMedium`); skipped under reduced motion |
| `searchDebounce` | 500 ms | Wait after the last keystroke before a search commits a query that costs a round trip. Not an animation: ignores reduced motion |
| `badgePulse` | 1600 ms | The pulse of a live dot (the one idle motion): the ring round a live badge dot, the unread dot of a quick link |

Distances: `rise` = 10 px (how far revealed content lifts from as it fades in; kept generous because a shorter lift reads as a flicker, the `settle` curve does the softening).

### Reveal recipe

A surface arrives over `durMedium` with `decelerate`; its content blocks then fade and rise by `rise` px with `settle`, each in a `durReveal` window, offset by `stagger` per item, so the cascade finishes within the arrival. A settled body swapping for another uses `durSlow`.

### Routes and sheets

| Token | Value | Use |
|---|---|---|
| `routeEnter` | 240 ms | Full-screen route entering from the logical trailing edge |
| `routeExit` | 200 ms | Symmetric reverse of `routeEnter` |
| `routeTravel` | 48 px | Logical horizontal distance travelled by a route (from the trailing edge) |
| `routeContentStagger` | 60 ms | Delay between section reveals after a route arrives |
| `navSheetIn` | 320 ms | Workspace sheet slide-up (= `durSlow`) |
| `navSheetScrim` | 250 ms | Workspace sheet scrim fade, and reverse |

### Component-owned durations and scales

| Token | Value | Use |
|---|---|---|
| `segmentedControlThumb` | 220 ms | Segmented-control thumb translation (= `durMedium`) |
| `segmentedControlLabel` | 150 ms | Segmented-control label color transition |
| `navTint` | 200 ms | Navigation tint transition |
| `compositionMount` | 400 ms | Composition bar: one track draw on mount |
| `compositionMorph` | 450 ms | Composition bar: segment-width morph |
| `compositionValueTween` | 280 ms | Composition bar: numeral tween after data changes |
| `dotScaleMove` | 500 ms | Dot scale: mount and data-position travel |
| `stepReveal` | 270 ms | A step's content arriving inside a sheet or modal: fade and rise |
| `stepTravel` | 6 px | How far a step's content lifts as it leaves and rises as it arrives |
| `sheetResize` | 240 ms | A sheet growing or shrinking to fit its content |
| `progressFill` | 360 ms | Progress bar: the fill travelling to a new value, on `easeOut` |
| `progressSweep` | 1400 ms | Progress bar: one pass of the band while the amount is unknown |
| `ringFill` | 500 ms | Progress ring: the arc travelling to a new value, on `easeOut` |
| `skeletonShimmer` | 1680 ms | Skeleton: one pass of the shimmer |
| `spinnerCycle` | 1333 ms | Spinner: one cycle |
| `waitDelay` | 1000 ms | How long a wait runs before a spinner on its own shows, or a loading region is announced |
| `actionMenuEnterScale` | 0.92 | Action menu enters scaling up from this |
| `actionMenuExitScale` | 0.95 | Action menu exits scaling down to this |
| `actionMenuEnterRise` | 4 | Action menu entry vertical travel (px) |
| `actionMenuExitRise` | 3 | Action menu exit vertical travel (px) |
| `dialogEnterScale` | 0.96 | Confirm dialog fades and scales up from this as it arrives |
| `dialogNudgeScale` | 1.02 | Peak scale of the nudge a scrim tap gives the confirm dialog (it does not dismiss; it nudges) |

## Assistant motion

Assistant (the conversational surface) has its own clocks. Clocks alias core tokens where noted.

### Clocks and transitions

| Token | Value | Use |
|---|---|---|
| `assistantDurFast` | 120 ms | Assistant's fast clock for press release and other short transitions. |
| `assistantDurBase` | 180 ms | Assistant's base clock for selection and disclosure morphs. (= `durBase`) |
| `assistantDurSlow` | 240 ms | Assistant's slow clock for folds and other deliberate transitions. (= `routeEnter`) |
| `assistantSharedClock` | 220 ms | Assistant edge-on-scroll and shared navigation clock. (= `durMedium`) |
| `assistantReveal` | 270 ms | Assistant thread-node fade-and-rise entrance. |
| `assistantRoutePanelRise` | 336 ms | Assistant route rise and history-panel entrance. |
| `assistantAnswerStartDelay` | 260 ms | Delay before the first answer block follows a closing progress trail. |
| `assistantAnswerBlockGrow` | 240 ms | Outer answer-block height growth. (= `assistantDurSlow`) |
| `assistantAnswerBlockInnerDelay` | 180 ms | Delay from answer-block growth to its inner fade-and-rise. (= `assistantDurBase`) |
| `assistantAnswerBlockInnerReveal` | 240 ms | Inner answer-block fade-and-rise. (= `assistantDurSlow`) |
| `assistantAnswerBlockUnclipDelay` | 600 ms | Time after block growth begins before overflow clipping is released. |
| `assistantFeedbackDelay` | 180 ms | Delay before settled feedback takes the turn foot. (= `assistantDurBase`) |

### Streaming dwell

| Token | Value | Use |
|---|---|---|
| `assistantAnswerTextDwellBase` | 600 ms | Base dwell before the next streamed text answer block may reveal. |
| `assistantAnswerTextCharacterPace` | 9 ms | Additional dwell contributed by each character in a streamed text block. |
| `assistantAnswerTextDwellCap` | 3400 ms | Maximum dwell before the next streamed text answer block may reveal. |
| `assistantAnswerNonTextDwell` | 560 ms | Dwell before the next non-text answer block may reveal. |

### Distances

| Token | Value | Meaning |
|---|---|---|
| `assistantContentRevealDistance` | 6 | Assistant thread-node reveal distance in logical pixels. |
| `assistantRoutePanelTravel` | 16 | Assistant route and panel rise distance in logical pixels. |

Curves: `assistantEaseOut` (= `easeOut`), `assistantEaseInOut`, `assistantLinear` (see Curves).

## Reduced motion

When the platform's reduce-motion / disable-animations setting is on:

| Area | Behaviour |
|---|---|
| Press feedback | Release duration 0 (no ease); `tapBeat` is skipped so `onTap` fires immediately |
| Control-state travel | Switch, binary choice, selection controls, week picker, multi-select, fixed-percent picker: transition duration 0 (snap) |
| Badge | Label cross-fade duration 0; live-dot pulse stops and holds a still frame |
| Skeleton | Shimmer stops; shows the static base fill (`surfaces.surface2`, highlight `hairlines.line`) |
| Sheet and side panel | Resize / enter / exit durations 0 (the surface appears in place) |
| Screen | Scroll-to-target jumps instead of animating; sliding shifts snap to 0 |
| Progress spinner | Holds still at an arc of `spinnerStillValue` (0.75) |
| Progress bar and ring | The fill and the arc jump to a new value. The bar's band is not drawn: the track stays empty |
| FAB | Press scale and resize durations 0 |
| Guide, quick links, list row (leading swap) | The component reads the setting and shows the end state without animating |
| Paper art | One-shot entrance motion snaps to its complete rest pose |
| Not affected | `searchDebounce` (a wait, not an animation) |

Rules for any new motion: read the setting; replace motion with a state change, never remove the information; nothing flashes more than three times a second.

## Appendix: CSS custom properties (gallery export)

| CSS property | Token | Value |
|---|---|---|
| `--aura-dur-fast` | `durFast` | `120ms` |
| `--aura-dur-base` | `durBase` | `180ms` |
| `--aura-dur-medium` | `durMedium` | `220ms` |
| `--aura-dur-slow` | `durSlow` | `320ms` |
| `--aura-ease-out` | `easeOut` | `cubic-bezier(0.2, 0.7, 0.2, 1)` |

## Reconciliation notes
- `assistantDurSlow` is `routeEnter` (240 ms), and `assistantDurBase` is `durBase` (180 ms).
- The reduced-motion table lists components that read the platform setting; per-component specs state the exact behaviour.
