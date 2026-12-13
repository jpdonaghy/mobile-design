---
id: sheet-actions
kind: component
family: overlays
name: "AuraSheetActions"
summary: "The buttons at the bottom of a sheet: an optional quiet one and a main one."
status: built
size: M
logic: false
deps: [button, icon, motion-primitives, focus-and-keyboard]
---
# AuraSheetActions

> The buttons at the bottom of a sheet: an optional quiet one and a main one.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite · Inset |

## Purpose
The row of buttons at the bottom of a sheet. It sets the order, width, kind and spacing so every sheet footer looks the same. The sheet handles the outer margins and the bottom edge of the screen.

**Use when**
- A sheet, or a layer in a stack of sheets, has actions.
- A step in a guided sheet needs Back beside the button that completes it.

**Don't use when**
- The buttons sit in the body of a sheet or on a full page. Use [Button](../01-buttons/button.md).
- You want a way to close the sheet. The X in the [Sheet header](sheet-header.md) closes it. A Cancel in the footer is only for a sheet that holds a draft and drops it: the multi select sheet (decision `multi-select-footer`).

## Anatomy
1. **Status line** (optional): a caption line above everything else, live region.
2. **Detail** (optional): one row of the caller's between the status and the buttons (the date sheet's fact row).
3. **Primary** (optional): brand button, full width.
4. **Secondary** (optional): ghost button, full width, under the primary.

Needs at least one of primary or secondary.

Part ids, back to front: `status-line`, `detail`, `primary`, `secondary`. Every sheet's footer has these names: a sheet does not rename them.

## Variants

| Combination | Layout |
|---|---|
| Primary + secondary | One over the other: the primary, then 8 (`s2`), then the secondary. Both fill the width (decision `sheet-footer-pair`). |
| Primary only | Primary fills the full width. |
| Secondary only | Secondary fills the full width (ghost). |
| + `status` | Status line, then 8 (`s2`), then the rest. Start aligned, full width. `neutral` is `ink.secondary`; `negative` is `negative.color` and holds one line with an ellipsis. With `reserveStatus` the line keeps one line's height while it has no words, so the buttons do not jump when a message comes. |
| + `detail` | Under the status, then 8 (`s2`), then the buttons. |

Buttons are `AuraButton` at the default `md` size, `full: true`.

