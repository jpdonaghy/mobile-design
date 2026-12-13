---
id: fab
kind: component
family: buttons
name: "AuraFab"
summary: "The screen's one floating action. A pill with a label, or a circle with an icon."
status: review
size: M
logic: false
glass: true
deps: [contrast-chip, icon, screen, glass]
---
# AuraFab

> The screen's one floating action. A pill with a label, or a circle with an icon.

| | |
|---|---|
| Category | Buttons |
| Tier | Atom · Inset |

## Purpose
A floating button that stays in reach of the thumb. It is a pill with a short label or a circle with one icon, 56 tall, dark on light pages and light on dark ones.

**Use when**
- The screen has one action that people repeat often.
- The button has to show live state, like the timer and status dot on a time clock screen.

**Don't use when**
- A screen needs a second floating action or a row of shortcuts. Use the quick action rail.
- It would sit inside a list, card or sheet. Only a screen holds it.
- It is the main action of a form or flow. Use [Button](button.md).

## Anatomy
1. **Hit area** — the visual plus 2 px of transparent tappable padding on every side (60 x 60 for the circle).
2. **Surface** — pill-radius container, contrast-chip fill, 1 px 12% ink edge, two-layer shadow, clips content.
3. **Face (circle)** — 24 px icon centred.
4. **Face (pill)** — optional `leading` widget, 9 px gap, label, optional 9 px gap + `detail`; all tabular.
5. **Press scale** — the surface scales to 0.95 while pressed.

