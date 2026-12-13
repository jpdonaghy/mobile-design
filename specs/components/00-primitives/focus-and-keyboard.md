---
id: focus-and-keyboard
kind: primitive
family: primitives
name: "Focus and keyboard"
summary: "The ring that shows keyboard focus, the keys that act, and how focus moves."
status: built
size: M
logic: false
deps: []
---
# Focus and keyboard

> The ring that shows keyboard focus, the keys that act, and how focus moves.

| | |
|---|---|
| Category | Primitives |
| Tier | Cross-cutting recipe |

## Purpose
Gives every control a clear ring when people use the keyboard, and none when they tap or click. Every control that can be tapped can be reached and worked by keys (decision `focus-every-control`): [Pressable](pressable.md) takes focus and draws the ring from one recipe, so a component gets both by being built on it. A component draws focus itself only where the deviation table gives it a look of its own.

**Use when**
- You are building a control that people reach with the keyboard.

**Don't use when**
- The control is a list row. A row rings its box, which is narrower than the row (see Rows).
- It is a text field. Fields show their border for any focus, including a click.
- The control is disabled. It leaves the focus order and draws no ring.

## Contract

### When focus is shown (keyboard vs pointer)
- Every component reads the platform's **focus-highlight** signal (Flutter `FocusableActionDetector.onShowFocusHighlight`, or `FocusManager.highlightMode == traditional`), not "has focus". This is the equivalent of CSS `:focus-visible`.
- Highlight mode is "traditional" (focus shown) after a keyboard/D-pad/switch event and "touch" (focus hidden) after a pointer/touch event. So a tap or click that focuses a control never draws the ring; Tab, arrow keys or Enter do.
- A mouse is a pointer. Flutter's own highlight mode counts a mouse click as keyboard input and starts in keyboard mode on a desktop, so the focusable keeps its own record of the last input: any pointer going down hides focus, a key other than a modifier shows it, and it starts hidden. A menu or dialog opened by a click gives focus to its first control and draws nothing on it until a key is pressed.
- Exception: text-entry fields (`AuraField` enclosure, `AuraSearchField`, `AuraFixedPercentPicker` amount well, `AuraTimePicker` segments) show their focus border for **any** focus, including pointer, because focus there means "caret is here".
- Disabled controls are removed from the focus order (`enabled: false`) and never draw the ring. `AuraActionRow` additionally requires `enabled`.
- The ring appears and disappears with **no animation** except where the table says so (`AuraButton` wraps it in a 180 ms `standard` container; `AuraPageIndicator` 220 ms is the mark's own transition duration).

### Canonical recipe
The ring is drawn **outside** the control's visible shape, clear of it by a gap, so it shows on any fill. It is paint only: it takes no layout space and never moves anything.

| Property | Value |
|---|---|
| Colour | `wayfinding.focus` (= `brand.primary`; light `#121524` / dark `#F0F2F6`). Destructive controls use `priority.criticalFill` (light `#D0271D` / dark `#FFABA6`) |
| Width | `s1 / 2` = **2** (the focus stroke for every ring in the system except where listed) |
| Offset / gap | `s1 / 2` = **2**: the stroke's inner edge is 2 clear of the control's visible edge, all the way round |
| Radius | Concentric with the control: its own corner radius plus the gap (button radius, `radius.lg` 20 for cards, `radius.pill` 999 for pill controls, each + 2 at the stroke's inner edge) |
| Style | Solid, uniform stroke on all four sides. No glow, no shadow |
| Trigger | Focus-highlight signal (see above) |

Pseudo-code:
```
on focusVisibleChanged(v): ringVisible = v
paint(control):
  paint control normally
  if ringVisible: strokeRoundedRect(control.shape.inflate(2 + 1), radius = control.radius + 2 + 1,
                                    color = wayfinding.focus, width = 2)   // 2 clear of the shape, outside it
```

### Rows
A row shows the canonical ring, as every other control does (decision `row-focus`). It has no wash and no bar.

| Property | Value |
|---|---|
| Ring | `wayfinding.focus`, 2 wide, 2 clear of the row's box, on the box's corners + 2 |
| The row's box | The row's full height. Its sides sit `s2` (8) outside the row's content, so words never touch the ring: the row's own side padding less `s2` in from each edge of a full-width row (`padScreen - s2`, 12, where the content starts at `padScreen`), and `s2` outside a row that stands inside a container's own padding. Corners `radius.md - 6`, never under 0 and never over 8: 8 at the soft radius, 0 at the sharp one and 8 at the round one, where buttons and fields are fully round and a row is not (decision `row-box-pill-corners`). `AuraRowFocus.boxCornerOf(aura)` gives the figure to whatever draws the box itself. A row that already has a box (the chosen fill of a select panel's or a select menu's row) is ringed round that box |
| Paint | Paint only, over the row and what is beside it. Nothing moves and no space is kept for it. A list or a sheet that clips its rows leaves 4 clear above the first row and under the last. Where it cannot (the action menu's panel, whose rows touch its edge), the row's box is `s1` in at the top and bottom, so the ring stays inside the row |
| Chosen and focused | Both are drawn: the chosen look, and the ring round the box |
| Built by | `AuraRowFocus`, handed to the row's pressable as its `focusBuilder`. Its part id is `focus-ring`, the same id a component's other rings have |

### Activation keys
| Key | Result |
|---|---|
| Enter | Activate (same action as tap) |
| Space | Activate |

Both keys are bound on every `AuraPressable` that takes focus, and so on every component built on one. Among them: `AuraButton`, `AuraSwitch`, selection rows (`AuraCheckboxGroup`, `AuraChoiceGroup`), `AuraSelectPanel` rows, `AuraSelectField` trigger, `AuraPageIndicator` marks, `AuraTabs` tabs (key-repeat ignored), `AuraActionSheet` rows, `AuraActionMenu` rows, `AuraRailCard`. `AuraActionRow` (footer action lanes) binds Activate only through the platform default (Enter/Space as the platform maps `ActivateIntent`). Activation is a single invocation per key press on the focused control; it runs the same callback as a tap (no press haptic or beat).

### Escape

Escape closes the topmost thing that covers the page: a menu, a sheet, an action sheet, a dialog, a full screen modal. One widget binds the key, `AuraEscapeDismiss(onDismiss, child)`. No component binds it itself.

- **It takes the way out that Back takes.** A route asks to pop (`Navigator.maybePop`), a menu and a modal call their own close. So whatever guards a close holds for Escape too: a sheet stack's `canDismiss`, a sheet that is committing, a modal that is busy or asks before it discards.
- **`isDismissible` and `enableDrag` do not stop it.** The first speaks for a tap on the barrier, the second for the drag. Escape and Back stay.
- **It is heard from anywhere inside the surface.** A menu that is not a route hears it while focus is inside the menu.
- **It returns what a dismissal returns:** null.
- `onDismiss` null binds nothing, and the key goes on to whatever is behind.

The select menu also closes on Tab. That key stays its own.

### Arrow keys inside groups

A group the arrow keys move through is one Tab stop, and Tab leaves it. One function reads the keys for every such group (`auraGroupMove`), one finds where a move lands (`auraGroupTarget`), and `AuraGroupKeys` puts the two under a control. No such group reads an arrow key itself. A chord is never the group's: Alt or Command with Left stays the browser's way back, and a key held with Shift is left alone. A grid of days and a time field have keys of their own; see their specs.

- **Side by side** (segments, a two way choice): Left and Right go the way they point, so they swap in right-to-left. Down does what the key toward the end does, and Up the other.
- **Side by side over the content they choose** (tabs): Left and Right as above. Up and Down are not the group's, so they still scroll the page.
- **In a column** (radio rows, select rows, a menu's rows): Down is next and Up is previous. Right does what Down does and Left what Up does, whatever the reading direction (candidate `arrow-keys-rtl` asks whether they should follow it).
- **A value** (a rating, a range's handle): Up and the key toward the end are one more. Down and the key toward the start are one less.
- Home and End go to the first and the last, or to the least and the most.
- What cannot be chosen is passed over.

| Component | An arrow | At the ends | Home, End |
|---|---|---|---|
| `AuraChoiceGroup`, `AuraSelectPanel` | Chooses the next option and moves focus to it (radio semantics) | Goes round | The first and the last option |
| `AuraSelectPanel` in a sheet that closes on a pick | Moves focus; Enter or Space picks (candidate `select-panel-arrows`) | Goes round | The first and the last option |
| `AuraSelectMenu` | Moves focus; Enter or Space picks; Tab closes the menu | Stops. The key is still the menu's, so the page does not scroll | The first and the last option |
| `AuraSegmentedControl`, flat and glass | Chooses the next segment | Goes round | The first and the last segment |
| `AuraBinaryChoice` | The key toward the start chooses the first answer, the key toward the end the second. Enter or Space clears the answer, as a tap on it does | Stops | The first and the second answer |
| `AuraRating` | One star more or less | Stops | None and all of them |
| `AuraRangePicker` | Moves the handle that has focus one stop. Each handle is a Tab stop | Stops. A handle does not pass the other | The ends of that handle's reach |
| `AuraTabs` | Left and Right (swapped in right-to-left) choose the next tab and move focus to it; the tab scrolls to the centre. Up and Down are the page's (decision `tabs-arrow-keys`) | Goes round | The first and the last tab |
| `AuraDatePicker`, `AuraWeekPicker` | Move focus to the neighbouring day cell (mounting the neighbouring month or week if needed); focus is then scrolled into view | See their specs | See their specs |
| `AuraCheckboxGroup`, `AuraMultiSelectSheet`, `AuraActionSheet`, `AuraActionMenu`, `AuraChoicePicker`, list rows | None. Each row is its own Tab stop; Enter or Space works it | | |

### Focus order rules
1. Default order is reading order (the platform's ordered traversal): top to bottom, logical start to end.
2. **Roving tab stop** for radio-like groups: only one row is in the Tab order, the others have `skipTraversal`. `AuraChoiceGroup` / `AuraSelectPanel`: the selected enabled option, else the first enabled option. `AuraTabs`: the focused tab if any, else the chosen tab. Arrow keys move within the group; Tab leaves it.
3. Groups are wrapped in their own traversal group so they are traversed as a unit.
4. Overlays trap focus: `AuraSheet` has primary and secondary focus scopes (opening a secondary surface moves focus into it and restores the prior focused control on close); `AuraActionMenu` focuses its menu (or a contextual scope) on open; content covered by an overlay is excluded from focus. `AuraConfirmDialog` auto-focuses Cancel (`autofocusCancel`), `AuraSheetHeader` / full-screen modal can auto-focus the close button (`autofocusClose`).
5. Hidden or folded content (collapsed multi-select, folded sequence rail cells) is excluded from focus.

## Per-component deviation table

| Component | Style | Colour | Width | Gap/offset | Radius | Shown when |
|---|---|---|---|---|---|---|
| `AuraButton` (primary, inverse, ghost) | Canonical ring | `wayfinding.focus` | 2 | 2 (outside) | the button radius + 2 | focus-visible; fades 180 ms (`durBase`, `standard`), instant under reduced motion |
| `AuraButton` destructive | Canonical ring | `priority.criticalFill` | 2 | 2 (outside) | the button radius + 2 | focus-visible |
| `AuraPressable` | Canonical ring | `wayfinding.focus` | 2 | 2 (outside) | `borderRadius` + 2 (square when null) | focus-visible; round the child, never the tap floor; `focusBuilder` draws a control's own look instead (see [pressable.md](pressable.md)) |
| `AuraChoiceGroup`, `AuraCheckboxGroup` row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraSwitch` row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraTextInput` | None of its own; the enclosing `AuraField` draws it | | | | | see next row |
| `AuraTextInput` eye and clear buttons | Canonical ring | `wayfinding.focus` | 2 | 2 (outside) | pill | focus-visible |
| `AuraField` enclosure | Border colour change | border `brand.primary` (instead of `hairlines.lineControl`; error `negative.color` wins; disabled `hairlines.line`) | 1 (colour change only, no growth) | 0 | `radius.md` (soft 14) | any focus **within** the field (including its text input or select trigger); 180 ms `standard` colour fade |
| `AuraSelectField` trigger | Via `AuraField` enclosure | as above | 1 | 0 | `radius.md` | focus within |
| `AuraSelectPanel` option row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraMultiSelectSheet` option row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraMultiSelectSheet` close, filter chip, Select all, commit button | Canonical ring | `wayfinding.focus` | 2 | 2 (outside) | the control's radius + 2 | focus-visible |
| `AuraChip` people can remove | Canonical ring round the pill: the whole chip is the one button | `wayfinding.focus` | 2 | 2 (outside) | pill | focus-visible |
| `AuraDatePicker` / `AuraWeekPicker` day cell | Pill border on the cell shape | `brand.primary` on empty cell; `selection.onIndicator` (light `#F0F2F6` / dark `#121524`) on a filled (selected/endpoint) cell | 1 | 0 (inside the 1 px border slot) | `radius.pill` | focus-visible (traditional highlight mode). Replaces the "today" outline while focused |
| `AuraTimePicker` segment (hour/minute) | Border on the segment / hero well | `brand.primary` | 1 | 0 | `radius.md - 3` = 11 (hero: `radius.md`) | focus-visible; the focused segment's text is also selected |
| `AuraTimePicker` AM / PM button | Border inside the button | `brand.primary` | 1 | 0 (inside) | `radius.md - 3` = 11 | focus-visible |
| `AuraSegmentedControl`, `AuraBinaryChoice` | Canonical ring round the track. The control is one Tab stop and the arrow keys move the choice | `wayfinding.focus` | 2 | 2 (outside) | the track's radius + 2 | focus-visible |
| `AuraRating` that takes input | Canonical ring round the row of stars. One Tab stop; the arrow keys change the value | `wayfinding.focus` | 2 | 2 (outside) | `radius.sm` + 2 | focus-visible |
| `AuraRangePicker` handle | Canonical ring round the handle: the selection's round end with the dot in it. Each handle is a Tab stop; the arrow keys move it | `wayfinding.focus` | 2 | 2 (outside that end) | pill | focus-visible |
| `AuraPageIndicator` mark | Pill with wash and ring | `brand.primary` border, `brand.soft` fill | 2 | 0 | `radius.pill` | focus-visible; mark target is 48 square (standard density) |
| `AuraTabs` tab | Outline box inside the tab, from its top to the bar's top (rail height - bar thickness) | `selection.outline` (light `#121524` / dark `#F0F2F6`); transparent when idle | `s1 / 2` = 2 | 0 | `radius.sm` (soft 10) | focus-visible |
| `AuraActionSheet` row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraActionMenu` row | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraListRow` | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraDefinitionRow`, `AuraList` group, with `onTap` | Row ring (see Rows) | `wayfinding.focus` | 2 | 2 (outside) | the row's box + 2 | focus-visible |
| `AuraActionRow` (footer/lane actions) | Inset ring | the lane's own ink colour | `actionRowFocusRing` 3 | inset `actionRowFocusInset` 5 from the lane edge | `radius.sm` | focus-visible and enabled |
| `AuraToast` action, close and tappable body | Canonical ring | `ink.onInverse` | 2 | 2 (outside) for the action and close; inset `s1` for the body | the control's radius + 2 | focus-visible |
| `AuraCard` with `onTap` | Canonical ring round the whole card, drawn outside the card's clip | `wayfinding.focus` | 2 | 2 (outside) | `radius.lg` + 2 | focus-visible |
| `AuraRailCard` | Canonical ring | `brand.primary` | 2 | 2 (outside) | `radius.lg` + 2 (soft 22) | focus-visible, only when tappable |
| `AuraSearchField` | Pill border colour change | `brand.primary` | 1 | 0 | pill | any focus |
| `AuraFixedPercentPicker` | Border colour change (amount well); ring on stepper control | `brand.primary` | 1 | 0 | well/pill | any focus (well); focus-visible (stepper) |
| `AuraSequenceRail` cell | Canonical ring. The chosen cell is filled with `brand.primary`, so a ring over its border would not show | `wayfinding.focus` | 2 | 2 (outside) | `radius.md` + 2 | focus-visible |

Notes: where only a colour change on an existing 1 px border is listed, the border width does not change and layout never shifts.

## Accessibility
- Focus colour contrast: `brand.primary` against `surfaces.surface` is the maximum-contrast pair in each theme (light `#121524` on `#FFFFFF`; dark `#F0F2F6` on the dark surface).
- Rings are never the only difference between selected and unselected states; they are an additional layer.
- Every control that can be tapped takes focus and shows it after a key. A component spec does not opt out; where one says a control has no focus, this page wins. The one kind of exception is a piece of a control that takes focus as a whole (a segment, a row the arrow keys move through); it must still be operable by an assistive technology tap.

## Used by
`AuraButton`, `AuraSwitch`, `AuraChoiceGroup` and `AuraCheckboxGroup` ([choice-group.md](../02-inputs-and-forms/choice-group.md), [checkbox-group.md](../02-inputs-and-forms/checkbox-group.md)), `AuraField` / `AuraTextInput` / `AuraSelectField` ([field.md](../02-inputs-and-forms/field.md), [text-input.md](../02-inputs-and-forms/text-input.md), [select-field.md](../02-inputs-and-forms/select-field.md)), `AuraSelectPanel`, `AuraMultiSelectSheet`, `AuraDatePicker`, `AuraWeekPicker`, `AuraTimePicker`, `AuraPageIndicator`, `AuraTabs`, `AuraActionSheet`, `AuraActionMenu`, `AuraActionRow`, `AuraRailCard`, `AuraSearchField`, `AuraFixedPercentPicker`, `AuraSequenceRail`.

## Related
- [pressable.md](pressable.md)
- [button.md](../01-buttons/button.md), [switch.md](../02-inputs-and-forms/switch.md), [page-indicator.md](../10-navigation/page-indicator.md), [tabs.md](../10-navigation/tabs.md), [segmented-control.md](../02-inputs-and-forms/segmented-control.md)
- [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
