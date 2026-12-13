---
id: button
kind: component
family: buttons
name: "AuraButton"
summary: "Starts an action. Four kinds, three sizes, and a round one that holds an icon."
status: review
size: L
logic: false
deps: [pressable, focus-and-keyboard, icon]
---
# AuraButton

> Starts an action. Four kinds, three sizes, and a round one that holds an icon.

| | |
|---|---|
| Category | Buttons |
| Tier | Atom · Inset |

## Purpose
The button people press to do something. It comes in four kinds and three sizes, can show an icon or a spinner, and can fill the width.

**Use when**
- A screen has one main thing to do.
- An action sits inside a coloured block and has to stand out there.
- A second action needs a visible edge and less weight.
- The action deletes or discards something. Keep to one red button on a screen.
- A toolbar action is clear from its icon alone.

**Don't use when**
- It only shows more of the same, like "Show all". Use [Text button](text-button.md).
- It is a choice in a form, or it shows what is selected. Use a form control.
- It is a small label people can tap. Use [Chip](../04-chips-badges-avatars/chip.md).

## Anatomy
1. **Container** — rounded rectangle (`radius.md`), fill and optional 1 px border by variant. Min height by size. On the filled kinds the pressable paints it, named as this piece.
2. **Label** — text, `label`/`buttonSmall` role, wraps if the room is too narrow (no max lines).
3. **End icon** (optional) — 18 px glyph at the logical end, 8 px (`s2`) after the label. Replaced by a spinner while loading.
4. **Spinner** — `AuraSpinner` ([spinner.md](../00-primitives/spinner.md)), 18 px circular progress, stroke 2, same colour as the label (only shown while loading).
5. **Press layer** — owned by `AuraPressable`: what a press or a hover adds (the pressed fill on the filled kinds, the 6% wash on ghost, the hover tint).
6. **Focus ring** — 2 px keyboard-focus outline (see States).
7. **Hit area** — transparent padding so the touch target is at least 48 x 48.

Icon-only: a circle (fill + optional border) containing one 18 px glyph, the **Icon**; no label.

Part ids, back to front: `hit-area`, `container`, `press-layer`, `focus-ring`, `label`, `end-icon`, `icon`, `spinner`.

## Variants

Colours are palette `cool`; hex are light / dark. Label and icon always share the same colour.

| Variant | Fill | Border | Label + icon | Pressed | Focus ring | Press treatment / haptic |
|---|---|---|---|---|---|---|
| `primary` | `brand.primary` `#121524` / `#F0F2F6` | none | `brand.ink` `#F0F2F6` / `#121524` | fill -> `brand.press` `#393D50` / `#C1C5D0` | `wayfinding.focus` `#121524` / `#F0F2F6` | `darken` / light |
| `inverse` | `ink.primary` `#121524` / `#F0F2F6` | none | `surfaces.paper` `#F8F9FB` / `#13151D` | fill -> `surfaces.inkFillPress` `#393D50` / `#C1C5D0` | `wayfinding.focus` `#121524` / `#F0F2F6` | `darken` / light |
| `ghost` | transparent | 1 px `hairlines.lineStrong` `#C1C5D0` / `#494F60` | `ink.primary` `#121524` / `#F0F2F6` | 6% `ink.primary` wash over the button, clipped to the radius | `wayfinding.focus` `#121524` / `#F0F2F6` | `tint` / selection |
| `destructive` | `priority.criticalFill` `#D0271D` / `#FFABA6` | none | `priority.criticalInk` `#FFFFFF` / `#000000` | fill -> `priority.criticalPress` `#820500` / `#FE9FA4` | `priority.criticalFill` (the red) `#D0271D` / `#FFABA6` | `darken` / light |

Where each kind goes: `primary` for the main outcome of a page or flow. `inverse` only inside an emphasized content module, where its ink fill does not compete with the module's colour (elsewhere use `primary`). `ghost` for a supporting action. `destructive` for the confirming action that deletes, removes or discards, typically in a confirmation dialog, and not for an undoable negative action.

Icon-only differences:
- Default variant is `ghost` (labelled button defaults to `primary`).
- Press treatment is `compress` for every variant (0.97 scale + 6% `ink.primary` wash clipped to the circle), not `darken`. Haptic: `selection` for ghost (it has a border), `light` for the filled variants.
- Ghost border is 1 px `hairlines.lineStrong` (same token as labelled ghost). Filled variants have no border.

## Sizes / Dimensions

Density `comfortable` shown; `md` height is `controlH` (compact 40, spacious 52).

