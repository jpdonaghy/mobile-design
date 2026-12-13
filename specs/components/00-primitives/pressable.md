---
id: pressable
kind: primitive
family: primitives
name: "AuraPressable"
summary: "Gives everything you can tap the same pressed look and feel."
status: built
size: M
logic: false
deps: []
---
# AuraPressable

> Gives everything you can tap the same pressed look and feel.

| | |
|---|---|
| Category | Core primitives |
| Tier | Atom · Inset |

## Purpose
The tap feel shared by every button, row, chip, card and navigation item. It paints the pressed look, buzzes on touch, keeps the tap area big enough and tells screen readers it is a button.

**Use when**
- You are building something people tap that is not already a button, row, chip or card.

**Don't use when**
- A ready-made component already handles the tap. Use that component.
- Nothing happens when people tap it.

## Anatomy
1. **Gesture layer** — opaque hit testing over the whole hit area (transparent padding included). Handles tap, long press, tap-down (press-in), tap-up and tap-cancel (release).
2. **Hit area** — the child centred (or aligned) in a box that is at least 48x48 (or 44x44). The box takes part in layout: the pressable's layout size is `max(child, floor)` on each axis.
3. **Press layer** — the treatment drawn with the child (hover and pressed):
   - `darken`: a filled rounded rectangle *behind* the child in the base fill (the pressable owns the fill), and over it, still behind the child, the pressed fill fading in with the press. Drawn together, which is every app, the two are painted as one fill in the mixed colour, so no rim of the base shows round the pressed fill; they are two paints only when the gallery draws them apart. `fillPart` names the base fill as a piece of the caller's own anatomy (a button's `container`); the pressed fill is always the press layer.
   - `tint`: a 6% ink wash drawn *over* the child.
   - `compress`: the `tint` visual, scaled about its centre.
4. **Semantics node**: button role, enabled state, optional unified label, and when it takes focus, focused and the focus action (left off on iOS, as the framework does).
5. **Focus ring** (`focus-ring`): the canonical ring round the child, inside the press layer, paint only.

## Variants (press treatments)

One treatment per element class. `compress` is the only combination (scale over tint).

| Treatment | What changes while pressed | Colors | Use for | Default haptic |
|---|---|---|---|---|
| `darken` | Fill swaps from `fillColor` to `pressedFillColor`. Child (label, icon) is untouched. | base = `fillColor` (falls back to `brand.primary`, light `#121524` / dark `#F0F2F6`); pressed = `pressedFillColor` (falls back to `brand.press`, light `#393D50` / dark `#C1C5D0`). Fill is rounded by `borderRadius` (square when null). | Solid fills: primary / inverse / destructive buttons, panels that swap `surface` to `surface2`. | `light` |
| `tint` (default) | A wash fades in over the child. | `ink.primary` (light `#121524` / dark `#F0F2F6`) @ `tintOpacity` 6%. Wash is clipped to `borderRadius` when given; otherwise full-bleed over the child's box. | Flat surfaces: list rows (full-bleed), chips, cards, ghost buttons, text buttons. | `selection` |
| `compress` | The whole visual (child + tint wash) scales to `pressScale` 0.97 about its centre **and** takes the tint wash. | wash as `tint`. | Freestanding compact elements under ~64 px: icon buttons, tab-bar items, nav-pill segments. | `selection` |

Rules that hold for every treatment:
- Content is never faded: no opacity change on the child or its text (a greyed label reads as disabled).
- No Material ripple.
- **Keyboard focus** (decision `focus-every-control`): a pressable with an `onTap` that is not disabled takes focus, one tab stop, and Enter or Space activates it by the rules in [Focus and keyboard](focus-and-keyboard.md). After a key it draws the canonical ring round its visible box, on `borderRadius`; the tap floor round a small control is not ringed. A pressable with only `onLongPress` takes none: a long press has no key.
- **Hover** (a pointer that can hover, over an enabled element): a tint of the element's own content colour at `affordance.hoverMix` (4%) over its surface, clipped to its shape. It eases in and out over `affordance.durFast` with `affordance.easeOut`; reduced motion: instant. A press replaces it. Touch never shows it. The caller passes the content colour; unset, it is `ink.primary`.
- The tint wash composites over content, so it also darkens a filled child.
- A child filled with `ink.primary`'s own colour (a selected chip) would not show that wash. Its caller passes `washColor`, its content colour, and the wash is that colour at the same `tintOpacity`.