| Button | Fill | Border | Label |
|---|---|---|---|
| Primary | `brand.primary` (light `#121524` / dark `#F0F2F6`) | none | `brand.ink` (light `#F0F2F6` / dark `#121524`), `label` 16/24 · 500 |
| Primary pressed | `brand.press` (light `#393D50` / dark `#C1C5D0`) | | |
| Secondary (ghost) | transparent | 1 px `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`) | `ink.primary` (light `#121524` / dark `#F0F2F6`), `label` 16/24 · 500 |
| Secondary pressed | `ink.primary` @ 6% wash over the control | | |
| Status text | | | `bodySmall` 14/20 · 400, `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |

## Sizes / Dimensions

| Part | Value |
|---|---|
| Button height | `controlH` (comfortable 48; compact 40; spacious 52) minimum; vertical padding `s1` (4). In compact density the buttons keep a 48 tap area, so the row is `max(controlH, 48)` tall |
| Button radius | `radius.md` (soft 14; sharp 6; pill 999) |
| Horizontal padding, full-width button | `padCard` (comfortable 20; compact 14; spacious 24) |
| Trailing icon | 18, gap `s2` (8) from the label. A full-width primary with an icon places the label start-aligned in the remaining space and the icon at the end edge. |
| Gap primary to secondary | `s2` (8) |
| Gap status to what follows, and detail to the buttons | `s2` (8) |
| Outer insets | owned by the sheet footer slot: start/end `padScreen`, top `s5` (20) under the footer's line, bottom `s3` (12) or safe area |

## States
The primary is **never disabled** (its `onPressed` is required). Loading is its only inert state. Validate on commit and report the problem on the field or in `status`. The secondary may be disabled, with `onPressed` null: a Cancel while the primary's commit is in flight.

| State | Primary | Secondary |
|---|---|---|
| Default | as above | as above |
| Pressed | fill shifts to `brand.press` on the touch-down frame; release eases 120 ms | tint wash 6% |
| Focused | 2 px ring `wayfinding.focus` (= `brand.primary`), radius `radius.md` | same |
| Loading (`loading: true`) | label in `brand.ink` @ 45%; an 18 px spinner (stroke 2) replaces the trailing icon, or sits before the label if there is no icon | same, with a ghost-colored spinner |
| Step-owned secondary | see Motion | |

## Layout & behaviour
- Order is fixed: the primary on top, the secondary under it. Never reorder, restyle or add a third action.
- Every action fills the width.
- Labels wrap rather than overflow.
- `status` is an announced live region (selection count, commit-time requirement); changes are read out.

## Motion
Only with a `stepTransition` controller (sheet changes step in place):
- The secondary belongs to the step: it fades with the step visibility (opacity = progress), is inert and hidden from assistive tech while the step is transitioning, then reveals with the body.
- The secondary slot (its 8 gap above included) is wrapped in a size animation of `durSlow` 320 ms, curve `assistantEaseInOut` `cubic-bezier(0.4, 0, 0.6, 1)`, anchored at its top: the footer grows and shrinks under the primary as the secondary arrives or leaves, and the sheet takes or gives the room.
- The primary is the carried action and stays where it is; its label changes cross-fade with `durBase` 180 ms (`settle` in, `accelerate` out), stacked at the start (icon present) or center. Reduced motion makes label changes instant.

## Accessibility
- Both are labeled buttons. Press haptic on touch-down (light for the primary darken treatment, selection for the ghost).
- Enter/Space activate when focused.
- Status line: live region.

## API

`AuraSheetActions`

| Name | Type | Default | Purpose |
|---|---|---|---|
| `primary` | AuraSheetAction? | null | Brand primary, the flow's outcome. |
| `secondary` | AuraSheetAction? | null | Quiet alternative (Back, Not now), ghost, under the primary. |
| `status` | String? | null | Caption above the actions; live region. |
| `statusTone` | AuraSheetStatusTone | `neutral` | `neutral`, or `negative` for a message that says what is wrong. |
| `reserveStatus` | bool | false | Keep the status line's room while it is empty. |
| `detail` | Widget? | null | One row of the caller's between the status and the buttons. |
| `stepTransition` | AuraStepTransitionController? | null | Step controller for in-place stepping sheets. |

At least one of `primary` or `secondary` is required.

`AuraSheetAction`

| Field | Type | Default | Purpose |
|---|---|---|---|
| `key` | Key? | null | Forwarded to the rendered button. |
| `label` | String | required | Localized label. |
| `semanticLabel` | String? | null | Spoken in place of the label. |
| `onPressed` | VoidCallback? | required | Null disables the action. The primary's is never null. |
| `icon` | AuraIconName? | null | Optional trailing glyph (e.g. `plus` for a create action). |
| `loading` | bool | false | Progress while the committed action is in flight. |

## Content guidelines
- Primary is a verb phrase that names the outcome ("Create workspace"). Secondary is Back or Not now. Cancel only where a draft is dropped.
- Status states a requirement or count ("3 selected"), not an error you could show on the field.
- Omit the footer when the sheet has no actions.

## Example
```dart
AuraSheetActions(
  stepTransition: transition,
  primary: AuraSheetAction(
    label: 'Create workspace',
    icon: AuraIconName.plus,
    onPressed: submit,
  ),
  secondary: AuraSheetAction(label: 'Back', onPressed: returnToList),
)
```

## Related
- [AuraSheet](sheet.md), [AuraSheetHeader](sheet-header.md)
- [Motion](../../foundations/motion.md), [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
