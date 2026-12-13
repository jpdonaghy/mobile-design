---
id: chip
kind: component
family: chips-badges-avatars
name: "AuraChip"
summary: "A small tappable pill for filters, follow-up prompts and picks people can remove."
status: review
size: M
logic: false
deps: [pressable, icon]
---
# AuraChip

> A small tappable pill for filters, follow-up prompts and picks people can remove.

| | |
|---|---|
| Category | Chips, badges, avatars |
| Tier | Atom · Inset |

## Purpose
A tappable pill that can be selected, with an optional icon at each end. It carries less weight than a button. A chip that is a choice shows a check while it is on, and is exactly as wide off as on. Without a tap action it shows a plain label. A chip people can remove is a pick already made: it is drawn selected, with a cross at its end, and a tap anywhere on it takes it away. A dropdown chip has an arrow at its end and opens a list; once a value is chosen it shows that value, drawn selected.

**Use when**
- A page offers prompts, like an assistant's opening prompts or AI follow-ups.
- People filter a list.
- People pick one of 6 choices or fewer.
- People take away one of several picks, like a filter they added or a choice in a multi select.
- A filter takes one value from many, like a year, a date range or a sort order: the dropdown chip.

**Don't use when**
- The tap is a real action. Use [Button](../01-buttons/button.md).
- It shows a status and nobody taps it. Use [Badge](badge.md).
- A set of choices has more than 6 options.

## Anatomy
1. Pill container: stadium shape (fully rounded, `radius.pill` 999), fill and optional 1px border.
2. Leading icon (optional): `AuraIcon` at 14.
3. Label: `chip` type role, one line. A long one is cut short with an ellipsis.
4. Trailing icon (optional): `AuraIcon` at 14.
5. Press wash (interactive only): 6% ink overlay clipped to the pill.
6. Touch-target padding (interactive compact only): transparent area that also takes the tap.
7. Remove glyph (optional, `onDismiss`): a `close` glyph at 14 at the pill's end, in the trailing icon's place. It is a sign, not a button of its own: the whole chip removes.
8. Check (a choice that is on): a `check` glyph at 14 before the label.
9. Arrow (a dropdown chip): a `chevronDown` glyph at 14 at the pill's end, in the trailing icon's place.

Part ids, back to front: `touch-target-padding`, `pill-container`, `press-layer`, `focus-ring`, `check`, `leading-icon`, `label`, `trailing-icon`, `arrow`, `remove-icon`. The press wash is `press-layer`.

## Variants
Colors resolved for palette `cool`. A chip with `active: true`, a chip people can remove, and a dropdown chip with a value, ignore `variant`.

A **choice** is a chip with `active` set, to `true` or to `false`: a filter or an option people turn on and off. A chip with no `active` is not a choice: a prompt, a link, a plain label.

A **dropdown chip** (`AuraChip.dropdown`) takes one value from a list that its tap opens. It shows its `label` and an arrow. Once a value is chosen it shows the `value` in the label's place, in the selection pair. It is not a choice: it has no check and keeps no room for one.

| State / variant | Fill | Border | Label + icon |
|---|---|---|---|
| `defaultStyle` | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) | 1px `hairlines.line` (`#DCDFE9` / `#393D50`) | `ink.secondary` (`#26293D` / `#DCDFE9`) |
| `prompt` | `neutral.soft` (`#DCDFE9` / `#393D50`) | none | `ink.primary` (`#121524` / `#F0F2F6`) |
| `active: true` (either variant) | `selection.indicator` (`#121524` / `#F0F2F6`) | none | `selection.onIndicator` (`#F0F2F6` / `#121524`): the label, the check and the icons |
| `onDismiss` given (either variant, active or not) | `selection.indicator`, as selected | none | `selection.onIndicator`: the label, the leading icon and the remove glyph |
| Dropdown chip, no value | per `variant` | per `variant` | per `variant`: the label, the leading icon and the arrow |
| Dropdown chip with a value (either variant) | `selection.indicator`, as selected | none | `selection.onIndicator`: the value, the leading icon and the arrow |

The border is painted on the pill edge and does not change layout size.

