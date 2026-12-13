---
id: action-menu
kind: component
family: overlays
name: "AuraActionMenu"
summary: "A small menu of two to four actions, opened by a three-dot button or long press."
status: review
size: L
logic: true
glass: true
deps: [icon, pressable, focus-and-keyboard, text-button, glass]
---
# AuraActionMenu

> A small menu of two to four actions, opened by a three-dot button or long press.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite · Inset |

## Purpose
A small menu with a fixed width that shows two to four actions. It opens in three ways. All three share the same rows, motion, focus and way of closing:
- The overflow kind: a three-dot button. The panel lines up with the button's end edge.
- The labelled kind: visible text with a small arrow, such as "Not you?".
- The contextual kind: a long press or right click on an item. It lifts a preview of the item, which cannot be used, above a blurred, dimmed background.

**Use when**
- Two to four related actions belong to one item or section.
- A section header has a three-dot button that opens a short list.
- A list row needs extra actions with no visible button. Keep the row tap for its main action.
- Visible text such as "Not you?" opens one to four account actions.

**Don't use when**
- You have one action. Use a [Text button](../01-buttons/text-button.md).
- You have five or more actions, choices that need explaining, or a risky choice to confirm. Use [Action sheet](action-sheet.md).
- The choices take people to other places in the app.
- The long-press menu is the only way to an action. It is a shortcut, so offer the action elsewhere too.

Placement law: 1 action inline; 2-4 related actions this menu; 5+ or context-heavy: action sheet.

## Anatomy
1. **Trigger**: kabob button, labeled text trigger, or the contextual child.
2. **Panel**: surface with rounded corners and shadow; one column of rows.
3. **Row**: optional reserved glyph slot, label, optional meta, optional external-link indicator.
4. **Divider** between rows (inset).
5. **Backdrop and preview** (contextual only): dim and blur layer, with a lifted copy of the child.

Part ids, back to front: `trigger`, `press-layer`, `focus-ring`, `trigger-icon`, `trigger-label`, `backdrop`, `preview`, `panel`, `row`, `focus-ring`, `divider`, `glyph-slot`, `label`.

## Variants

| | Overflow | Labeled | Contextual |
|---|---|---|---|
| Item count | 2-4 | 1-4 | 2-4 |
| Trigger | kabob (`more` glyph) | label + chevron down | child's long press / secondary click |
| Backdrop | none (non-modal) | none (non-modal) | `surfaces.scrim` at 22% (`contextMenuBarrierOpacity`) + 4 px blur |
| Panel border | 1 px `hairlines.line` (high contrast: `hairlines.lineControl`) | same as overflow | none |
| Panel shadow | level 3 | level 3 | level 2 |
| Panel anchor | trailing edge of trigger | trailing edge of trigger | leading edge of lifted preview |
| Transform origin | top/bottom end | top/bottom end | top/bottom start |

Colors of `hairlines.line` light `#DCDFE9` / dark `#393D50`; `hairlines.lineControl` light `#7B8290` / dark `#9AA1AD`; `surfaces.scrim` light `#121524` / dark `#0B0D14`.

## Sizes / Dimensions

**Panel**

| Part | Value |
|---|---|
| Width | `actionMenuWidth` 248 (contextual: `min(248, viewport width - 16)`) |
| Fill | `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`) |
| Radius | `radius.lg` (soft 20; sharp 8; pill 28), content clipped to it |
| Shadow level 2 | `0 2 4 rgba(15,18,26,.051)` + `0 6 18 rgba(15,18,26,.059)` |
| Shadow level 3 | `0 6 14 rgba(15,18,26,.059)` + `0 18 40 rgba(15,18,26,.102)` |
| Divider | 1 px `hairlines.line`, inset 24 (`s6`) each side, no vertical margin |

**Row**

| Part | Value |
|---|---|
| Min height | `rowH` (comfortable 56; compact 48; spacious 64) |
| Padding | horizontal `s6` (24); vertical `actionMenuRowInset` 7 |
| Glyph slot | 18 (`listRowIcon`) wide, reserved on **every** row if any row has an icon, so labels align; gap to label `s3` (12) |
| Glyph | 18, `ink.secondary` (light `#26293D` / dark `#DCDFE9`) |
| Label | `label` 16/24 · 500, `ink.primary` (light `#121524` / dark `#F0F2F6`); wraps |
| Meta | `kicker` 14/20 · 500, `ink.secondary` (light `#26293D` / dark `#DCDFE9`), one line, ellipsis. Gap before `s2` (8). Label and meta share the row at flex 3 : 2 when meta is present; label alone takes all remaining width. At a text scale of `rowStackTextScale` or more, the meta moves under the label, start-aligned, `listRowLineGap` above. |
| External indicator | `externalLink` glyph 18, `ink.quaternary`; gap before `s2` (8); at the far end |

**Triggers**