The face is one part in both forms. Inside it sit `leading`, `icon` (the circle's glyph), `label` and `detail`. The press scale has no part of its own.

Part ids, back to front: `hit-area`, `surface`, `face`, `leading`, `icon`, `label`, `detail`, `focus-ring`.

## Variants (`AuraFabVariant`)

| | `pill` | `circle` |
|---|---|---|
| Size | height 56; width hugs content, min 56, max 140 (2.5 circles) | 56 x 56 |
| Content | `leading?` + `label` + `detail?` | one `AuraIconName` at 24 px |
| Content padding | start/end `(56 - 24) / 2` = 16 | none (centred) |
| Gap | 9 between leading / label / detail | n/a |
| Type | `label` 16/24 · 500, tabular figures | n/a |
| Accessible name | `semanticLabel`, else `"<label> <detail>"` | `semanticLabel` (required) |

Colours (shared; light / dark, palette `cool`). The chip is "the other brightness": charcoal by day, light at night.

| Part | Token | Light | Dark |
|---|---|---|---|
| Fill | light: `surfaces.inverse`; dark: `ink.primary` | `#121524` | `#F0F2F6` |
| Ink (label, glyph, `foregroundOf`) | light: `ink.onInverse`; dark: `surfaces.paper` | `#FFFFFF` | `#13151D` |
| Edge | chip ink @ 12%, 1 px, drawn over the content | `#FFFFFF` @ 12% | `#13151D` @ 12% |
| Shadow 1 | `surfaces.scrim` @ 18%, offset (0, 6), blur 20 | scrim `#121524` | scrim `#0B0D14` |
| Shadow 2 | `surfaces.scrim` @ 10%, offset (0, 2), blur 6 | same | same |
| Chip status colours (for leading dots) | positive / warning / muted | `#8BD5AD` / `#FFC17B` / `#DCDFE9` | `#026035` / `#772900` / `#26293D` |

Shadow blur values are logical blur radii (CSS `blur-radius` equivalents; Gaussian sigma = radius / 2).

## Sizes / Dimensions

| Item | Value | Token |
|---|---|---|
| Height / circle diameter | 56, constant across densities | `spacing.s9` (`AuraFab.extentOf`) |
| Glyph (circle icon; pill leading glyph size to use) | 24 | `spacing.s6` (`AuraFab.glyphOf`) |
| Pill horizontal padding | 16 each side | `(extent - glyph) / 2` |
| Pill max width | 140: 2.5 times the circle. Enlarged text raises it by the same factor | `extent × 2.5` |
| Content gap | 9 | fixed |
| Edge width | 1 | fixed |
| Radius | pill | `radius.pill` 999 (full round; same in every radius setting) |
| Hit padding | 2 each side -> 60 x 60 for the circle | `spacing.s1 / 2` (`AuraFab.hitInsetOf`) |
| Resize (on face change) | 240 ms | fixed |

The circle is exactly the pill's rounded end: the glyph sits in the same place in both.

## States

| State | Visual |
|---|---|
| Default | Chip fill, ink, shadow. |
| Pressed | Whole surface (including shadow) scales to **0.95**, instantly on touch-down; eased back over 120 ms on release. No tint wash, no colour change, no haptic. |
| Disabled (`onPressed == null`) | Outlined: fill `surfaces.surface2`, 1 px `hairlines.line` border, label/glyph `ink.quaternary`, no shadow; no press scale, semantics `enabled: false`. |
| Face change | The surface animates its size over 240 ms; it grows/shrinks toward the logical start (anchored at the end edge). |
| Hover | Pointer only: the same wash the shared pressable draws, the control's content colour at `affordance.hoverMix` (4%), replaced by the press. It is drawn over the surface inside its clip, since the button has its own press. |
| Focus | After a key: the canonical ring round the surface. Enter or Space presses it. The flat form draws its own press (it scales the surface and moves its shadows, which the pressable's treatments do not), so it takes focus through `AuraFocusable` and draws `AuraFocusRing` round the surface itself. A disabled one leaves the focus order. |
| Loading / selected | None defined. |

## Layout & behaviour
- **Only mounted through `AuraScreen.fab`.** A screen holds at most one. The button checks in with `AuraFabRegistry` when it mounts and checks out when it is disposed. Debug builds throw if an `AuraFab` is mounted outside a screen's fab slot, if a second one appears anywhere under the screen (children included), or if a FAB screen nests inside another. (Previews use `AuraFabRegistry.specimen`, a registry without limits.) Do not cross-fade two FABs; change the one FAB's face instead.
- **Placement** (`AuraScreen`): the FAB's *visual* floats over the content at the screen's bottom-end corner:
  - end offset = `(anchor.end ?? padScreen) - 2`, bottom offset = `(anchor.bottom ?? padScreen) - 2`; the 2 px offsets cancel the transparent hit padding so the visual sits exactly on the anchor.
  - `padScreen` (comfortable 20; compact 16; spacious 24) is the default distance from both edges.
  - A shell whose navigation floats over the bottom supplies `AuraFabAnchor(bottom, end?)`: `bottom` = distance from the screen's bottom edge to the FAB's bottom edge; `end` = distance from the screen's end edge (default `padScreen`). Both measured on the screen, logical end (mirrors in RTL).
  - Scroll clearance: the screen raises its bottom padding to at least `anchorBottom + 56 + s4(16)` (comfortable default: 20 + 56 + 16 = 92) so the last child scrolls clear. The screen needs a bounded height.
- Pill hugs its content up to 2.5 times the circle's width, 140. The owner's pick: restrict the pill to 2.5 times the width of the circle. Past that the label shortens to an ellipsis. The leading widget and the detail are laid out whole; the detail shortens only when it would not fit beside a leading glyph with the label gone.
- Enlarged text raises the cap by the same factor, so a label that fits at the default size fits at every size.
- Label and detail use tabular figures so a live timer doesn't jitter.
- A `leading` widget is any widget, typically an icon at 24 px in the chip ink or a status dot in a 24 px box.
- Press: tap-down starts it, tap-up/cancel (slide-off) releases it. Tap fires on release.

## Motion

| What | Duration | Curve |
|---|---|---|
| Press-in scale 1 -> 0.95 | 0 ms | none |
| Release 0.95 -> 1 | 120 ms (`affordance.durFast`) | `cubic-bezier(0.2, 0.7, 0.2, 1.0)` |
| Resize on face change (size + container) | 240 ms | `decelerate` `cubic-bezier(0.0, 0.0, 0.2, 1.0)` |

Reduced motion: both the press release and the resize become instant.

## Accessibility
- One button node with the accessible name above; descendant semantics excluded.
- Hit area 60 x 60 for the circle (>= 44); the pill is 56 tall + 4 = 60.
- Circle always needs `semanticLabel` (no visible text).
- Contrast: label/glyph on the chip are the maximal pair (white on `#121524`, `#13151D` on `#F0F2F6`).
- It takes focus and is pressed by Enter or Space, as every control is (decision `focus-every-control`).

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `surface` | A pane in the button's shape, tinted with its fill above at 0.7. The 1 px edge and the two shadows are not drawn: the pane has its own rim and shadow |
| `face`, `icon`, `label`, `detail` | As above, drawn on the pane, in the ink above |
| `leading` | As above, a widget over the pane. The open glass does not bend it |
| `hit-area` | As above |

- **Press.** The pane grows by 4 instead of shrinking to 0.95, lets light in where it was touched, and is pulled a little after a finger that drags away. It keeps all its tint as it opens (`openFrost` 1), so the ink on it reads. The tap fires as above.
- **Focus.** The pane takes the primitive's press, so it can be focused with a key and shows the primitive's focus ring.
- **Face change.** The resize above is unchanged; the pane follows the box.
- **Disabled.** Not glass: drawn as above.
- **Behind it.** The screen that holds the button declares its page as what is behind it ([screen](../00-primitives/screen.md#glass)).
- **Stands in.** Glass is drawn only where the page is declared behind the button, transparency is on and more contrast is not asked for. Otherwise the button is drawn as above. Under reduced motion a press is a plain tap and the pane does not grow.
- Estimated: every number here. No reference picture has been measured for the floating button.

## API

| Constructor / prop | Type | Required | Purpose |
|---|---|---|---|
| `AuraFab.pill(...)` `leading` | Widget? | no | Drawn before the label in `foregroundOf`. |
| `label` | String | yes | Short tabular label. |
| `detail` | String? | no | Live value after the label (timer). |
| `semanticLabel` | String? | no | Accessible name (default: label + detail). |
| `onPressed` | VoidCallback? | yes (nullable) | Action; null renders inert. |
| `AuraFab.circle(...)` `icon` | AuraIconName | yes | The glyph. |
| `semanticLabel` | String | yes | Accessible name. |
| `onPressed` | VoidCallback? | yes (nullable) | Action. |

Static helpers, each taking a `BuildContext`: `extentOf(context)` (56), `glyphOf(context)` (24), `foregroundOf(context)` (chip ink), `hitInsetOf(context)` (2).
Enum: `AuraFabVariant { pill, circle }`.
`AuraFabAnchor({bottom, end?})` (inherited by the screen): `bottom` required; `end` defaults to `padScreen`.

## Content guidelines
- One FAB per screen, for the single most frequent verb.
- Pill: short label (one or two words); use `detail` for a live value only. What fits in 140: about eleven letters alone, about eight after a leading glyph, or a short word and a short value with no leading widget.
- Icon circle: use an unambiguous glyph (plus) and a real `semanticLabel`.
- Secondary shortcuts go in `AuraQuickLinks`.

## Example
```dart
AuraScreen(
  fab: AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New request', onPressed: openRequest),
  children: [...],
)
```

## Related
- [inline-fab.md](inline-fab.md), [button.md](button.md), [pressable.md](../00-primitives/pressable.md)
- [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md), [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md)
