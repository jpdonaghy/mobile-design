---
id: full-screen-modal
galleryScreen: [360, 640]
kind: component
family: overlays
name: "AuraFullScreenModal"
summary: "A page that slides up over everything, for a task with several fields or steps."
status: built
size: L
logic: true
deps: [sheet-header, confirm-dialog, screen, badge]
---
# AuraFullScreenModal

> A page that slides up over everything, for a task with several fields or steps.

| | |
|---|---|
| Category | Overlays |
| Tier | Pattern · Full-bleed |

## Purpose
A page that slides up over the whole screen, navigation bar included. It has the sheet header with a Close button, one scrolling body and an optional footer pinned at the bottom, often holding the main action. Close, Esc, Back and the system back gesture all take one path and can ask whether to discard first.

**Use when**
- A task has several fields, checks, sections or up to three steps, such as requesting time off or editing direct deposit.
- People leave it with the X when they stop, rather than going back.

**Don't use when**
- It is a pick, filter, sort or quick edit of one to three fields. Use [Sheet](sheet.md).
- It is one decision. Use [Confirm dialog](confirm-dialog.md).
- It is a place with its own sections, or a task longer than three steps. Use ordinary pages.

## Anatomy
1. **Page**: opaque full-screen, fill `surfaces.paper`.
2. **Header**: `AuraSheetHeader` (title, optional subtitle, optional badge; circular Close at the end edge), over a 1 px line on its bottom edge.
3. **Body**: one vertically scrolling column of blocks, the first 20 under the head's line. A block keeps no air of its own above it when it comes first. A body that opens with rows that have lines from edge to edge starts at the head's line (`padTop: 0`; decision `page-rows-under-head`), so the first row has the same room above its words as the others. A whole part; what the caller puts in it keeps its own part names.
4. **Footer** (optional): pinned below the body, an [AuraPageFooter](../07-layout-and-containers/page-footer.md). A whole part; what the caller puts in it keeps its own part names.

Part ids, back to front: `page`, `header`, `title`, `subtitle`, `status-badge`, `close`, `body`, `footer`.

## Sizes / Dimensions