## Sizes / Dimensions
| | `compact` (default) | `comfortable` |
|---|---|---|
| Visual pill min size | 32 × 32 (`minimumTapTarget`) | 48 × 48 (`standardTapTarget`) |
| Horizontal padding | `s3` (12) each side (logical start/end) | `s3` (12), content centred in the 48 box |
| Check | `check` at 14, in the label's colour, centred on the pill's height. Its box starts 10 from the pill's start. The tick has 2 of clear space each side inside its box, so the tick itself stands `s3` (12) from the edge, as the label does from the far end | same |
| Gap check → label | `s1/2` (2), from the check's box | same |
| Padding, a choice that is on | 10 to the check's box at the start, `s3` (12) at the end | same |
| Padding, a choice that is off | 19 each side. The check and its gap take 14 (10 + 14 + 2 in place of 12), and half of that goes to each side: 10 + 14 + 2 + 12 = 19 + 19. The label sits centred, and the pill is exactly as wide as when it is on | same |
| A choice with a leading icon | `s3` (12) each side, on and off. The check takes the icon's place while the chip is on: the icon's box, the icon's gap. Nothing moves | same |
| Vertical padding | `s1` (4) minimum; content centred vertically in the pill (6 above and 6 below the 20 line box at the 32 minimum) | `s1` (4), content centred vertically |
| Natural content height | 4 + 20 + 4 = 28, raised to the 32 minimum with the label vertically centred (6 above, 6 below) | raised to 48 |
| Interactive layout size | 44 × 44 minimum (`touchTarget`), pill centred in transparent tappable padding. A row of compact chips is 44 tall | 48 × 48 (pill is its own target) |
| Display-only layout size | 32 tall (no padding), aligned to logical start | 48 tall |
| Icon size | 14 | 14 |
| Gap leading icon → label | `s2` (8) | `s2` (8) |
| Gap label → trailing icon | `s1` (4) | `s1` (4) |
| Label type | `chip`: 14/20 · 500 | same |
| Label, longest | 200 wide at the default text size, and that times the text size setting above it, so the same words show. One line; past that it ends in an ellipsis | same |
| Remove glyph | `close` at 14, centred on the pill's height | same |
| Gap label → remove glyph | 6 (`s1` × 1.5), to the glyph's 14 box | same |
| End padding with a remove glyph | 9 from the glyph's box to the pill's end, in place of `s3`. The cross has 3 of clear space each side inside its 14 box, so the cross itself stands `s3` (12) from the pill's end, as the label does from its start: the words and the cross sit centred in the pill | same |
| Remove tap area | The whole chip, at its interactive layout size: 44 tall, at least 44 wide | 48 tall, at least 48 wide |
| Dropdown arrow | `chevronDown` at 14, in the label's colour, centred on the pill's height | same |
| Gap label → arrow | `s1` (4), as to a trailing icon | same |
| End padding with an arrow | `s2` (8) from the arrow's box to the pill's end, in place of `s3` | same |
| Radius | pill (999) | pill (999) |

## States
| State | Visual |
|---|---|
| Default | Per variant table. |
| Pressed (interactive) | `ink.primary` @ 6% wash over the whole pill, clipped to the pill. On the selection pair (selected, or one people can remove) the wash is `selection.onIndicator` @ 6%: `ink.primary` is that fill's own colour and would not show. Appears instantly on touch-down; fades out over 120ms (`durFast`, curve `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)) on release or cancel. Label opacity never changes. Haptic: selection tick on touch-down. |
| Active / selected | Fill and label swap to the selection pair (see Variants). No border. A choice shows the check before its label. |
| Choice, off | Per variant, with 19 of padding each side in place of 12. Turning it on changes the fill, brings the check in and moves the label 7 toward the end. The pill's width, height and place do not change. |
| Dismissable | The selection pair, whatever `active` and `variant` say, with the remove glyph at the end. One state: it is there, or the caller has dropped it. Press and hover are the chip's own, over the whole pill. `selected` in the semantics still mirrors `active` alone. |
| Dropdown, no value | Per variant: the `label` and the arrow. |
| Dropdown, with a value | The selection pair, with the `value` in the label's place. The arrow stays. No check. |
| Display-only | Same colors, no wash, no button semantics. |
| Disabled / loading / error | None defined. Omit `onTap` for an inert chip. |
| Dismissable, focused | Keyboard only: the canonical ring round the pill (pill corners, outside, 2 wide, 2 gap, paint only; see [focus and keyboard](../00-primitives/focus-and-keyboard.md)). |
| Hover | Pointer only: the pressable's tint, the control's content colour at `affordance.hoverMix` (4%) over its surface; a press replaces it. |
| Focus ring | After a key, on any chip that can be tapped or removed: the canonical ring round the pill, from [Pressable](../00-primitives/pressable.md). A chip that only shows something takes no focus. |

## Layout & behaviour
- Intrinsic width: padding + icons + label; a chip never stretches on its own.
- The label is one line and never wraps, so the pill grows taller only with the text size setting. It is at most 200 wide (see Sizes / Dimensions) and ends in an ellipsis past that. In a parent narrower than the chip it is cut sooner rather than overflowing. The spoken name is always the whole label.
- A choice is the same width off and on, whatever its label, size, reading direction and text size. A set of choices never reflows when one is turned on.
- Whether a chip is a choice is fixed while it is shown: `active` moves between `false` and `true`, never to or from null.
- A choice with a trailing icon: the label and the icon sit centred together while it is off, and move together when it turns on.
- A dropdown chip is as wide as what it shows: its label, or its value once there is one. Its width changes when a value is chosen or changed; no room is kept. The value follows the label's rules: one line, at most 200 wide, then an ellipsis.
- A dropdown chip always has a tap action, and nothing else: no `active`, no `trailingIcon`, no `onDismiss`. It opens nothing itself. The caller shows the list, a selection sheet as a rule, and passes the chosen value back.
- Chips in a set sit 8 (`s2`) apart in a row. Rows of pills are `s3` (12) apart (decision `chip-row-gap`). Tappable compact chips are 44 tall round a 32 pill, so their tap areas touch: the run spacing is 0. Display-only and comfortable chips have no padding round the pill: the run spacing is `s3` (12).
- Padding and icon order follow logical start/end (RTL flips leading/trailing).
- The whole hit rectangle (pill plus padding) takes the tap, corners included.
- Display-only chip aligns to the logical start of its parent with intrinsic size. In a tight-width parent its box is as wide as the parent; the pill stays intrinsic at the logical start.
- Controlled: the chip holds no state; the caller sets `active` and handles `onTap`.
- Dismissable (`onDismiss` given): the whole chip is one button. A tap anywhere in its tap area calls `onDismiss`. The chip does not remove itself: the caller drops it.
- A dismissable chip has that one action: no `onTap` and no trailing icon (both asserted). It takes the interactive layout size (44 tall compact, 48 comfortable).
- Keys: a dismissable chip is in the focus order, since nothing else can remove it from a keyboard. Enter, Space, Backspace and Delete on it dismiss. A chip that can be tapped is in the focus order too, and Enter or Space taps it; a host adds nothing. A chip that only shows something takes no focus.

