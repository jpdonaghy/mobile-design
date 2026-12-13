---
id: slide-confirm
kind: component
family: buttons
name: "AuraSlideConfirm"
summary: "Confirms a serious action when people slide a handle across."
status: review
size: L
logic: true
glass: true
deps: [icon, glass]
---
# AuraSlideConfirm

> Confirms a serious action when people slide a handle across.

| | |
|---|---|
| Category | Buttons |
| Tier | Composite · Inset |

## Purpose
A slider that people drag across to confirm. Letting go early snaps it back. Crossing the line confirms once. Success shows only when the app reports it, and screen readers get a button instead.

**Use when**
- People confirm a serious action, like clocking out.
- People confirm removing a record for good, inside a red panel in a sheet.

**Don't use when**
- It is an ordinary form submit. Use [Button](button.md).
- It would float in a sheet with no panel around it.
- A second confirmation dialog would follow. The slide is the confirmation.

## Anatomy
1. **Warning** (optional) — advisory strip above the track.
2. **Track** — 60 tall pill with soft fill and 1 px tinted border; clips its content.
3. **Label** — centred text in the track (slide prompt, then processing label).
4. **Thumb** — 50 px circle with a glyph, inset 5 px, draggable along the track; coloured shadow.
5. **Record caption** — one centred line under the track ("Records ..." -> "Recorded ...").

Part ids, back to front: `warning`, `track`, `focus-ring`, `label`, `thumb`, `glyph`, `spinner`, `record-caption`.

## Variants (`AuraSlideConfirmTone`) and phases

Palette `cool`, light / dark. Border alpha is applied to the colour.

| Part | `brand` (default) | `danger` | `success` phase (either tone) |
|---|---|---|---|
| Track fill | `brand.soft` `#F0F2F6` / `#26293D` | `negative.soft` `#FFE5E7` / `#351B22` | `positive.soft` `#DFF6EB` / `#102A22` |
| Track border (1 px) | `brand.primary` @ 22% (`#121524` / `#F0F2F6`) | `negative.color` @ 30% (`#820500` / `#FFABA6`) | `positive.color` @ 30% (`#026035` / `#8BD5AD`) |
| Thumb fill | `brand.primary` `#121524` / `#F0F2F6` | `negative.color` `#820500` / `#FFABA6` | `positive.color` `#026035` / `#8BD5AD` |
| Thumb glyph / spinner | `brand.ink` `#F0F2F6` / `#121524` | `surfaces.paper` `#F8F9FB` / `#13151D` | `surfaces.paper` |
| Thumb shadow | `brand.primary` @ 40%, offset (0, 3), blur 10 | `negative.color` @ 40%, offset (0, 3), blur 10 | (still the tone colour of the shadow: brand/danger) |
| Label colour | `brand.press` `#393D50` / `#C1C5D0` | `negative.color` | label hidden (opacity 0) |
| Record caption | `ink.secondary` `#26293D` / `#DCDFE9` | same | same |

Phases (`AuraPunchCommitPhase`): `ready` (idle, enabled), `submitting`, `refreshing` (both "processing": spinner, thumb parked at end), `success`, `failure`.

## Sizes / Dimensions

| Item | Value |
|---|---|
| Track height | 60 (full available width) |
| Track radius | `radius.pill` 999 |
| Thumb | 50 x 50 circle |
| Thumb inset | 5 (`(60 - 50) / 2`) from start, top |
| Max travel | `trackWidth - 50 - 5 - 5` = `trackWidth - 60` |
| Glyph | 22 (chevron at rest; check on success) |
| Processing spinner | 20 (`s5`), stroke 2, in the thumb glyph colour |
| Label horizontal padding | 60 each side (track height) |
| Label type | `uiFamily` 15 / line-height 1.2 / 700, one line, ellipsis, centred (`body` size token 15) |
| Gap track -> caption | 9 |
| Caption type | the theme's family, 12 / 1.2 / 600, tabular figures, centred |
| Warning | padding 12 (`s3`) horizontal, 9 vertical; radius `radius.md` (14); fill `warning.soft` `#FCECDB` / `#332319`; border 1 px `warning.color` @ 25% (`#772900` / `#FFC17B`); clock icon 20 in `warning.color` + 8 gap; text 12/1.2 · 700 `warning.color`; 10 gap below to the track |
| Commit threshold | 78% of travel |

