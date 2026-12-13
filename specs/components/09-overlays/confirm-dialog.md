---
id: confirm-dialog
kind: component
family: overlays
name: "AuraConfirmDialog"
summary: "A small pop-up that asks one question with two answers, such as confirming a delete."
status: review
size: M
logic: true
glass: true
deps: [button, focus-and-keyboard, glass]
---
# AuraConfirmDialog

> A small pop-up that asks one question with two answers, such as confirming a delete.

| | |
|---|---|
| Category | Overlays |
| Tier | Composite · Inset |

## Purpose
A dialog in the middle of the screen that asks one question with two answers, one to back out and one to confirm. You get back confirm, back out, or dismissed. Treat dismissed as back out.

**Use when**
- People must answer one question before going on, such as "Discard changes?" or "Sign out?"
- The action deletes or discards something and needs a deliberate confirm.

**Don't use when**
- People can undo it. Do it and offer Undo in a [Toast](../05-banners-and-alerts/toast.md).
- It is a pick, filter, sort or quick edit. Use a [Sheet](sheet.md).
- It holds a form or list, or would scroll at the largest text size. Use a [Sheet](sheet.md) or [Full-screen modal](full-screen-modal.md).
- A bottom sheet is open. Close the sheet first, then open the dialog.
- You need more than two answers, or OK, Yes and No labels. Write the title as the question and label the buttons with verbs.

## Anatomy
1. **Scrim**: full-screen dimmed layer; a tap nudges the dialog and never dismisses.
2. **Container**: raised rounded surface, centered.
3. **Title**: the question.
4. **Message** (optional): the consequence, at most two sentences.
5. **Actions**: dismissive (ghost) and confirming (primary or destructive), side by side or stacked.

The scrim belongs to the route. The dialog widget draws the container only, so it names no `scrim` part.

Part ids, back to front: `container`, `title`, `message`, `actions`.

## Variants

| `tone` | Confirming button | Fill | Label | Pressed fill | Focus ring |
|---|---|---|---|---|---|
| `neutral` (default) | `AuraButtonVariant.primary` | `brand.primary` (light `#121524` / dark `#F0F2F6`) | `brand.ink` (light `#F0F2F6` / dark `#121524`) | `brand.press` (light `#393D50` / dark `#C1C5D0`) | `wayfinding.focus` (= `brand.primary`) |
| `destructive` | `AuraButtonVariant.destructive` | `priority.criticalFill` (light `#D0271D` / dark `#FFABA6`) | `priority.criticalInk` (light `#FFFFFF` / dark `#000000`) | `priority.criticalPress` (light `#820500` / dark `#FE9FA4`) | `priority.criticalFill` |

The dismissive action is always `AuraButtonVariant.ghost`: transparent, 1 px `hairlines.lineStrong` border (light `#C1C5D0` / dark `#494F60`), label `ink.primary`. No icon: the question and the red button carry the meaning.

| `actionLayout` | Layout |
|---|---|
| `auto` (default) | Side by side; stacks when any condition below holds. |
| `stacked` | Always stacked. |

`auto` stacks the actions when **any** of:
- text scale factor is 1.3 or more;
- either label is longer than 12 characters (grapheme count);
- either label (measured one line at `label` 16/24 · 500, at the current text scale) is wider than the room in its half: `(contentWidth - 8) / 2 - 2 * padCard`. At the maximum dialog width (312 - 48 = 264 content) with comfortable `padCard` 20 that is (264 - 8) / 2 - 40 = **88**.

## Sizes / Dimensions

| Part | Value |
|---|---|
| Max width | `dialogMaxWidth` 312 (= `min(312, screen width - 2 * 24)`) |
| Outside margin | `s6` (24) from every screen edge (plus safe area); dialog centered vertically and horizontally |
| Container fill | `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`) |
| Container radius | `radius.lg` (soft 20; sharp 8; pill 28) |
| Container shadow | level 3: `0 6 14 rgba(15,18,26,.059)` + `0 18 40 rgba(15,18,26,.102)` |
| Container border | none |
| Container padding | `s6` (24) on all sides |
| Title | `headlineSmall` 24/28 · 700 · tracking -0.01em, `ink.primary` (light `#121524` / dark `#F0F2F6`) |
| Message | `bodySmall` 14/20 · 400, `ink.secondary` (light `#26293D` / dark `#DCDFE9`); gap above `s2` (8) |
| Gap before actions | `s6` (24) |
| Buttons | md, full width, `controlH` height (comfortable 48; compact 40; spacious 52), radius `radius.md`, horizontal padding `padCard` |
| Gap between actions | `s2` (8) both side-by-side and stacked |
| Side by side | dismissive on the **leading** side, confirming on the trailing; equal halves of the row (equal heights) |
| Stacked | confirming **on top**, dismissive below |
| Scrim | `surfaces.scrim` (light `#121524` / dark `#0B0D14`) at the page dim: 48% in light, 62% in dark (see [overlays](../../foundations/overlays.md)) |

Title and message sit in a vertically scrolling region so that an extreme text size never overflows the screen; the actions stay fixed below it. This is a safety net: content that would scroll belongs in a sheet.

