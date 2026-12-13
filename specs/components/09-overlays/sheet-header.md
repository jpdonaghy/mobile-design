---
id: sheet-header
kind: component
family: overlays
name: "AuraSheetHeader"
summary: "The top of a sheet: title, optional small label and subtitle, status, and a Close button."
status: review
size: M
logic: false
deps: [badge, button, icon, motion-primitives, pressable, focus-and-keyboard]
---
# AuraSheetHeader

> The top of a sheet: title, optional small label and subtitle, status, and a Close button.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite · Inset |

## Purpose
The standard top of a sheet or a full-screen modal. It has an optional small label, a title that wraps, an optional subtitle and status badge, an optional second action, and a round Close button that is always there.

**Use when**
- A record or utility sheet uses the usual layout of small label, title and subtitle.
- The sheet shows a status badge with words, or a second action at the top.

**Don't use when**
- The top is special, like calendar navigation or search. Build a purpose-made top for the [Sheet](sheet.md).

## Anatomy
A horizontal row: **[text column (flexible)] [8] [action?] [4 if action] [Close]**

1. **Kicker row** (optional): kicker text, plus optional `kickerAccessory` sharing the row.
2. **Title** (required): wraps. Nothing stands beside it.
3. **Supporting row** (optional): subtitle text and/or status badge, wrapping together.
4. **Secondary action** (optional): an icon alone, in the place of a circle the size of Close's, with no fill and no edge (`AuraSheetHeaderAction`); pinned at the end edge before Close.
5. **Close**: a round icon-only button on a quiet fill, always present. It is the one filled button in the head.

Part ids, back to front: `identity`, `kicker-row`, `kicker`, `kicker-accessory`, `title`, `supporting-row`, `subtitle`, `status-badge`, `action`, `close`.

Vertical alignment of the row: **title-only** identity (no kicker, no subtitle, no badge) centers vertically against Close; any richer identity aligns to the top (start) so Close's top edge meets the top of the first row. A secondary action stands level with Close: both are 44 circles in 48 tap areas. Any other widget given as the action is centred on Close.

## Variants
No style variants. Optional content slots change the layout:

| Content | Rendering |
|---|---|
| `kicker` | `kicker` role 14/20 · 500, `ink.secondary` (light `#26293D` / dark `#DCDFE9`). Not uppercased in code. Gap below: `s1` (4). |
| `kickerAccessory` (needs `kicker`) | Shares the kicker row in a wrapping row: spacing `s3` (12), run spacing `s1` (4), centered cross-axis. Wraps beneath the kicker when text is enlarged. |
| `title` | `sheetTitle` slot 24/28 · 700 · tracking -0.01em, `ink.primary` (light `#121524` / dark `#F0F2F6`). Soft-wraps. |
| `subtitle` | `body` 16/24 · 400, `ink.secondary`. Soft-wraps. Gap above: `s1` (4). |
| `badgeLabel` | `AuraBadge` soft, `sm`, `dot: true`, tone `badgeTone` (default neutral). Worded status. Leading dot is part of the badge. Empty/whitespace-only labels render nothing. Shares the subtitle's wrapping row: spacing `s2` (8), run spacing `s1` (4), centered. |

## Sizes / Dimensions

| Part | Value |
|---|---|
| Gap text column to action/Close | `s2` (8) |
| Gap action to Close | `s1` (4) |
| Visible gaps | The gaps of 8 and 4 are between layout boxes, and Close and the action each keep a 48 tap area in layout, so the text ends 10 from the first circle and the two circles' places are 8 apart |
| Secondary action | `AuraSheetHeaderAction`: the place of a 44 × 44 circle (`s8` + `s1`) with no fill and no border, one glyph 20 (`s5`) in `ink.primary`. Hit area at least 48 × 48 (centered). Decision `sheet-header-action-look` |
| Close | 44 × 44 circle (`s8` + `s1`), fill `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`), no border, glyph `close` 20 (`s5`) in `ink.primary`. Hit area at least 48 × 48 (centered). Decision `sheet-close-look`. On a glass sheet it is the same solid circle (decision `sheet-close-glass`) |
| Padding around header | none; the host (`AuraSheet` head slot: start/end `padScreen`, vertical `s3`) supplies it |

## States