## Sizes / Dimensions

| Item | Value | Token |
|---|---|---|
| Tint opacity | 6% (0.06) | `affordance.tintOpacity` |
| Compress scale | 0.97 | `affordance.pressScale` |
| Standard hit area | 48 x 48 | `affordance.standardTapTarget` |
| Minimum hit area | 44 x 44 | `affordance.touchTarget` |
| Compact visual (a visible size, not a target) | 32 | `affordance.minimumTapTarget` |
| Beat before tap | 73 ms | `motion.tapBeat` |

Hit-area enforcement (`enforceMinTapTarget`, default true):
- `tapTarget: standard` floors both axes at 48; `tapTarget: minimum` floors them at 44 (a compact chip, a 32-tall control).
- The child is placed inside the floor box with `minTapTargetAlignment` (default centre; use bottom-centre for a guest action in a bottom-aligned row so the visible label sits on the row baseline).
- The floor box counts in layout: the pressable measures `max(child, floor)` per axis, and the visible child keeps its own size inside it. Press scale and wash apply to the child only, never to the transparent padding.
- Set `enforceMinTapTarget: false` only when the child already guarantees 44x44 (a full-height list row).
- When `borderRadius` is null the wash/fill is a plain rectangle the size of the child (full-bleed row wash).

## States

| State | Behaviour |
|---|---|
| Idle | Treatment layer at rest: tint opacity 0, fill = base, scale 1. |
| Pressed | Applied on the **touch-down frame, 0 ms** (no animation in). Held for the whole touch (not a flash). Haptic fires once at the same instant. |
| Released | Eases out over `affordance.durFast` 120 ms with `affordance.easeOut`. Reduced motion: instant. |
| Slide-off / cancel | Dragging off the element or the gesture being claimed (e.g. by a scroll) clears the pressed state and aborts the tap (tap-cancel). |
| Long press | If `onLongPress` is set the element is enabled and shows the same pressed state; `onTap` and `onLongPress` are independent. With `onLongPress` set, the platform holds tap-down back by about 100 ms everywhere, not only on a scrolling surface, so the press-in arrives that much later. |
| Inert (no `onTap` and no `onLongPress`) | Not a control: no pressed state, no hover, no haptic, semantics `button: false, enabled: false`. The hit area still swallows touches (opaque). |
| Disabled (`disabled: true`) | A control that cannot be used now: no pressed state, no hover, no haptic, callbacks never fire, touches swallowed. Semantics `button: true, enabled: false`, so it is announced as a button that is unavailable. How it looks is the caller's job. |
| Focused (keyboard) | After a key, the ring round the child; none after a tap or a click. `AuraShownState.focused` holds it. A disabled pressable leaves the focus order. |
| Tap pending (`beatBeforeTap`) | Between release and `onTap`, further taps are ignored until the callback has fired. |

Pointer note: the press-in is driven by tap-down. On a scrolling surface the platform may delay tap-down until the gesture is disambiguated from a scroll (about 100 ms); this is the platform's standard behaviour and is not altered.

### Shown states (for the gallery)

`AuraShownState` is an inherited setting the gallery puts above a component to hold it in a state with no pointer or keyboard there: `pressed`, `hovered`, `focused`, each a bool. `AuraPressable` and the focus ring read it. When a flag is set they draw that state exactly as real input would, at rest in it, and fire no haptic and no callback. With none above, which is every app, nothing changes.

```dart
class AuraShownState extends InheritedWidget {
  const AuraShownState({super.key, this.pressed = false, this.hovered = false, this.focused = false, required super.child});
  static AuraShownState? maybeOf(BuildContext context);
  static Widget only(BuildContext context, {required bool shown, required Widget child});
}
```