## States

| State | Behaviour |
|---|---|
| Opening | Fades and scales up (see Motion). |
| Scrim tap | Light impact haptic and a nudge: dialog scales 1 to 1.02 to 1 over 180 ms. Never dismisses. Under reduced motion: haptic only, no nudge. |
| Focus | Keyboard focus starts on the dismissive action. A focused button shows a 2 px ring in its focus color. Returns to the trigger on close. |
| Dismissed by Back/Esc | Completes `null`. |

## Layout & behaviour
- Opens on the root navigator so the scrim covers the whole screen, chrome included. `AuraOverlayScope.local` or `useRootNavigator: false` keeps it in a local navigator ([Overlays](../../foundations/overlays.md)).
- App theme is carried into the dialog route.
- Esc and Back dismiss (completing `null`). The route handles Esc, not the dialog widget. Scrim tap does not.
- Do not stack dialogs over sheets. Over a full-page modal only the discard dialog (this component) may open.
- The title is the question; actions are verbs.

## Motion

| What | Duration | Curve |
|---|---|---|
| Route (dialog) | `durMedium` 220 ms | |
| Container fade | route clock | `decelerate` `cubic-bezier(0, 0, 0.2, 1)` |
| Container scale | 0.96 to 1 (`dialogEnterScale`) over route clock | `decelerate` |
| Scrim fade | `durBase` 180 ms (first 180/220 of the route) | `standard` `cubic-bezier(0.4, 0, 0.2, 1)` |
| Scrim-tap nudge | `durBase` 180 ms, two equal halves 1 to 1.02, 1.02 to 1 | `standard` |

Reduced motion: route `durReveal` 160 ms; container fades linearly, no scale; scrim fades with the route; no nudge.

## Accessibility
- Role: alert dialog, scopes and names the route; its name is the title (title text itself is excluded from semantics to avoid double reading). Content behind is blocked from assistive technology.
- Dismissive action takes initial focus; focus returns to the trigger on close.
- Buttons: labeled, Enter/Space activate.
- The scrim is excluded from semantics.

## API

`showAuraConfirmDialog(context, ...)` returns `Future<bool?>`.

| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | String | required | The question. |
| `message` | String? | null | Consequence, at most two sentences. |
| `confirmLabel` | String | required | Verb on the confirming action. |
| `cancelLabel` | String | required | Verb on the dismissive action. |
| `tone` | AuraConfirmDialogTone | `neutral` | `neutral`, `destructive`. |
| `actionLayout` | AuraConfirmDialogActionLayout | `auto` | `auto`, `stacked`. |
| `useRootNavigator` | bool? | null | Null takes the `AuraOverlayScope` above; with none, the root ([Overlays](../../foundations/overlays.md)). Otherwise overrides the scope. |

`AuraConfirmDialog.scrimColor(context)` returns the barrier's colour: the page dim in the forms above, half of it in glass. A caller that builds its own barrier reads it there.

The widget `AuraConfirmDialog` (same fields, plus required `onConfirm`, `onCancel`, and `autofocusCancel` default false) is public for galleries and tests; it draws the container only, without scrim or route.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

| Part | In glass |
|---|---|
| `container` | A pane, radius `radius.lg`, tinted `surfaces.surface` at 0.8, its blur 3 where the theme's is 1.5. The level 3 shadow is not drawn |
| The scrim | Half of the above: 24% in light, 31% in dark. A caller that builds its own barrier reads its colour from `AuraConfirmDialog.scrimColor(context)` |
| `title`, `message`, `actions` | As above, on the pane |

- **Opening and the nudge.** As above. The pane follows the container's scale and opacity.
- **Stands in.** Glass is drawn only where the page is declared behind the dialog, transparency is on and more contrast is not asked for. Otherwise the dialog is drawn as above, with its full scrim.
- **The blur.** A dialog's words lie over a page's words. The owner asked for slightly more blur than the theme's so the page's do not stand among the dialog's own; it is still a light blur, and 3 is an estimate.
- Estimated: every number here. No reference picture has been measured for the confirm dialog.

## Content guidelines
- Title = the question ("Withdraw this request?"). Actions = verbs ("Withdraw", "Keep editing"), never OK/Yes/No.
- At most two actions; dismissive leads, confirming trails (on top when stacked).
- Message: consequence in at most two sentences.
- Destructive confirmations use `tone: destructive`; no icon.

## Example
```dart
final discard = await showAuraConfirmDialog(
  context,
  title: 'Discard this request?',
  message: 'The dates and note you entered won\'t be saved.',
  confirmLabel: 'Discard request',
  cancelLabel: 'Keep editing',
  tone: AuraConfirmDialogTone.destructive,
);
if (discard == true) leave();
```

## Reconciliation notes
- The reference draws title 20/26 bold and message 15/22; this spec uses `headlineSmall` 24/28 and `bodySmall` 14/20 in `ink.secondary`.

## Related
- [AuraSheet](sheet.md), [AuraActionSheet](action-sheet.md), [AuraFullScreenModal](full-screen-modal.md)
- [Overlays foundation](../../foundations/overlays.md)