Touch target: the draggable region is the 50 px thumb only; there is no 44/48 inflation and the track itself is not draggable.

## States

| State | Visual / behaviour |
|---|---|
| Ready | Thumb at start; label fully visible; drag enabled. |
| Focused (keyboard) | A focus ring around the track, outside its edge and drawn over no layout. It takes the danger colour on the danger tone. Enter or Space completes the slide, as a full drag does. |
| Dragging | Thumb follows the finger 1:1 (no animation); label fades with progress (`opacity = clamp(1 - progress / 0.6, 0, 1)`, so gone at 60%). |
| Release below 78% | Thumb snaps back to start (240 ms decelerate), no callback. |
| Release at or above 78% (or assistive activation) | Thumb animates to the end, `HapticFeedback.mediumImpact` fires, `onConfirm(model.value)` is called once; the control then ignores input (`submitted`). |
| Processing (`submitting` / `refreshing`) | Thumb parked at end with spinner; label shows `processingLabel` (fallback `slideLabel`) at full opacity. Input disabled. |
| Success | Track/thumb turn positive; label hidden; check glyph pops (scale 0.6 -> 1.15 -> 1); caption becomes `confirmationLabel` (fallback `recordLabel`). |
| Failure | Thumb returns to start; input stays **disabled** until the model returns to `ready` (a fresh `ready` phase, or a changed `value`, resets progress and the submitted latch). |
| Disabled (`onConfirm == null`) | Not draggable; outlined: track fill `surfaces.surface2`, 1 px `hairlines.line` border, thumb and label `ink.quaternary`, glyph `surfaces.paper`; semantics disabled. |
| Built already processing | Thumb starts at the end. |

## Layout & behaviour
- Fills the parent's width; the thumb travels along the logical start -> end axis. In RTL the thumb starts at the right and drag deltas are inverted (progress = directional delta / maxTravel, clamped 0..1).
- Interaction: pan on the thumb (start, update, end, cancel). Cancel is treated like end (evaluates threshold).
- The component is controlled: crossing the threshold calls `onConfirm`; success visuals wait for `model.phase == success`. The callback fires at the completed snap so transport begins immediately.
- A `warningLabel` (advisory only) shows above the track; the slide itself is the confirmation.
- Contained use only: place inside a panel (a destructive sheet body).

## Motion

| What | Duration | Curve |
|---|---|---|
| Thumb drag | 0 ms (direct manipulation) | none |
| Thumb snap back / settle at end | 240 ms | `decelerate` `cubic-bezier(0.0, 0.0, 0.2, 1.0)` |
| Track and thumb colour/tone change | 240 ms | `standard` `cubic-bezier(0.4, 0.0, 0.2, 1.0)` |
| Label opacity | 120 ms (`affordance.durFast`) | default (linear) |
| Label text swap | 240 ms cross-fade | default |
| Thumb glyph swap (chevron, spinner, check) | 240 ms fade | default |
| Check glyph pop | 240 ms, scale 0.6 -> 1.15 (60%) -> 1 (40%) | `affordance.easeOut` `cubic-bezier(0.2, 0.7, 0.2, 1.0)` |
| Caption swap ("Records" -> "Recorded") | 240 ms cross-fade, stacked, centred | `easeOut` in and out |

Reduced motion: every duration above is 0 ms (check pop settles at full size immediately).

