---
id: switch
kind: component
family: inputs-and-forms
name: "AuraSwitch"
summary: "A row with a label and an on or off switch that takes effect right away."
status: review
size: M
logic: false
glass: true
deps: [pressable, focus-and-keyboard, glass]
---
# AuraSwitch

> A row with a label and an on or off switch that takes effect right away.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
A settings row with a label, optional smaller text and a switch at the end. Flipping it changes the setting at once, and the whole row is the tap target.

**Use when**
- A setting turns on or off as soon as people flip it.
- A settings row saves in the background after the change.

**Don't use when**
- The answer waits for a later save. Use [Checkbox](checkbox.md).
- People switch between views. Use [Segmented control](segmented-control.md).
- The action confirms or commits work. Use a [Button](../01-buttons/button.md).

## Anatomy
1. Row: full width, tappable, optional focus ring.
2. Label (text, wraps).
3. Supporting text (optional, wraps), under the label.
4. Switch: outer track outline, inner track fill, thumb (optional loading indicator inside the thumb).

Part ids, back to front: `row`, `focus-ring`, `label`, `supporting-text`, `switch`, `track-outline`, `track-fill`, `thumb`, `loading-indicator`.

Layout: `[label column (flex 1)] [12 gap] [switch]`.

## Variants
| Axis | Values | Visual difference |
|---|---|---|
| `labelRole` | `body` (default) | label in `body` 16/24 · 400 |
| | `section` | label in `label` 16/24 · 500; for a parent setting that anchors dependent controls |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row min height | `rowH` (comfortable 56; compact 48; spacious 64), as the other rows are (decision `row-height-switch-menu`); the whole row is the hit area |
| Row padding | horizontal `padScreen` (comfortable 20; compact 16; spacious 24); `s3` (12) above and below the words. The switch is centred on the row and keeps no room of its own above or below, so a one line row is `rowH` at every density (the 25 track with 12 each side would make 49 at compact) |
| Gap label column to switch | `s3` (12) |
| Switch track (outer) | `switchTrackWidth` 42 × `switchTrackHeight` 25, fully rounded (`radius.pill` 999) |
| Track outline | `s1/4` = 1, drawn as a ring with the fill inside it |
| Inner track inset | `switchInset − 1` = 1 (so thumb sits 2 from outer edge) |
| Thumb | `switchThumb` 19 circle (`radius.pill`); travel = 42 − 2·2 − 19 = 19 |
| Supporting text gap | 1 (`listRowLineGap`) under label (decision `row-two-line-metrics`) |
| Switch top offset with supporting text | `s1/2` = 2 |
| Vertical alignment | single-line label: switch and label centered; with supporting text: both top aligned |
| Loading spinner (thumb) | [`AuraSpinner`](../00-primitives/spinner.md); stroke `s1/2` = 2, thumb padding `s1` (4) so diameter 11 |
| Loading dot (reduced motion) | `s2` = 8 circle centered in thumb |

Type: label `body` 16/24 · 400 or `label` 16/24 · 500; supporting `bodySmall` 14/20 · 400.