A held state belongs on one row of a list, the one a person would be on: the Tab stop, or the first row that answers. A list gives every row `AuraShownState.only(context, shown: ..., child: row)`, which hands the state above to that one row and none to the rest. A radio group, a checkbox group, a select panel, a multi select sheet, an action sheet and an action menu do.

## Layout & behaviour
- **Asymmetry rule**: press-in is instantaneous, only release is eased. Animating press-in makes the app feel unresponsive.
- **Hit testing**: opaque. The entire hit area (including transparent padding) takes the tap.
- **Fill ownership (`darken`)**: the pressable paints the background; callers must not paint their own, so the swap is a single layer. `fillColor` is required in practice for `darken`.
- **Wash ownership (`tint`/`compress`)**: the child keeps its own background; the wash lies over it.
- **Haptics**: `HapticFeedback` on touch-down only (never on release or on tap). Derivation: `haptic` override if given, else `darken -> light`, `tint -> selection`, `compress -> selection`. `enableHaptics: false` silences it; the OS haptics setting is honoured independently.
  - `AuraPressHaptic`: `none` (nothing), `selection` (the lightest tick; navigation/selection), `light` (light impact; committing a real action), `medium` (reserved for confirmations/errors; never for ordinary presses).
  - Web/other platforms without haptics: no-op.
- **`beatBeforeTap`**: waits 73 ms (`motion.tapBeat`) after the tap before invoking `onTap`, so the touch-down haptic lands alone before a surface (sheet, route) starts moving. Skipped (immediate) when reduced motion is on. The release ease still starts immediately on touch-up. Use it on any element that opens a surface. Enter and Space do not wait: a key gives no haptic for the beat to wait on.
- RTL: alignment values are the caller's. A directional `washInset` follows the reading direction.

## Motion

| What | Duration | Curve |
|---|---|---|
| Press-in (fill swap / wash / scale) | 0 ms | none |
| Release | `affordance.durFast` 120 ms | `affordance.easeOut` `cubic-bezier(0.2, 0.7, 0.2, 1.0)` |
| Tap beat | `motion.tapBeat` 73 ms | n/a (delay) |

Reduced motion (OS "reduce animations"): release is instant (0 ms) and `beatBeforeTap` is skipped. The pressed state itself still appears.