| Trigger | Value |
|---|---|
| Overflow | square 48 (`standardTapTarget`); in a section header 44 (`touchTarget`, compact header trigger). Glyph `more` 20 (`s5`), `ink.primary`, padding 4 (`s1`) all sides, bottom 0 when baseline-aligned in a section header (glyph pinned to row baseline). Press radius `radius.sm` (soft 10). |
| Labeled | padding horizontal `s2` (8), vertical `s1` (4); label `label` 16/24 · 500, one line, ellipsis; gap `s1` (4); `chevronDown` 16 (`s4`) in the label color; press radius `radius.sm`; hit area at least 48 × 48 |
| Labeled color by `triggerEmphasis` | `brand` `wayfinding.link` (light `#334DC7` / dark `#A8BFFF`), as a text button's (decision `menu-word-colour`); `ink` `ink.primary`; `muted` `ink.secondary` (light `#26293D` / dark `#DCDFE9`); `destructive` `negative.color` (light `#820500` / dark `#FFABA6`) |
| Contextual preview | the child, clipped to `radius.lg`, fill `surfaces.surface`, shadow level 1 (`0 1 2` + `0 1 3` at rgba(15,18,26,.039)); preview rect = child rect inset by `s2` (8) on the left and right edges (height unchanged) |

## Placement

**Overflow / labeled panel**
- Right edge (LTR) of panel aligns to the trigger's right edge; in RTL the left edge aligns. Clamped so the panel stays at least `s1` (4) from the viewport edges (left clamped to 4).
- The panel is also kept `s1` (4) from the overlay's top and bottom edges, the top winning; a panel taller than that scrolls.
- Vertical: opens **below** the trigger with a gap of `s1` (4), unless the trigger's center is below the vertical center of the overlay, then it opens **above** with the same 4 gap.

**Contextual**
- Panel's left edge (LTR) aligns to the preview left; in RTL its right edge aligns to the preview right; clamped `s2` (8) from the viewport edges.
- Opens below the preview with gap `s2` (8), or above when the preview center is below the viewport's vertical center. It is kept `s2` (8) from the overlay's top and bottom edges, the top winning; a panel taller than that scrolls.

The overlay is measured against the overlay's own box (the screen for a root overlay, or a smaller nested navigator under `AuraOverlayScope.local`).
The overlay scope decides where it opens: the root overlay by default, the nearest overlay inside a local scope.
Under `AuraOverlayInPlace` it lays out in place with its trigger (see [Overlays foundation](../../foundations/overlays.md)).

## States

| State | Behaviour |
|---|---|
| Row default | as above |
| Row pressed | `ink.primary` @ 6% wash over the full row width, instant on touch, release eases 120 ms; selection haptic |
| Row focused (keyboard) | the ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)); the row stands full width in the panel, so its box is `s6 - s2` (16) in from each side. The panel clips its rows, so the box is also `s1` (4) in at the top and bottom and the ring stays inside the row |
| Row disabled (`enabled: false`) | label, glyph, meta and external icon `ink.quaternary` (no alpha); no press; announced as a disabled button |
| Trigger pressed | tint wash 6% within `radius.sm` |
| Trigger open | `expanded` semantic state true |
| Contextual open | haptic selection click; backdrop, preview and panel animate in |

Menu closes on: row selected (after `onSelected` fires), outside tap (overflow/labeled), backdrop tap or vertical drag on the backdrop (contextual), Escape, screen-reader dismiss, scrolling the anchor's scrollable, window resize/rotation. Keyboard inset changes re-measure and keep it open. Only one ActionMenu is open at a time; opening another closes the first immediately.

## Motion

| What | Duration | Curve | Values |
|---|---|---|---|
| Enter | `durBase` 180 ms | `decelerate` `cubic-bezier(0, 0, 0.2, 1)` | opacity 0 to 1; scale 0.92 to 1 (`actionMenuEnterScale`); rise 4 (`actionMenuEnterRise`) |
| Exit | `durFast` 120 ms | `accelerate` `cubic-bezier(0.4, 0, 1, 1)` | opacity 1 to 0; scale 1 to 0.95 (`actionMenuExitScale`); rise 3 (`actionMenuExitRise`) toward the anchor |

Exit rise: up for a panel below its anchor, down for one above it.

Rise direction: panel opening downward starts 4 px **above** its resting place and settles down; opening upward starts 4 px below and settles up. Contextual backdrop opacity and preview opacity follow the same progress; the preview also rises by the same offset.

Reduced motion: no transition; open and close are immediate.

Reduce Transparency or high contrast (contextual): blur removed (0) and the barrier becomes the page dim (48% in light, 62% in dark).