| Size | Min height | Pad X (hugging) | Pad X (`full`) | Pad Y | Gap label-icon | Icon / spinner | Radius | Type role |
|---|---|---|---|---|---|---|---|---|
| `sm` | 36 | `s3` 12 | `padCard` 20 | `s1` 4 | `s2` 8 | 18 | `radius.md` (soft 14; sharp 6; pill 999) | `buttonSmall` 14/20 · 500 |
| `md` | `controlH` 48 (40 / 48 / 52) | `s4` 16 | `padCard` 20 (compact 14, spacious 24) | 4 | 8 | 18 | `radius.md` | `label` 16/24 · 500 |
| `lg` | `s9` 56 | `s5` 20 | `padCard` | 4 | 8 | 18 | `radius.md` | `label` 16/24 · 500 |

- Height = `max(min height, text height + 2 x 4)`; with one line the min height wins (label 24 + 8 = 32 < 36). A wrapped label grows the button.
- Min width: none for the visual; the layout box (hit area) is at least 48 x 48.
- Tap target vs visual: visual is the table height; the hit area is at least 48 x 48, visual centred. A `sm` (36) button therefore occupies a 48-tall layout box with a 36-tall visual centred in it.
- Icon-only circle diameter: `sm` 36, `md` `controlH` 48 (40/48/52), `lg` 56. Glyph 18 centred. Hit area >= 48 x 48 (sm circle 36 sits centred in 48; lg 56 is already larger). Border (ghost) 1 px.
- Type family: the theme's family (see foundations/typography).

## States

| State | Condition | Visual |
|---|---|---|
| Default | `onPressed != null`, not loading | Variant table above. |
| Pressed | finger down | Instant (0 ms) darken swap (primary/inverse/destructive) or 6% tint (ghost); eased back over 120 ms on release. Icon-only: scale 0.97 + tint. Haptic on touch-down. |
| Focused | keyboard focus (focus highlight mode, not touch) | 2 px (`s1 / 2`) ring in the variant's focus colour, drawn outside the button's visible shape with a 2 px gap, corners concentric with the button's (circle: a circle). It follows the visible shape, not the hit area: for `sm` it surrounds the 36 visual. Paint only; no layout change. Appears on the 180 ms control clock. |
| Hover | a pointer that can hover is over an enabled button | Pointer only: the pressable's tint, the control's content colour at `affordance.hoverMix` (4%) over its surface; a press replaces it. |
| Unavailable (disabled) | `onPressed == null` and not loading | Fill `surfaces.surface2` `#F0F2F6` / `#26293D` for every variant; border 1 px `hairlines.line` `#DCDFE9` / `#393D50`; label + icon `ink.quaternary` `#54565A` / `#9AA1AD`. No press, no focus, no haptic. Semantics: button, disabled. |
| Loading | `loading: true` (works with or without `onPressed`; counts as busy, not unavailable) | Interaction off (no press, no focus ring). Variant colours stay but label/icon/spinner are the variant's label colour at 45% alpha. Fill: filled variants at 60% alpha; ghost unchanged (transparent + its `lineStrong` border). With an end icon: label stays, icon is replaced by the 18 px spinner. Without an icon: the label is replaced by the spinner (the hugging button shrinks to spinner + padding; a `full` button keeps full width with the spinner centred). Autofocus ignored. |
| Selected / error / read-only | n/a | Not applicable. |

Icon-only unavailable/loading:
- Unavailable: circle fill `surface2`, 1 px `hairlines.line` border, glyph `ink.quaternary`.
- Loading: circle keeps the variant fill (and ghost border `lineStrong`) at full strength; glyph is replaced by an 18 px spinner (stroke 2) in the variant ink at 45% alpha. Interaction disabled.
- Variant, enabled-state, glyph and loading changes interpolate (see Motion).

## Layout & behaviour
- **Hugging (default)**: width = padding + label + (8 + 18 if icon). Row is centred; label is flexible, so text wider than the room wraps instead of overflowing.
- **`full: true`**: stretches to the parent's width; horizontal padding becomes `padCard`.
  - Without icon: label centred.
  - With icon: label fills the row and is start-aligned; the icon sits at the logical end (split content). With icon and not full: label start-aligned inside its own width, icon at end after an 8 px gap.
- **Label alignment**: any button with an icon start-aligns its label and anchors the glyph at the logical end (RTL mirrors). Icons are trailing-only; there is no leading icon.
- **Label changes**: `animateLabelChanges: true` cross-fades a new label in place without moving the shell or icon; label is keyed by its text. Off by default (swap is immediate).
- **Keyboard**: Enter and Space activate when enabled (and calls `onPressed`). `autofocus` focuses on first build (e.g. the dismissive action of a confirm dialog); ignored when unavailable or loading.
- **Press**: via `AuraPressable` with the 48 x 48 hit floor and tap-cancel on slide-off (see [pressable.md](../00-primitives/pressable.md)).
- **Disabled/loading layout**: still reserves at least 48 x 48 (centred visual) even though not pressable.
- Controlled by the caller: no internal selected state.