## Accessibility
- Semantics: role button, `enabled` true when `onTap` or `onLongPress` exists. Tap action and long-press action exposed to assistive tech; the assistive tap goes through the same `beatBeforeTap` path.
- `semanticLabel` gives one spoken label. With `excludeChildSemantics: true` (effective only when a label is set) the child's own text nodes are hidden, so a row reads once.
- Touch target: every enforced hit area is at least 44x44, 48x48 by default.
- The enlarged tap area takes layout space: a control smaller than its floor sits centred in a box of that floor, so neighbouring targets never overlap.
- The wash is a non-colour-only cue combined with haptic; text contrast is unchanged because content is never faded.
- Focus belongs to the same node as the button: one node carries the label, the role, enabled, and focus. A caller never wraps a pressable in a focusable of its own.
- `focusable: false` is for a piece of a control that takes focus as a whole: a row in a group the arrow keys move through, a segment of a segmented control. Every other tappable thing is reached by Tab.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `child` | Widget | required | Content that receives the treatment. |
| `onTap` | VoidCallback? | null | Tap handler. Null (and no `onLongPress`) = inert. |
| `onLongPress` | VoidCallback? | null | Long-press handler. |
| `treatment` | AuraPressTreatment | `tint` | `darken` / `tint` / `compress`. |
| `borderRadius` | BorderRadiusGeometry? | null | Clip radius for the wash / fill radius. Null = full-bleed rectangle. |
| `fillColor` | Color? | null (-> `brand.primary`) | Base fill for `darken`. Ignored otherwise. |
| `pressedFillColor` | Color? | null (-> `brand.press`) | Pressed fill for `darken`. |
| `fillPart` | String? | null | For `darken`: the part id the base fill is reported under (see [part](part.md)). Null: it belongs to `press-layer`. |
| `border` | BoxBorder? | null | For `darken`: a border drawn with the base fill, in the same piece (`fillPart` when given) and corners. Paint only, no layout space. Ignored otherwise. |
| `disabled` | bool | false | A control that cannot be used now (see States). |
| `contentColor` | Color? | null (-> `ink.primary`) | The element's own content colour, washed over it at `affordance.hoverMix` on hover. A filled dark control passes its light label colour, so the tint shows. |
| `washColor` | Color? | null (-> `ink.primary`) | The colour of the `tint` and `compress` press wash, at `affordance.tintOpacity`. For a child filled with `ink.primary`'s own colour, which passes its content colour. Ignored by `darken`. |
| `washInset` | EdgeInsetsGeometry? | null | The wash and the hover are drawn on the child's box less this, on `borderRadius`: a row whose press shows on a box narrower than the row (a select panel's row). The tap area, the haptic and the semantics stay the whole child's. The canonical ring, when the pressable draws it, goes round the same inset box. A `focusBuilder` is still given the whole child, and places its own look. Not for `darken`, whose fill is the control's own shape. |
| `haptic` | AuraPressHaptic? | null (derived) | Overrides treatment-derived haptic. |
| `enableHaptics` | bool | true | Gates the touch-down haptic. |
| `semanticLabel` | String? | null | Unified spoken label. |
| `excludeChildSemantics` | bool | false | Hide child semantics when a label is set. |
| `enforceMinTapTarget` | bool | true | Enforce the hit-area floor. |
| `tapTarget` | AuraTapTarget | `standard` | `standard` 48x48, `minimum` 44x44. |
| `minTapTargetAlignment` | AlignmentGeometry | center | Where the child sits in the floor box. |
| `beatBeforeTap` | bool | false | Hold `motion.tapBeat` (73 ms) before `onTap`. |
| `focusable` | bool | true | Takes keyboard focus when it has an `onTap` and is not disabled. False for a piece of a control that takes focus as a whole. |
| `focusBuilder` | Widget Function(BuildContext, bool focusVisible, Widget child)? | null | Draws this control's own focus look in place of the canonical ring: a row's ring round its box, a ring from the deviation table. A destructive control passes one to ring in `priority.criticalFill`: the pressable does not know what a press does. Wraps the child, under the press layer's hit area; must not change layout. |
| `focusNode` | FocusNode? | null | The caller's node, when it moves focus itself. |
| `autofocus` | bool | false | Takes focus when first shown. |
| `onFocusChange` | ValueChanged<bool>? | null | Told when focus arrives or leaves. |

Enums: `AuraPressTreatment { darken, tint, compress }`, `AuraPressHaptic { none, selection, light, medium }`, `AuraTapTarget { standard, minimum }`.

## Content guidelines
- Assign treatment by element class, one per class: solid fill = `darken`; flat surface = `tint`; compact freestanding = `compress`.
- Never layer a second press effect on top (no ripple, no opacity fade, no extra scale).
- Anything that opens a surface sets `beatBeforeTap`.
- Do not use `medium` haptic for ordinary presses.

## Example
```dart
AuraPressable(
  treatment: AuraPressTreatment.tint,
  onTap: () {},
  child: myRow,
)
```
Neutral equivalent:
```
pressable(treatment=tint, onTap)         // layout box >= 48x48, content centred
  on pointer-down:  wash.opacity = 1 (0ms); haptic.selection()
  on pointer-up/cancel: wash.opacity = 0 over 120ms cubic-bezier(.2,.7,.2,1)
  wash = ink.primary @ 6%, clipped to radius, over content
```

## Related
- [button.md](../01-buttons/button.md), [text-button.md](../01-buttons/text-button.md), [fab.md](../01-buttons/fab.md)
- [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md), [../../foundations/motion.md](../../foundations/motion.md)