## Accessibility
- Overflow trigger: button named `semanticLabel` (default "More actions"), exposes expanded state. Labeled trigger: name `"{triggerLabel}, {semanticLabel}"`.
- Open overflow menu: a named route "`{semanticLabel} menu`": covered content leaves the screen-reader tree and focus moves into the menu, but touch outside stays non-modal; screen-reader dismiss closes it.
- Contextual: child exposes every **enabled** item as a custom accessibility action (label = item `semanticLabel` or `label`), so no long press is needed. Open menu is a named route, content beneath is hidden; the backdrop has `dismissSemanticLabel`. The child is one node for a screen reader carrying the menu's actions; a child with several controls of its own is merged into one node.
- Focus stays inside the menu while it is open, in all three kinds (focus loops within).
- Rows: labeled buttons (`semanticLabel` ?? `label`), meta exposed as the value; Enter/Space activate; Escape closes.
- Matching visible label/meta text is silent (excluded from semantics) so rows are announced once.
- Row hit area is the full panel width by at least `rowH` tall.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `panel` | Overflow and labelled: a pane, radius `radius.lg`, tinted `surfaces.surface` at 0.8, the part `glass-pane` inside `panel`. The 1 px border and the level 3 shadow are not drawn. Contextual: as above, not glass; it stands on a ground it has dimmed and blurred itself |
| `row`, `divider`, `glyph-slot`, `label`, `meta`, `external-link-indicator` | As above, on the pane |
| `backdrop`, `preview` (contextual) | As above |
| `trigger` | As above |

- **In and out.** As above. The pane scales, rises and fades with the panel.
- **Row focus and press.** As above, drawn on the pane.
- **Stands in.** Glass is drawn only where the page is declared behind the panel, transparency is on and more contrast is not asked for. Otherwise the panel is drawn as above; more contrast keeps the `hairlines.lineControl` border above.
- Estimated: every number here. No reference picture has been measured for the action menu.

## API

Shared parameters:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `items` | List<AuraActionMenuEntry<T>> | required | overflow and contextual: 2-4 items; labeled: 1-4. Other counts fail an assertion when the menu builds (the constructors are const). |
| `onSelected` | ValueChanged<T> | required | Receives the selected `id` before the menu closes. |
| `semanticLabel` | String | `'More actions'` (contextual: required) | Names the trigger or the open menu. |
| `onOpened` | VoidCallback? | null | Called each time the menu opens (analytics). |

| Constructor | Extra parameters |
|---|---|
| `.overflow` | `inSectionHeader` (bool, false): compact 44 trigger with glyph pinned to the row baseline; among a section header's own actions (inside `AuraSectionHeaderCenteredActionsScope`) it is centred on the label's row instead, padded `s1` on all four sides |
| `.labeled` | `triggerLabel` (String, required); `triggerEmphasis` (`AuraTextButtonEmphasis`, default `brand`) |
| `.contextual` | `child` (Widget, required, must not contain global keys; keeps its own tap); `dismissSemanticLabel` (String, required) |

`AuraTextButtonEmphasis`: `brand`, `ink`, `muted`, `destructive`.

`AuraActionMenuEntry<T>`

| Field | Type | Default | Purpose |
|---|---|---|---|
| `id` | T | required | Returned through `onSelected`. |
| `label` | String | required, non-empty | Row text. |
| `icon` | AuraIconName? | null | Optional bare 18 glyph. |
| `meta` | String? | null | Short contextual metadata, trailing. Rendered in the `kicker` role. |
| `semanticLabel` | String? | null | Overrides the spoken name. |
| `external` | bool | false | Adds the external-link indicator; the caller still performs the route. |
| `enabled` | bool | true | Disabled rows draw their content in `ink.quaternary` and are inert. |

There is no destructive tone: destructive commits do not belong here; route to a confirmation surface instead. Rows act or route reversibly.

## Content guidelines
- Short verb labels; meta is brief context ("vs Jul 31").
- Keep to 2-4 related reversible actions; confirm destructive commits elsewhere.
- Expose the action another way when using the contextual variant.

## Example
```dart
AuraActionMenu<StatementAction>.overflow(
  semanticLabel: 'Statement actions',
  items: const [
    AuraActionMenuEntry(id: StatementAction.compare, icon: AuraIconName.chart,
        label: 'Compare', meta: 'vs Jul 31'),
    AuraActionMenuEntry(id: StatementAction.open, icon: AuraIconName.doc,
        label: 'View full statement'),
  ],
  onSelected: (action) => handleStatementAction(action),
)

AuraActionMenu<ThreadAction>.contextual(
  semanticLabel: 'Conversation actions',
  dismissSemanticLabel: 'Close conversation actions',
  items: const [ /* 2-4 entries */ ],
  onSelected: handleThreadAction,
  child: threadRow,
)
```

## Related
- [AuraActionSheet](action-sheet.md), [AuraConfirmDialog](confirm-dialog.md)
- [Overlays foundation](../../foundations/overlays.md), [Interaction and accessibility](../../foundations/interaction-and-accessibility.md)