## Motion
Press wash fade-out 120ms `durFast`, `easeOut`; press-in is instant. Reduced motion: the fade-out is instant (0ms).

A choice turning on or off moves on one clock, `durFast` (120 ms), `easeOut`: the fill, the edge and the ink change colour, the label travels its 7, and the check fades in while it grows from 60% of its size to all of it. Turning off is the same in reverse. The pill itself never moves. Reduced motion: the change is instant. A chip that is first shown already on is shown settled.

A dropdown chip taking or losing its value changes fill, edge and ink on the same clock. The words change at once, and the pill takes its new width at once.

## Accessibility
- Interactive: one button node with the label as its name. On a choice `selected` mirrors `active`; a chip that is not a choice says nothing about selection. Inner text, the check and the icons are excluded from semantics.
- Display-only: one non-button node with the label, and `selected` on a choice.
- Touch target is at least 44 × 44 (compact) or 48 × 48 (comfortable).
- Dismissable: one button node, named by `dismissSemanticLabel`. The name starts with the label people see and then says what the tap does, as in "Monday, remove". The glyph is not announced.
- Dropdown: one button node. Its name is the label and its value is the chosen value, so it reads "Year, 2025". It says nothing about selection. The arrow is not announced.
- Icons are decorative; the label carries meaning.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | Chip text. |
| `variant` | `AuraChipVariant` | `defaultStyle` | `defaultStyle`, `prompt`. |
| `size` | `AuraChipSize` | `compact` | `compact`, `comfortable`. |
| `active` | `bool?` | null | Null: not a choice. `false`: a choice that is off, with room kept for the check. `true`: on, with the check. |
| `icon` | `AuraIconName?` | null | Leading glyph (e.g. `spark` for AI prompts). |
| `trailingIcon` | `AuraIconName?` | null | Trailing glyph. |
| `onTap` | `VoidCallback?` | null | Null makes the chip display-only. Not with `onDismiss` (asserted). |
| `onDismiss` | `VoidCallback?` | null | Makes the chip one people can remove: the selection pair, the remove glyph, and this call on a tap anywhere on it. |
| `dismissSemanticLabel` | `String?` | null | Spoken name of a chip people can remove, caller-localized: the label, then what the tap does. Required, non-empty, with `onDismiss` (asserted). |

`AuraChip.dropdown(...)`: `label` (`String`, required; the name of what is chosen, shown until there is a value), `value` (`String?`, null; the chosen value, shown in the label's place), `onTap` (`VoidCallback`, required), `icon`, `variant`, `size`.

## Content guidelines
- Use `prompt` only for suggested questions (an assistant's landing page, AI follow-ups); filters, choices and A2UI actions use `defaultStyle`.
- Give every chip in a set of choices its `active`, on or off. One left without it is narrower than the others and changes width when it turns on.
- Keep labels to a word or two. One that is cut short hides what it filters.
- A dropdown chip is for one value from many. For on and off, use a choice. Its value is short and says it all: "2025", "Last 30 days", "Newest first".
- A cross means remove, and only a chip people can remove shows one. A choice that turns on and off never does: a cross there reads as deleting the option.
- Keep to 6 or fewer chips in a segmented set. Short labels; a leading `spark` marks an AI prompt.

## Example
```dart
AuraChip(label: 'Why is my pay lower?', variant: AuraChipVariant.prompt, icon: AuraIconName.spark, onTap: () {})
AuraChip(label: 'Plan time away', size: AuraChipSize.comfortable)
AuraChip(label: 'Pending', active: true, onTap: () {})
AuraChip(label: 'Approved', active: false, onTap: () {})
AuraChip(label: 'Monday', onDismiss: () {}, dismissSemanticLabel: 'Monday, remove')
AuraChip.dropdown(label: 'Year', value: '2025', onTap: openYears)
```

## Related
[chip-rail.md](chip-rail.md), [filter-bar.md](filter-bar.md), [badge.md](badge.md), [../06-core/icon.md](../06-core/icon.md), [../../foundations/color.md](../../foundations/color.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
