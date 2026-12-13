---
id: action-sheet
kind: component
family: overlays
name: "AuraActionSheet (with AuraActionSheetRow)"
summary: "A sheet for five or more actions, choices that need explaining, or risky choices."
status: review
size: M
logic: false
glass: true
deps: [icon, sheet, sheet-header, pressable, focus-and-keyboard, glass]
---
# AuraActionSheet (with AuraActionSheetRow)

> A sheet for five or more actions, choices that need explaining, or risky choices.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite (`AuraActionSheet`) and Atom (`AuraActionSheetRow`) · Full-bleed rows |

## Purpose
A sheet that slides up with a list of actions. People pick one, the sheet closes, and you get the choice back, or nothing if they dismiss it. An action row does something and closes the sheet. It does not take people to another page.

**Use when**
- You have five or more actions, or choices that need explaining.
- A risky or blocking choice needs a deliberate answer.
- The actions need people's full attention, not a small menu.

**Don't use when**
- You have two to four related actions that can be undone. Use [Action menu](action-menu.md).
- You have one action. Use a [Text button](../01-buttons/text-button.md).
- The rows lead to other pages. Use [List row](../08-lists-and-data/list-row.md) on a normal page.
- The prompts sit in a row of chips. Use [Chip rail](../04-chips-badges-avatars/chip-rail.md).
- A dialog or sheet is already open. Take the choice, close the sheet, then show any dialog (see [Overlays](../../foundations/overlays.md)).

## Anatomy
An action sheet is a [sheet](sheet.md) whose body is a list of actions (decision `action-sheet-head`). `showAuraActionSheet` shows it:
1. **The sheet**: its scrim, surface and grabber, fitted to its content.
2. **Head**: the [sheet header](sheet-header.md), with the title and Close.
3. **Rows** separated by inset hairlines, flush in the sheet's body.

There is no Cancel button. Close, in the head, is the way out, as on every sheet.

Row (`AuraActionSheetRow`): `[leading glyph or swatch] [label / subtitle] [trailing glyph]`, with a full-width press wash.

Part ids, back to front: `row`, `press-layer`, `focus-ring`, `divider`, `leading`, `label`, `subtitle`, `trailing`. The scrim, the surface, the grabber and the head are the sheet's and the sheet header's.

## Variants

### Row

| Option | Rendering |
|---|---|
| default | label `ink.primary` (light `#121524` / dark `#F0F2F6`); leading glyph `ink.tertiary` (light `#494F60` / dark `#C1C5D0`), quieter than the label (decision `action-sheet-row`) |
| `destructive` | label and leading glyph `negative.color` (light `#820500` / dark `#FFABA6`) |
| `iconColor` set, no `icon` | leading becomes a plain filled disc in that color |
| `iconColor` set, with `icon` | disc in that color, glyph on top in the label color (`ink.primary` or `negative.color`) |
| `subtitle` | second line under the label |
| `trailingIcon` | glyph at the end (e.g. `send` for "open in browser"); not a chevron |
| `enabled: false` | row content `ink.quaternary` (no opacity), no press |

## Sizes / Dimensions

### The sheet

| Part | Value |
|---|---|
| Surface, top corners, grabber, barrier, safe area | The [sheet](sheet.md)'s, with nothing of its own |
| Height | The sheet's content fit: as tall as the head and the rows, up to the sheet's limit; the rows scroll inside when they overflow |
| Head | [AuraSheetHeader](sheet-header.md): `title`, and Close with `closeSemanticLabel` |
| Body | The sheet's flush body (`flushBody`): the rows meet the head on the sheet's rhythm and run the sheet's full width. Under the last row the sheet keeps `s6` (24) (see [sheet](sheet.md)) |
| Row dividers | 1 px `hairlines.line`, margin 0, inset `padScreen` on both sides (gutter held; rows own their vertical insets) |

### Row

| Part | Value |
|---|---|
| Min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Content padding | horizontal `padScreen + s1` (comfortable 24; compact 20; spacious 28), so the content stands `s1` inside the dividers; vertical `s3` (12) |
| Press wash | spans the full row width (through the gutter); content holds the gutter |
| Leading glyph | 20 (`s5`) line-art, centered vertically on the first label line (line box = max(scaled label line height 24, 20)) |
| Leading swatch | 36 × 36 circle (`s7` + `s1`), glyph 18 centered; row cross-axis centers (otherwise the row aligns to the top) |
| Gap leading to text | 14 (`s3 + s1/2`) |
| Label | `label` 16/24 · 500 (even leading) in the foreground color; wraps |
| Subtitle | `bodySmall` 14/20 · 400, `ink.secondary`; 1 px (`listRowLineGap`) below the label; use sparingly |
| Gap text to trailing | `s2` (8) |
| Trailing glyph | 18, `ink.quaternary`, centered on the first label line |

## States

