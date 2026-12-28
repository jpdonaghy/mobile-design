---
id: overlays
kind: foundation
name: "Overlays"
summary: "Where sheets, dialogs and menus sit, what dims behind them, and which goes on top."
status: spec
---
# Overlays

> Where sheets, dialogs and menus sit, what dims behind them, and which goes on top.

How Aura's transient surfaces are placed, dimmed, stacked and chosen. Components: [AuraSheet](../components/09-overlays/sheet.md), [AuraActionSheet](../components/09-overlays/action-sheet.md), [AuraConfirmDialog](../components/09-overlays/confirm-dialog.md), [AuraActionMenu](../components/09-overlays/action-menu.md), [AuraFullScreenModal](../components/09-overlays/full-screen-modal.md).

## AuraOverlayScope: the one placement policy

An inherited setting that decides where transient surfaces are mounted. It adds no visuals, semantics, focus or motion; it does not draw or clip a boundary.

| Field | Default | Governs |
|---|---|---|
| `useRootNavigator` | true | Navigator-based surfaces: sheets, stack, action sheet, confirm dialog, full-screen modal, multi-select sheet, side panel |
| `useRootOverlay` | true | Overlay-entry surfaces: anchored menus (`AuraActionMenu`), toasts and the like |

`AuraOverlayScope.local(child)` sets both to false.

**Production default:** root. Modal content mounts above the app shell (tab bar, persistent navigation), so scrims and sheets cover the whole screen.

**Local scope:** for embedded hosts such as component galleries, previews, split views and test harnesses. Everything stays inside the nearest navigator and overlay, i.e. inside the host's own viewport. Menus then measure against that overlay's box, not the screen.

Rules:
- Put the scope **above** the local navigator so pushed routes inherit it.
- A scope needs a descendant navigator/overlay that owns the boundary.
- An explicit per-call override (`useRootNavigator:` on a helper) beats the inherited scope; with neither present the default is root (true).
- Do not wrap a normal production app root in a scope (root is already the default), and do not use it as a substitute for one explicit override.

Platform recreation: model it as a context value with two booleans (`navigator`, `overlay`), resolved as `explicit ?? scope ?? true`.

### AuraOverlayInPlace: shown open, for galleries

An inherited setting for hosts that must show an anchored overlay without opening one: a gallery, a preview, a test. An anchored component below it (`AuraActionMenu`) lays itself out in place, its trigger and its panel in one box that keeps its size whether the panel is open or not, and mounts nothing in an overlay.

| Field | Default | Governs |
|---|---|---|
| `open` | true | Whether each anchored overlay below starts open |

After the start it behaves as it does in an app: the trigger opens and closes it with the same motion, choosing a row closes it, Escape closes it. In place there is no outside tap and no one-at-a-time rule. It is read once, when the component first builds. Apps never use it.

A [full-screen modal](../components/09-overlays/full-screen-modal.md) drawn under this setting keeps its header, body and footer. The host retains its route, Back handling and keyboard focus even if it has its own navigator. Close can call the supplied callback and never pops the host.

## Scrim and barrier tokens

| Surface | Barrier | Value | Dismisses by tap? |
|---|---|---|---|
| `AuraSheet`, `AuraSheetStack` | `surfaces.scrim` | the page dim: 48% in light, 62% in dark | yes (unless `isDismissible: false`, or a stack `canDismiss` guard) |
| `AuraConfirmDialog` | `surfaces.scrim` | the page dim | **no**: tap nudges the dialog |
| `AuraActionMenu.contextual` | `surfaces.scrim` | 22% (`contextMenuBarrierOpacity`) plus backdrop blur sigma 4 (`contextMenuBackdropBlur`); with Reduce Transparency or high contrast: blur 0 and the page dim | yes; also vertical drag |
| `AuraActionMenu.overflow` / `.labeled` | none | non-modal; outside tap closes | n/a |
| `AuraActionSheet` | the sheet's: it is shown as an `AuraSheet` | the page dim | yes (unless `isDismissible: false`) |
| `AuraFullScreenModal` | none | opaque page (`surfaces.paper`) | n/a |

`surfaces.scrim`: light `#121524` / dark `#0B0D14` (palette `cool`): a near-black bed darker than paper in both modes. Every barrier is drawn in it, so the page behind always gets darker, in light and in dark.

**The page dim** (decisions `action-sheet-dim`, `overlay-dim`): everything that covers the page dims it alike, `surfaces.scrim` at 48% in light, 62% in dark, and half of that under glass. One function gives the colour, `aura.pageDim(glass: ...)`; a sheet and a dialog each hand it on under their own name (`AuraSheet.scrimOf`, `AuraConfirmDialog.scrimColor`), and nothing else builds a barrier colour. An action sheet is a sheet (decision `action-sheet-head`) and has the sheet's. The contextual menu keeps its lighter dim and its blur.

Overlay theme tokens (`AuraOverlayTokens`):

| Token | Value | Use |
|---|---|---|
| `contextMenuBarrierOpacity` | 0.22 | neutral scrim behind a contextual menu |
| `contextMenuBackdropBlur` | 4 | blur sigma behind a contextual menu's lifted preview |
| `sidePanelRevealWidthFraction` | 0.84 | viewport fraction occupied by a behind-content side reveal |
| `sidePanelForegroundVeilOpacity` | 0.40 | surface-colored veil over the inactive foreground during side reveals |
| `pageDimOpacityLight` | 0.48 | the page dim, in light |
| `pageDimOpacityDark` | 0.62 | the page dim, in dark |