## Motion

| What | Duration | Curve |
|---|---|---|
| Press-in | 0 ms | none |
| Press release | 120 ms (`affordance.durFast`) | `cubic-bezier(0.2, 0.7, 0.2, 1.0)` (`affordance.easeOut`) |
| Focus ring appearance (container) | 180 ms (`durBase`) | `standard` `cubic-bezier(0.4, 0.0, 0.2, 1.0)` |
| Icon-only fill/border/glyph-colour change | 180 ms | `standard` |
| Icon-only glyph <-> spinner switch | 180 ms; fade + scale 0.97 -> 1 | in: `settle` `cubic-bezier(0.05, 0.7, 0.1, 1.0)`; out: `accelerate` `cubic-bezier(0.4, 0.0, 1.0, 1.0)` |
| `animateLabelChanges` label cross-fade | 180 ms fade | in: `settle`; out: `accelerate` |
| Compress (icon-only press) | 0 in / 120 out | `affordance.easeOut` |
| Spinner | one cycle 1333 ms, looping | The arc shrinks to a short dash and grows back to three quarters of a turn on `standard` while it turns. Reduced motion: a still arc of three quarters of a turn. (How it moves is a reading: the reference gives only its size and stroke.) |

Labelled variant/enabled-state changes are not animated (the colours switch immediately); only the icon-only form interpolates them. Reduced motion: transitions and label cross-fade become instant (0 ms); press release becomes instant.

## Accessibility
- Role: button; `enabled` false when unavailable or loading. Label = `label` (labelled) or `semanticsLabel` (icon-only, required, announced only to screen readers; no visible text). Child semantics are excluded so the label is announced once.
- Loading: announced disabled; the caller should also announce progress if needed (no built-in live region).
- Touch target: 48 x 48 minimum for every size and for icon-only circles.
- Focus: visible 2 px ring on keyboard focus; destructive uses red as its ring. Enter/Space activate.
- Contrast: label on fill: primary and inverse use the paired ink tokens; disabled `ink.quaternary` on `surface2` is intentionally quiet (disabled controls are exempt).
- Icon-only buttons must supply `semanticsLabel`; do not rely on the glyph alone.

## API

`AuraButton(...)`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Action text. |
| `variant` | AuraButtonVariant | `primary` | Governed role. |
| `size` | AuraButtonSize | `md` | `sm` / `md` / `lg`. |
| `icon` | AuraIconName? | null | Logical-end glyph (18 px). |
| `full` | bool | false | Fill width; `padCard` inset. |
| `loading` | bool | false | Spinner + suppress interaction. |
| `animateLabelChanges` | bool | false | Cross-fade label changes. |
| `autofocus` | bool | false | Take keyboard focus on first build. |
| `onPressed` | VoidCallback? | null | Tap handler; null = unavailable. |
| `key` | Key? | null | Framework key. |

`AuraButton.iconOnly(...)` (factory): differs by
- `icon` (AuraIconName, required) and `semanticsLabel` (String, required) instead of `label`.
- `variant` default `ghost`; `size` default `md` (sizes the circle).
- No `full`, no `animateLabelChanges`; `loading`, `autofocus`, `onPressed` as above.

Enums: `AuraButtonVariant { primary, inverse, ghost, destructive }`; `AuraButtonSize { sm, md, lg }`.

## Content guidelines
- Verb-first labels naming the outcome ("Manage direct deposit").
- One `primary` per view; one `destructive` per view, never beside another red action.
- Use `ghost` for supporting actions; use `AuraTextButton` for guest actions inside content.
- Icon-only only for self-evident toolbar actions, always with an accessible label.
- A small button sits centred in a 48 px box that takes layout space, so wrapped targets never overlap; leave no extra gap for the target.

## Example
```dart
AuraButton(label: 'Manage direct deposit', variant: AuraButtonVariant.ghost, full: true, onPressed: () {})
```
```
button(variant=primary, size=md, label="Continue", icon=arrowRight)
  height 48, padX 16, radius 14, fill brand.primary, label 16/24 500 brand.ink, icon 18 after 8px gap
```

## Related
- [pressable.md](../00-primitives/pressable.md), [text-button.md](text-button.md), [fab.md](fab.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