| State | Row |
|---|---|
| Default | as above |
| Pressed | `ink.primary` @ 6% wash, on touch-down, release eases 120 ms (`durFast`); selection haptic |
| Hovered | The pressable's shared hover wash. |
| Focused (keyboard) | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); the row stands full width |
| Disabled | content `ink.quaternary` (no opacity), no tap, announced as a disabled button |

## Layout & behaviour
- Rows sit flush; each owns its vertical insets. The dividers hold the `padScreen` gutter.
- Selecting a row closes the sheet and resolves with the item's `id`. Close, a tap on the barrier, the drag down, Esc and Back resolve `null`.
- `isDismissible` (barrier tap) and `enableDrag` default true.
- `useRootNavigator` null takes the overlay scope above the call; with none, the root (see [overlays](../../foundations/overlays.md)). An explicit value wins.
- The drag down, Esc and Back are the sheet's: see [sheet](sheet.md) and [Escape](../00-primitives/focus-and-keyboard.md#escape).
- The pure renderer `AuraActionSheet` is the rows alone. It knows no route and dismisses nothing itself, so it can stand in any sheet's body.
- **Inside another `AuraSheet`:** put the `AuraActionSheet` in the body and set `AuraSheet.flushBody: true`, as `showAuraActionSheet` does.
- Each destructive row should be rare; confirm irreversible commits with a [dialog](confirm-dialog.md) after the sheet has closed.

## Motion
- The sheet rises and leaves as every [sheet](sheet.md) does. The rows are one body block: they rise together.
- Row press: wash appears on the touch frame; release 120 ms, `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Reduced motion: row release is instant.

## Accessibility
- Row: button, label `semanticLabel` ?? `label`; `subtitle` is the hint; child text is excluded to avoid double reading. Disabled row announces as a disabled button.
- Enter and Space activate a focused row.
- Rows meet the 44 minimum target (at least `rowH` tall by full width).
- The barrier is named by `barrierLabel` and Close by `closeSemanticLabel`, as on every sheet.
- `destructive` is shown by color and must also be clear from the wording ("Delete").

## API

`showAuraActionSheet<T>(context, ...)`

| Name | Type | Default | Purpose |
|---|---|---|---|
| `items` | List<AuraActionSheetItem<T>> | required | The rows. |
| `title` | String | required | The sheet's title, in its head. |
| `closeSemanticLabel` | String | required | What Close is called aloud. |
| `barrierLabel` | String | required | What the barrier is called aloud. |
| `isDismissible` | bool | true | Barrier tap dismisses. |
| `enableDrag` | bool | true | Drag-down dismisses. |
| `useRootNavigator` | bool? | null | Overrides the scope. |

`AuraActionSheet<T>` (the rows) takes `items` and `onSelected` (`ValueChanged<AuraActionSheetItem<T>>?`).

`AuraActionSheetItem<T>`

| Field | Type | Default | Purpose |
|---|---|---|---|
| `id` | T | required | Returned when selected. |
| `label` | String | required | Row label. |
| `semanticLabel` | String? | null | Spoken name override. |
| `subtitle` | String? | null | Second line. |
| `icon` | AuraIconName? | null | Leading glyph. |
| `iconColor` | Color? | null | Leading swatch color. |
| `trailingIcon` | AuraIconName? | null | Trailing glyph. |
| `destructive` | bool | false | Negative tone. |
| `enabled` | bool | true | Dims and disables. |

`AuraActionSheetRow` (used by the sheet; the item's fields without `id`, plus `onTap` required unless `enabled` is false). A row with `enabled` true must have a handler.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| The sheet's surface, its barrier, its grabber and its head | The [sheet](sheet.md)'s glass form, with nothing of its own |
| `row`, `divider` and what a row holds | As above, on the sheet's pane |

- The action sheet draws no surface of its own; the sheet is the pane.
- **Stands in.** As the sheet does.
- No number here is the action sheet's own any more.

## Content guidelines
- One line per row; use `subtitle` sparingly. Verbs first ("Download PDF").
- Group by importance; put the destructive row last.
- A swatch's colour keeps 3:1 against the glyph on it, in light and in dark.
- The title says what the actions are for ("Pay statement"), in a few words.

## Example
```dart
final action = await showAuraActionSheet<Action>(
  context,
  title: 'Pay statement',
  closeSemanticLabel: 'Close',
  barrierLabel: 'Close actions',
  items: const [
    AuraActionSheetItem(id: Action.download, icon: AuraIconName.download, label: 'Download PDF'),
    AuraActionSheetItem(id: Action.delete, icon: AuraIconName.close, label: 'Delete', destructive: true),
  ],
);
```

## Related
- [AuraActionMenu](action-menu.md), [AuraSheet](sheet.md), [AuraConfirmDialog](confirm-dialog.md)
- [Overlays foundation](../../foundations/overlays.md)