## Surfaces and elevation

| Surface | Fill | Radius | Shadow |
|---|---|---|---|
| Sheet / action sheet | `surfaces.surface` | top `radius.lg` only | none |
| Confirm dialog | `surfaces.surface` | `radius.lg` | level 3 |
| Menu panel (overflow) | `surfaces.surface` + 1 px `hairlines.line` | `radius.lg` | level 3 |
| Menu panel (contextual) | `surfaces.surface` | `radius.lg` | level 2 |
| Full-screen modal | `surfaces.paper` | none | none |

## Glass

In `material: glass` ([glass](glass.md)) a confirm dialog, a menu's panel and a toast are panes where something is declared behind them. A sheet and an action sheet stay solid, on the full page dim. Each component's spec has the detail.

- **What is behind an overlay** is the page with its bars. The shell declares it: the declaration stands above the navigator and the picture is taken of the page beneath the overlays, so an overlay never reads itself. With nothing declared an overlay is drawn as in `flat`.
- **The page dim under glass is halved**: 24% in light and 31% in dark, behind a sheet, a dialog and an action sheet alike. The contextual menu's barrier and blur are unchanged.
- **Transparency off, or more contrast**: the surfaces and the full barriers above.
- The halved barriers and every pane's tint are estimates.

## Motion summary

| Surface | Enter | Exit |
|---|---|---|
| Sheet | `durMedium` 220 ms, `decelerate` | same |
| Confirm dialog | `durMedium` 220 ms, fade + scale 0.96 to 1, `decelerate` (scrim `durBase` 180 ms) | reverse |
| Action menu | `durBase` 180 ms, `decelerate`, scale 0.92 to 1, rise 4 | `durFast` 120 ms, `accelerate`, scale to 0.95, rise 3 |
| Full-screen modal | `durSlow` 320 ms slide up, `decelerate` | `durMedium` 220 ms, `accelerate` |

Reduced motion: sheets and menus switch instantly; the dialog fades on `durReveal` 160 ms without scale; the full-screen modal fades on `durReveal`.

## Stacking rules

- **One modal at a time**, with these exceptions only:
  - `AuraSheetStack`: at most **two** sheet layers in one route under one barrier (layer one recedes: inset 12, expands to the full detent; layer two is the floor).
  - Over a full-screen modal: only a picker sheet for one of its fields and the discard dialog.
- **Never a dialog over a sheet.** An action sheet returns its choice; the caller closes the sheet, then shows the dialog.
- **Menus**: only one `AuraActionMenu` open at a time; opening another closes the first. Scrolling the anchor's list or resizing/rotating closes it.
- **Dismissal order** in a stack: layer two, then layer one/route. Back and Esc dismiss the top-most surface, by the one rule in [focus and keyboard](../components/00-primitives/focus-and-keyboard.md#escape).
- A toast avoids a sheet's footer (it rises above it).
- Focus: a modal moves focus into itself and returns it to the trigger on close; layer two restores layer one's prior focus.

## Choosing a surface

By the effort the person must spend, not the component:

| Surface | Job | Effort | Examples | Aura |
|---|---|---|---|---|
| Small modal (dialog) | Ask for a decision | under 10 s | Withdraw request? Discard changes? Sign out? | `showAuraConfirmDialog` |
| Bottom sheet | Support a task | 10-30 s | Filter, sort, select, an action menu, 1-3 fields | `AuraSheet`, `AuraActionSheet`, multi-select sheet |
| Full-page modal | Support a workflow | 30 s and up | Request time off, edit direct deposit | `pushAuraFullScreenModal` |
| Anchored menu | Pick one of a few related actions | instant | Statement actions | `AuraActionMenu` |

Decision helper, in order:
1. Only information, no response needed: a toast or banner, not a modal.
2. The action can be undone: don't confirm; do it, then offer Undo in a toast.
3. A single decision with at most two answers that must happen before continuing: a dialog.
4. A selection, action list, filter, sort or quick edit of 1-3 fields where the screen behind still helps: a sheet.
5. Several fields, validation, sections or steps: a full-page modal. A wizard longer than three steps is a page (`AuraRoute`).

Action lists: 1 action inline text button; 2-4 related reversible actions `AuraActionMenu`; 5+ or context-heavy `AuraActionSheet`.

### Dialog rules
- Title is the question; actions are verbs (Withdraw, Discard, Sign out), never OK, Yes or No. At most two actions: dismissive leading, confirming trailing (on top when stacked).
- Message states the consequence in at most two sentences; if it would scroll at the largest text size it belongs in a sheet or page.
- Destructive confirmations use the destructive tone. No icon.
- The scrim never dismisses; Back and Esc do and complete `null` (treat as cancel). Focus starts on the dismissive action and returns to the trigger.

### Full-page modal rules
- Shares the sheet's header: title leading, circular Close (X) trailing. X means the person can leave without finishing; a place they navigate back from is a route.
- Close, Esc, Back and the swipe share one path. With `dirty` and a `discard` question it asks with the destructive dialog; never re-implement the question in the page.
- Body is one scroller on paper; the primary action is in a pinned page footer.

## Related
- [Motion](motion.md), [Radii, elevation, surfaces](radii-elevation-surfaces.md), [Interaction and accessibility](interaction-and-accessibility.md), [Color](color.md)