## States
| State | Row text | Track fill | Track outline | Thumb |
|---|---|---|---|---|
| Off | label `ink.primary` (light `#121524` / dark `#F0F2F6`) | `surfaces.surface2` (`#F0F2F6` / `#26293D`) | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) | `surfaces.surface` (`#FFFFFF` / `#1F222D`) |
| On | same | `wayfinding.active` (`#121524` / `#F0F2F6`) | `wayfinding.active` | `wayfinding.onActive` (`#F0F2F6` / `#121524`) |
| Disabled (`onChanged` null), on or off | label `ink.quaternary` (`#54565A` / `#9AA1AD`) | `surfaces.surface2` | `hairlines.line` (`#DCDFE9` / `#393D50`) | `ink.quaternary` |
| Loading | label `ink.quaternary` (row is not enabled) | on/off colours as above (not greyed) | on/off colours | on/off thumb colours + indicator: spinner (or 8 dot when reduced motion) in `wayfinding.active` if on, `ink.primary` if off |
| Pressed | `ink.primary` @ 6% wash over the full row, instant on touch-down, eases out over 120 ms (`easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)) on release | | | |
| Keyboard focus | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); the row stands full width | | | |

Supporting text is always `ink.secondary`. Loading blocks activation (like disabled) but keeps the switch's value, geometry and on/off colours; only the label text takes the disabled colour.

## Layout & behaviour
- Label and supporting text wrap; the switch never shrinks. RTL: the switch sits at the logical end and the thumb moves toward the end when on (start when off).
- Tap anywhere on the row toggles. Enter and Space toggle when focused.
- Controlled: the caller owns `value`; the component never flips itself.
- Haptic: selection tick on touch-down (tint press treatment).
- Disabled and loading rows ignore taps and are not focusable.

## Motion
| What | Duration | Curve |
|---|---|---|
| Outer outline colour and track fill | `durBase` 180 ms | `standard` cubic-bezier(0.4, 0, 0.2, 1) |
| Thumb slide | `durBase` 180 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Press wash release | `durFast` 120 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
Reduced motion: all durations 0; the loading spinner is replaced by the static 8 dot.

## Accessibility
- A toggle, not a button, for a screen reader: one outer node carries the state and the pressable's own button node is excluded.
- One toggled node: label = `semanticLabel ?? label`, joined with `, ` and supporting text; toggled = `value`; enabled = not disabled and not loading.
- While loading, the node's value is `loadingSemanticLabel` (required, non-blank).
- Row hit area >= 48 tall. Enter/Space activate. Focus indicator is the row ring.
- Off-state outline `lineControl` meets 3:1 non-text contrast.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `track-outline`, `track-fill` | As above. A switch stands in a row, with nothing behind it, so the track is never a pane |
| `thumb` | A lens with two places, off and on. At rest it is the thumb above: the 19 circle in its off, on or disabled fill |
| `loading-indicator` | Painted on the lens, as above |

- **Press.** Holding the track opens the lens where the thumb is. Open it is a capsule 38 wide and 31 tall, wider than it is tall: it stands about 2 off (2.1) the swollen track above and below, and its round end and the track's are two arcs about one centre. The lens leans 1 toward the nearer end while open, because the thumb is 2 from the end and 3 from the top. It shows the track's fill and outline through it, bent at its rim.
- **Drag.** A drag begins after 6 of movement. With the lens open the thumb follows the finger between its two places. Let go, it glides to the nearer place, closes, and `onChanged` fires if the value changed. If the caller refuses the new value, the thumb goes back.
- **Tap.** A tap anywhere on the row toggles, as above. The lens opens, glides across and closes on the other side. A hold that does not drag toggles on release.
- **Colours.** The track's fill and outline change as the lens crosses the middle, in `durBase`. The closed thumb takes its new fill as it lands.
- **Motion.** The glass springs replace the thumb's slide.
- **Disabled and loading.** No lens opens. Drawn as above.
- **Stands in.** As the foundation says; opaque and reduced motion draw and move the switch as above.
- Estimated: the open lens's size. No reference picture has been measured for the switch.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | Visible label |
| `value` | `bool` | required | Controlled on/off |
| `onChanged` | `ValueChanged<bool>?` | null (disabled) | Receives next state immediately |
| `supportingText` | `String?` | null | Wrapping explanation (trimmed; empty ignored) |
| `semanticLabel` | `String?` | null | Spoken label override |
| `labelRole` | `AuraSwitchLabelRole` | `body` | `body` or `section` |
| `loading` | `bool` | false | Blocks activation, keeps value and geometry |
| `loadingSemanticLabel` | `String?` | null | Localized loading value; asserted non-blank when `loading` |

Enum `AuraSwitchLabelRole`: `body`, `section`.

## Content guidelines
- Label names the setting, not the action ("Show holidays").
- Use `section` only for a parent switch that anchors dependent controls.
- Supporting text explains consequences in one short sentence.

## Example
```dart
AuraSwitch(
  label: 'Show holidays',
  value: showHolidays,
  onChanged: setShowHolidays,
)
```

## Related
- [AuraCheckbox](./checkbox.md), [AuraSegmentedControl](./segmented-control.md)
- [Motion](../../foundations/motion.md), [Color](../../foundations/color.md), [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