## Accessibility
- Semantics: one button, label = `semanticLabel`, enabled only in `ready` with a callback and not yet submitted; its tap action performs the commit (equivalent to a full drag). Child semantics excluded.
- The whole outcome is redundant: colour, text (labels), and semantics; tone is not the only signal.
- Provide localized `slideLabel`, `recordLabel`, `semanticLabel`.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `track` | As above. A slide confirm stands in a panel, with nothing behind it, so the track is never a pane. It no longer clips the thumb while the thumb is open. In glass it is painted as the lens's rail, `glass-rail`; its part box says where it is |
| `thumb` | A lens. At rest it is the thumb above: the 50 circle in its tone's fill. Open it is glass tinted with that fill at 0.6, so the glyph on it reads. Its fill is the part `glass-lens` |
| `label` | Beneath the lens, as above, and seen enlarged through it as the thumb passes. Painted with the track; its part box says where it is |
| `glyph`, `spinner` | Over the lens, as above. The lens does not bend or enlarge them |

- **Press.** Holding the thumb opens it: a capsule 86 wide and 74 tall, about 5 off the swollen track above and below (4.87 with `trackSwell`), its round end and the track's two arcs about one centre. The track swells, and its edge is seen bent inside the lens's wall.
- **Drag.** The open thumb follows the finger 1:1, as above. The label's fade is unchanged.
- **Let go.** At or past the threshold the thumb glides to the end and closes; below it, it glides back to the start and closes. `onConfirm` fires when the thumb first reaches the end. A move the phase asks for, such as failure's return or a reset, glides closed.
- **Processing, success, failure.** The thumb is closed and drawn as above.
- **Keyboard and assistive tech.** Completing the slide glides the thumb to the end, open as it travels.
- **Motion.** The glass springs replace `slideConfirmSettle` for the thumb's travel: it glides on `springSlide`, from rest, and the track's ends stop it. The tone, glyph and caption changes keep `slideConfirmSettle`.
- **Disabled.** No lens opens.
- **Stands in.** As the foundation says; opaque and reduced motion draw and move the control as above.
- Estimated: the open thumb's size and tint. No reference picture has been measured for the slide confirm.

## API

`AuraSlideConfirm<T>({model, onConfirm})`

| Prop | Type | Required | Purpose |
|---|---|---|---|
| `model` | AuraSlideConfirmModel<T> | yes | Labels, value, warning, tone, phase. |
| `onConfirm` | ValueChanged<T>? | yes (nullable) | Called once on commit with `model.value`. Null disables. |

`AuraSlideConfirmModel<T>`

| Field | Type | Default | Purpose |
|---|---|---|---|
| `value` | T | required | The action; changing it resets the control. |
| `slideLabel` | String | required | Prompt in the track. |
| `recordLabel` | String | required | Caption below ("Records ..."). |
| `semanticLabel` | String | required | Accessible name. |
| `phase` | AuraPunchCommitPhase | `ready` | Controlled settlement state. |
| `processingLabel` | String? | null | Label while processing. |
| `confirmationLabel` | String? | null | Caption on success. |
| `warningLabel` | String? | null | Advisory strip above. |
| `tone` | AuraSlideConfirmTone | `brand` | `brand` / `danger`. |

Enums: `AuraPunchCommitPhase { ready, submitting, refreshing, success, failure }`, `AuraSlideConfirmTone { brand, danger }`.

## Content guidelines
- `slideLabel`: an imperative short prompt ("Slide to clock out"); `recordLabel`: the receipt context ("Records 5:02 PM"); `confirmationLabel`: the settled receipt ("Recorded 5:02 PM").
- Warning is an advisory only; never add a second confirm dialog.
- The caller advances the phase on authoritative settlement, never optimistically.

## Example
```dart
AuraSlideConfirm<ClockAction>(
  model: confirmModel,
  onConfirm: submitClock,
)
```

## Reconciliation notes
- An earlier description had a fixed 420 ms optimistic receipt delay. The controlled phase replaced it.
- The thumb shadow keeps the tone colour (brand/danger) even in `success`.
- Font sizes (15 / 12) come from the `body` and `caption` sizes of the type ladder; line-height 1.2 is the `snug` line-height primitive (typography.md). These are not named type roles.

## Related
- [button.md](button.md), [pressable.md](../00-primitives/pressable.md)
- [../../foundations/motion.md](../../foundations/motion.md)