| Part | State | Change |
|---|---|---|
| Close | default | as above |
| Close | pressed | scale to 0.97 with `ink.primary` @ 6% wash (compress treatment), pressed on the same frame; release eases 120 ms. Selection haptic. |
| Close | focused (keyboard) | 2 px ring, `wayfinding.focus` (= `brand.primary`; light `#121524` / dark `#F0F2F6`), outside the circle with a 2 px gap, following its shape |
| Close | disabled (`onClose` null) | stays visible: the same fill, no border, glyph `ink.quaternary` (light `#54565A` / dark `#9AA1AD`) |
| Close | `autofocusClose` | keyboard focus starts here (full-page modal does this) |
| Secondary action | default | the glyph alone |
| Secondary action | hovered, pressed, focused (keyboard) | as Close: the pressable's hover tint and the 6% wash are clipped to the 44 circle, the press scales to 0.97, the ring follows the circle |
| Secondary action | disabled (`onPressed` null) | stays visible: glyph `ink.quaternary` |
| Identity | step change (`stepTransition`) | see Motion |

## Layout & behaviour
- Title, subtitle and status share one flexible column and wrap before the pinned actions: nothing flows under Close.
- Logical start/end throughout; the action and Close sit at the end edge (left in RTL).
- Close is the only dismiss affordance of the sheet. The secondary `action` is an `AuraSheetHeaderAction`; the slot takes any widget, for the rare head that needs something else.
- Identity is announced as a single header stop; Close is a separate button stop.

## Motion
Only when a `stepTransition` controller is passed (a sheet that changes step in place):
- The identity column (kicker, title, subtitle, badge) fades with the step visibility value (opacity = progress) and translates vertically by `motion.stepTravel` 6 px × (1 - progress), upward (negative) when the step is leaving, downward (positive) when arriving. It rides the step controller's own timing (see AuraStepTransition) so title and body change together.
- Close does not move or fade and keeps its own focus stop.
- The new step is announced through the identity's live region and the identity stays in the semantics tree during a step change.

Close press/release motion: press instant, release 120 ms (`durFast`), ease-out `cubic-bezier(0.2, 0.7, 0.2, 1)`. Reduced motion zeroes the release ease. Close's glyph changes colour over `durBase` 180 ms, `standard`, when Close becomes available or stops being so, and at once under reduced motion. The secondary action presses, releases and changes its glyph's colour as Close does.

## Accessibility
- Identity: one **heading** node whose label is the joined text `kicker, title, subtitle, badgeLabel` (present parts only, comma-separated). Individual kicker/title/subtitle/badge nodes are excluded from semantics. With `stepTransition` it is also a **live region**.
- Do not wrap the whole header in a live region: it would merge Close into the heading.
- Close: button, label `closeSemanticLabel` (required, non-empty, caller-localized).
- Secondary action: button, label `semanticLabel` (required, non-empty, caller-localized); the glyph is not read. It comes before Close in the focus order.
- Title must be non-empty; kicker and subtitle non-empty when provided.

## API

| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | String | required | Sheet title. |
| `kicker` | String? | null | Small label above the title. |
| `kickerAccessory` | Widget? | null | Compact content sharing the kicker row (e.g. discrete progress). Requires `kicker`. |
| `subtitle` | String? | null | Supporting line under the title. |
| `closeSemanticLabel` | String | required | Spoken label of Close. |
| `onClose` | VoidCallback? | required (nullable) | Dismiss callback; null keeps Close visible but disabled. |
| `badgeLabel` | String? | null | Worded status badge after the subtitle. |
| `badgeTone` | AuraBadgeTone | `neutral` | Status badge tone. |
| `action` | Widget? | null | Secondary action before Close, usually an `AuraSheetHeaderAction`. |
| `stepTransition` | AuraStepTransitionController? | null | Step controller of an in-place stepping sheet. |
| `autofocusClose` | bool | false | Start keyboard focus on Close. |

`AuraBadgeTone`: `success`, `warning`, `danger`, `info`, `neutral`, `brand`, `accent`.

`AuraSheetHeaderAction`, the head's second button:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `icon` | AuraIconName | required | The one glyph. |
| `semanticLabel` | String | required | Spoken label. |
| `onPressed` | VoidCallback? | required (nullable) | The action; null keeps it visible but disabled. |

## Content guidelines
- Title is the record's name or the task; subtitle is a short qualifier; the badge is a worded status ("Pending"), never colour alone.
- Keep the kicker short; use the accessory only for compact related state.
- A sheet that answers a required question shows no mark of its own, no asterisk and no Required badge. The field that opened it carries the asterisk and says the word.

## Example
```dart
AuraSheetHeader(
  title: 'Aug 17 – 21',
  subtitle: 'Time off',
  badgeLabel: 'Pending',
  closeSemanticLabel: 'Close request details',
  onClose: dismiss,
)
```

## Related
- [AuraSheet](sheet.md), [AuraSheetActions](sheet-actions.md), [AuraFullScreenModal](full-screen-modal.md)
- [Typography](../../foundations/typography.md), [Color](../../foundations/color.md)
