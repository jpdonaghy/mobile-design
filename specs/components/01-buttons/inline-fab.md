---
id: inline-fab
kind: component
family: buttons
name: "AuraInlineFab"
summary: "The floating action pill, placed inside a card instead of floating."
status: built
size: M
logic: false
deps: [fab, contrast-chip, icon]
---
# AuraInlineFab

> The floating action pill, placed inside a card instead of floating.

| | |
|---|---|
| Category | Buttons |
| Tier | Atom · Inset |

## Purpose
The floating button without the float. It sits in a card's layout at the card's button height, with no shadow. Its one use is the clock button on a quick clock card on a home screen.

**Use when**
- A card offers the screen's floating action in place, as the Home Quick clock card does.

**Don't use when**
- The action is the screen's own and floats over it. Use [Floating button](fab.md).
- It is an ordinary card or form action. Use [Button](button.md).
- You need a row of shortcuts. Use the quick action rail.

## Anatomy
1. **Hit area** — at least 48 x 48, and never smaller than the surface; the pill is centred in it.
2. **Surface** — pill-radius contrast-chip container with a 1 px 12% ink edge; no shadow.
3. **Face** — optional `leading`, 9 px gap, label, optional 9 px gap + `detail`; tabular.

Part ids, back to front: `hit-area`, `surface`, `face`, `leading`, `label`, `detail`, `focus-ring`.

## Variants
Single form (pill only). Colours are identical to `AuraFab` (see [fab.md](fab.md)):

| Part | Token | Light | Dark |
|---|---|---|---|
| Fill | `surfaces.inverse` (light) / `ink.primary` (dark) | `#121524` | `#F0F2F6` |
| Ink (label, glyph; `foregroundOf`) | `ink.onInverse` (light) / `surfaces.paper` (dark) | `#FFFFFF` | `#13151D` |
| Edge | chip ink @ 12%, 1 px | `#FFFFFF` @ 12% | `#13151D` @ 12% |
| Shadow | none | | |

## Sizes / Dimensions

| Item | comfortable | compact | spacious | Token |
|---|---|---|---|---|
| Height (min width equals height) | 48 | 40 | 52 | `controlH` (`AuraInlineFab.extentOf`) |
| Leading glyph size | 20 | 20 | 20 | `spacing.s5` (`AuraInlineFab.glyphOf`) |
| Horizontal padding (each side) = `(height - glyph) / 2` | 14 | 10 | 16 | derived |
| Gap between leading / label / detail | 9 | 9 | 9 | fixed |
| Type | `label` 16/24 · 500, tabular | | | |
| Radius | pill (999) | | | `radius.pill` |
| Hit area | the larger of the surface height and 48 (compact: the 40 surface sits in a 48 box; spacious: the 52 surface is its own hit area) | | | `affordance.standardTapTarget` |

## States

| State | Visual |
|---|---|
| Default | Chip fill and ink. |
| Pressed | Scale 0.95 on touch-down (0 ms), eased out 120 ms on release; no tint, no haptic. |
| Disabled (`onPressed == null`) | Outlined: fill `surfaces.surface2`, 1 px `hairlines.line` border, label/glyph `ink.quaternary`; no press, semantics disabled. |
| Face change | Animates size over 240 ms (decelerate), anchored at the logical end. |

## Layout & behaviour
- Sits in its parent's layout (not floating); the layout box is at least 48 x 48.
- It does not register with the screen's floating-button slot, so it can go anywhere and appear more than once.
- Hugs content; width never below its height. No truncation: keep the label short.
- Leading glyph is centred in the rounded end (as in the `AuraFab` pill).
- Allowed only in a section container, specifically the Home Quick clock card's Clock button; forbidden on flat screens, in cards generally and in sheets.

## Motion
Press-in 0 ms; release 120 ms `cubic-bezier(0.2, 0.7, 0.2, 1.0)`; resize 240 ms `cubic-bezier(0.0, 0.0, 0.2, 1.0)`. Reduced motion: instant.

## Accessibility
Single button node; name = `semanticLabel`, else `"<label> <detail>"`. The hit area is the larger of the surface height and 48. It takes focus and is pressed by Enter or Space, as every control is (decision `focus-every-control`), and shows the canonical ring round its surface after a key. It draws its own press, so it takes focus through `AuraFocusable` and draws `AuraFocusRing` itself. A disabled one leaves the focus order.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `leading` | Widget? | null | Before the label, in `foregroundOf` (icon at `glyphOf` or status dot in a `glyphOf` box). |
| `label` | String | required | Short tabular label. |
| `detail` | String? | null | Live value (timer). |
| `semanticLabel` | String? | null | Accessible name. |
| `onPressed` | VoidCallback? | required | Null = disabled. |

Static helpers: `extentOf` (`controlH`), `glyphOf` (`s5` 20), `foregroundOf` (chip ink).

## Content guidelines
As `AuraFab` pill: a short label ("Clock in"), `detail` only for a live value.

## Example
```dart
AuraInlineFab(
  leading: AuraIcon(name: AuraIconName.clock, color: AuraInlineFab.foregroundOf(aura), size: AuraInlineFab.glyphOf(aura)),
  label: 'Clock in',
  onPressed: openClock,
)
```

## Related
- [fab.md](fab.md), [button.md](button.md)