| Part | Value |
|---|---|
| Page fill | `surfaces.paper` (light `#F8F9FB` / dark `#13151D`) |
| Header container | top safe area respected; start/end `padScreen` (comfortable 20; compact 16; spacious 24); top `s3` (12); bottom `s3` (12). A 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) on its bottom edge, from edge to edge, painted inside it so it adds no height (decision `full-screen-head-line`) |
| Header content | per [AuraSheetHeader](sheet-header.md): title `sheetTitle` 24/28 · 700; subtitle `body` 16/24 `ink.secondary`; optional badge (dot, `sm`); Close, a filled 44 circle. No kicker, action or required label |
| Body | single scroller (`AuraScreen`), gap between blocks 0 (blocks space themselves), top padding `padTop` (default `s5`, 20, under the head's line; 0 where the body opens with rows that have lines from edge to edge), bottom padding `s8` (40) |
| Body horizontal gutter | each block is padded start/end `padScreen` unless it is a full-bleed block |
| Safe area | top edge handled by the header; with no footer the body's bottom safe area applies; with a footer the body drops it and the footer owns it |
| Footer | placed as given, full width, below the body, not scrolled |
| Status bar style | light icons on dark theme, dark icons on light |

## States

| State | Behaviour |
|---|---|
| Clean | Close, Esc, Back and the system back gesture leave at once. |
| `dirty` and `discard` set | Each of them asks with a destructive [AuraConfirmDialog](confirm-dialog.md) (confirm = leave); closing happens only on confirm. The question opens on the page's own navigator, so it always sits straight over the page. A second Close/Back landing before the dialog is up does not ask again. |
| `dirty` without `discard` | Closes at once. |
| `busy` | Close is disabled (disabled-icon look, see header) and Back/Esc do nothing. If Close had focus when `busy` turned on, the page holds focus so Esc still reaches it afterwards; a page opened busy holds focus itself. |
| `onClose` set | Called instead of popping the route, once closing is settled; the route's native pop is blocked so the flow can leave with a value. |

## Layout & behaviour
- Pushed on the root navigator by default (`AuraOverlayScope.local` or `useRootNavigator` keeps it local). The route is opaque, keeps its state while covered, and has no barrier.
- `fullscreenDialog` semantics: vertical modal presentation, X instead of a back chevron.
- Over this modal only a picker sheet for one of its fields and the discard dialog may open.
- Body blocks are placed as page children with no gap; use full-bleed blocks for edge-to-edge content.
- Primary action lives in the footer (a pinned page footer), not in the header.
- Keyboard focus starts on Close when the page is opened as a route. A host drawing the page under [AuraOverlayInPlace](../../foundations/overlays.md#auraoverlayinplace-shown-open-for-galleries) keeps focus and its own route. The page is a named group there and Close only calls the supplied callback.
- Esc triggers the same close path as the X.

## Motion

| What | Duration | Curve |
|---|---|---|
| Enter | `durSlow` 320 ms | `decelerate` `cubic-bezier(0, 0, 0.2, 1)`; page slides from 100% of its height below (offset y = 1) to 0 |
| Exit | `durMedium` 220 ms | `accelerate` `cubic-bezier(0.4, 0, 1, 1)` |

Reduced motion: no slide; the page fades in over `durReveal` 160 ms (first 160/320 of the enter clock, linear) and out on the exit clock: opacity 1 to 0, linear, over the exit's `durMedium` 220 ms.

## Accessibility
- Role: dialog; scopes and names the route; name = `title`. Content beneath is blocked.
- Close: button with `closeSemanticLabel` (required, non-empty); initial focus.
- Esc and Back close (via the same discard path).
- Heading semantics come from the header identity ([AuraSheetHeader](sheet-header.md)).

## API

| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | String | required, non-empty | Header title. |
| `subtitle` | String? | null | Header subtitle. |
| `badgeLabel` | String? | null | Worded status badge. |
| `badgeTone` | AuraBadgeTone | `neutral` | `success`, `warning`, `danger`, `info`, `neutral`, `brand`, `accent`. |
| `closeSemanticLabel` | String | required, non-empty | Spoken label of Close. |
| `body` | List<Widget> | required | Body blocks in one scroller. |
| `footer` | Widget? | null | Pinned below the body, usually a page footer. |
| `padTop` | double? | null (`s5`, 20) | Space between the head's line and the first body block. Pass 0 when the body opens with rows that have lines from edge to edge. |
| `dirty` | bool | false | Closing would discard input. |
| `discard` | AuraFullScreenModalDiscard? | null | Question asked before closing while dirty. |
| `busy` | bool | false | Something in flight: no closing. |
| `onClose` | VoidCallback? | null | Replaces the default pop. |

`AuraFullScreenModalDiscard`: `title` (String, required), `message` (String?), `confirmLabel` (String, required), `cancelLabel` (String, required). Always shown as a destructive confirm dialog.

`pushAuraFullScreenModal<T>(context, {builder, useRootNavigator, settings})` returns `Future<T?>`, completing with the value the route is popped with. `AuraFullScreenModalRoute<T>` is the underlying route.

## Content guidelines
- Title says the task ("Request time off"). Discard question is a real question ("Discard this request?") with verb answers ("Discard", "Keep editing").
- Never re-implement the discard question in the page; pass `dirty` and `discard`.
- X means leave without finishing; use a route for places people navigate back from.

## Example
```dart
pushAuraFullScreenModal<String>(
  context,
  builder: (_) => AuraFullScreenModal(
    title: 'Request time off',
    closeSemanticLabel: 'Close',
    dirty: form.hasAnswers,
    discard: const AuraFullScreenModalDiscard(
      title: 'Discard this request?',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
    ),
    body: [RequestForm(form: form)],
    footer: AuraPageFooter(child: sendButton),
  ),
)
```

## Related
- [AuraSheetHeader](sheet-header.md), [AuraConfirmDialog](confirm-dialog.md), [AuraSheet](sheet.md)
- [Overlays foundation](../../foundations/overlays.md)
