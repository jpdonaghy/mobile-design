---
id: banner
kind: component
family: banners-and-alerts
name: "AuraBanner"
summary: "A message across the top of the page about something that affects the whole page."
status: built
size: M
logic: false
deps: [notification-link, icon, pressable]
---
# AuraBanner

> A message across the top of the page about something that affects the whole page.

| | |
|---|---|
| Category | Banners and alerts |
| Tier | Composite · Inset (sits in the screen-padding column; never full-bleed) |

## Choosing a message component

Ask in order; the first yes wins. Severity (neutral, info, success, warning, danger) only sets how loud a message is; scope and persistence pick the type.

| # | Question | Use |
|---|---|---|
| 1 | Does it stop the person from continuing (a blocker, a decision)? | Dialog (`AuraConfirmDialog`) or a sheet. Only information with no response: not a modal |
| 2 | Is it about one thing on this screen (a field, card, row, section) and stays until that thing changes? | `AuraInlineAlert`, in flow beside it |
| 3 | Does it affect the whole page or app and stay true for a while (outage, offline, safety alert, acting for someone)? | `AuraBanner` at the very top of the page content |
| 4 | Is it brief feedback on something the person just did? | `AuraToast` |
| 5 | Still nothing? | It may not need to interrupt at all |

Related decisions:
- An action that can be undone is not confirmed: do it, then offer Undo in a toast.
- Dialog = decision under 10 s (at most two answers, verb labels); sheet = task 10-30 s (selection, filter, 1-3 fields); full-page modal = workflow 30 s+. Never a dialog over a sheet.
- A banner that is not at the very top of the page content is almost always an inline alert.
- Banners and inline alerts are polite live regions (`role="status"`); only a `high` banner is assertive.

## Purpose
A rounded message at the top of the page, filled with the color of its severity. It has a title and can add a time, a message, a link and a close button.

**Use when**
- The whole page is affected for a while, like an outage or a safety alert.
- People are acting for someone else and need to know. Use the neutral kind.
- A page-wide problem has cleared and you want to say so.
- A sheet needs a short note about a failure or guidance. Use the sheet body form.

**Don't use when**
- It is about one thing on the screen. Use [Inline alert](inline-alert.md).
- It reports something people did a moment ago. Use [Toast](toast.md).
- It is a promotion, or a second banner while one is showing.
- It reports the status of one section. Show it in that section's header or list row.
- It recommends an action with a button. Use [Action row](action-row.md).

## Anatomy
1. **Container** - full width of its parent, filled with the tone `soft` color; no border, no shadow.
2. **Leading icon** (optional, `showIcon`) - outlined glyph, 22, tone `color`, aligned to the top of the content row.
3. **Text column** (flexible, fills the remaining width), top to bottom:
   - **Title** (omitted if empty).
   - **Updated** line (optional).
   - **Message** (optional).
   - **Action link** (optional, `AuraNotificationLink`) below the text.
4. **Dismiss button** (optional) - close glyph in a 44 circle (48 hit area) at the logical end, shifted up to line up with the title.

Part ids, back to front: `container`, `leading-icon`, `text-column`, `title`, `updated`, `message`, `action-link`, `dismiss-button`, `focus-ring`.

## Variants
Each tone resolves to a `color` / `soft` pair. `soft` fills the container; `color` draws the icon, title, updated and message text.

| Tone | Fill (`soft`) light / dark | Icon + text (`color`) light / dark | Default icon |
|---|---|---|---|
| `info` (default) | `info.soft` `#EBEEFE` / `#1C2440` | `info.color` `#20219E` / `#A8BFFF` | `info` |
| `success` | `positive.soft` `#DFF6EB` / `#102A22` | `positive.color` `#026035` / `#8BD5AD` | `checkCircle` |
| `warning` | `warning.soft` `#FCECDB` / `#332319` | `warning.color` `#772900` / `#FFC17B` | `warning` (triangle) |
| `danger` | `negative.soft` `#FFE5E7` / `#351B22` | `negative.color` `#820500` / `#FFABA6` | `cancelCircle` (x in circle) |
| `neutral` | `neutral.soft` `#DCDFE9` / `#393D50` | `neutral.color` `#494F60` / `#C1C5D0` | `bell` (page context; pass `icon` for the context) |

`brand` exists on the shared enum (`brand.soft` `#F0F2F6` / `#26293D`, `brand.primary` `#121524` / `#F0F2F6`, icon `sparkle`) for `AuraToast`; it is not a banner severity. Do not use it for banners.

| Level | Meaning |
|---|---|
| `medium` (default) | Polite status (live region). |
| `high` | Assertive alert, announced at once when first shown. For a required fix or a safety alert; pair with `danger`. Visuals are identical. |

A safety alert passes `icon: alert` because nothing failed. An `icon` overrides the tone glyph and is ignored when `showIcon` is false.

## Sizes / Dimensions
Banner has one size; there is no density variant of its own values. Width = parent width.

| Part | Value |
|---|---|
| Corner radius | `radius.md` (soft 14; sharp 6; pill 999) |
| Padding top / bottom / start | 14 (= `s3` 12 + `s1`/2 2) |
| Padding end, no dismiss | 14 |
| Padding end, with dismiss | `s1` (4) |
| Icon size | 22 |
| Gap icon to text | 10 (= `s2` 8 + `s1`/2 2) |
| Gap title to updated; title/updated to message | 2 (= `s1`/2) |
| Gap text to action link | `s1` (4) |
| Gap text column to dismiss | `s1` (4) |
| Dismiss | 44 (`affordance.touchTarget`) visual, 48 (`standardTapTarget`) hit area, glyph `close` 19 in `ink.secondary` (light `#26293D` / dark `#DCDFE9`, not the tone color) |
| Dismiss vertical shift | -6 (= -(`s1` + `s1`/2)): the 48 box starts 8 below the container top (14 - 6), so the glyph centre is 32 below the top edge |
| Container minimum height, with a dismiss | 56 (8 above the dismiss box + 48) |
| Link minimum height | 24 (`s6`) |
| Sheet-body outer gutter | `padScreen` each side (comfortable 20; compact 16; spacious 24) |

### Type
| Text | Role | Size/line-height · weight | Color |
|---|---|---|---|
| Title | `labelSmall` | 14/20 · 500 | tone `color` |
| Updated | `metadata` strong, non-tabular | 12/16 · 500 | tone `color` |
| Message (with title or updated) | `metadata`, non-tabular | 12/16 · 400 | tone `color` |
| Message alone (no title) | `labelSmall` | 14/20 · 500 | tone `color` |
| Action link | `metadata` strong, non-tabular, underlined | 12/16 · 500 | `wayfinding.link` (light `#334DC7` / dark `#A8BFFF`), underline same color |

Type is in the theme's family. Nothing truncates: title and message wrap fully, so large text scales without loss.

## States
| State | Change |
|---|---|
| Default | As above. |
| Entering | On first build: fades 0 to 1 and rises from 8 below (`s2`) to rest. See Motion. |
| Link pressed | 6% `ink.primary` wash over the link, clipped to `radius.sm` (10); fades out over `durFast` 120 ms on release (press-in is instant). Haptic: selection tick on touch-down. |
| Dismiss pressed | Same 6% wash, clipped to a circle (radius 24 on the 48 hit area); same release ease and haptic. |
| Disabled / loading | None drawn. The banner itself is not interactive. |
| Focus | The link and the dismiss button each take focus and show the canonical ring after a key, from [Pressable](../00-primitives/pressable.md). |

Without an `onDismiss` there is no dismiss affordance (a required fix, an outage, or a context banner that cannot be dismissed).

## Layout & behaviour
- Full width in the screen-padding column (the parent supplies `padScreen`). `sheetBody` adds its own horizontal `padScreen` padding on both sides.
- Content row is top-aligned: icon, text column, dismiss all start at the top edge.
- Text is left/start aligned; the logical start/end flip under RTL (padding, icon position and dismiss all use start/end).
- The action link sits below the message, left/start aligned, only as wide as its label.
- Title empty: the title line is not rendered and a lone message uses `labelSmall` so it reads as the banner.
- `AuraBanner.sheetBody`: for a failure or guidance in a sheet body. Takes a required non-blank `message`, optional `title` (default empty), `tone`, `icon`, `showIcon`, `onDismiss`. It has no `updated`, `level` (always `medium`) or action. If `onDismiss` is set, `dismissSemanticLabel` must be non-blank (throws otherwise). Message-only is the norm (title empty, message `labelSmall`).
- Dismissal is not remembered by the banner: the caller removes it and stores the per-alert state.
- Placement: at the very top of the page content, above everything else; one at a time.
- When several conditions apply, the highest severity shows first and the caller queues the rest.

## Motion
| What | Duration | Curve |
|---|---|---|
| Entrance (opacity 0 to 1 + translate-Y 8 to 0) | `durMedium` 220 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Pressed wash release (link, dismiss) | `durFast` 120 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |

Reduced motion: no entrance animation (shown at once); press release is instant. Semantics are kept through the fade so a screen reader never loses the banner.

## Accessibility
- The whole text content is one container with a live region and a single label: title, updated and message joined with ". " (blank parts skipped). The visible text nodes are excluded from the accessibility tree so the exact composition is read once.
- `medium`: polite live region. `high`: additionally sends an assertive announcement of the same label once, right after first layout.
- The link is announced as a link (not a button), 24 minimum target (WCAG 2.5.8); the label is the link text.
- Dismiss is a button with `dismissSemanticLabel` (default `Dismiss`); its 48 hit area meets the tap-target floor. Supply a localized label; it is required for `sheetBody`.
- Color is never the only signal: every banner carries an icon by default.
- Text uses the tone `color` on its own `soft` fill; the pairs are the system's contrast-checked semantic pairs.

## API
Main constructor `AuraBanner(...)`:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | `String` | required | Primary line. May be empty (then message is the headline). |
| `message` | `String?` | null | Supporting text under the title. |
| `updated` | `String?` | null | "Updated 2 min ago" line between title and message. |
| `tone` | `AuraBannerTone` | `info` | `info`, `success`, `warning`, `danger`, `neutral` (`brand` not a banner severity). |
| `level` | `AuraBannerLevel` | `medium` | `medium` (polite) / `high` (assertive). |
| `icon` | `AuraIconName?` | tone glyph | Overrides leading glyph (e.g. `alert`). |
| `showIcon` | `bool` | `true` | `false` drops the icon (text-only). |
| `onDismiss` | `VoidCallback?` | null | Shows the dismiss circle when set. |
| `dismissSemanticLabel` | `String?` | `Dismiss` | Localized dismiss label. |
| `actionLabel` / `onAction` | `String?` / `VoidCallback?` | null | Link under the message. Must be given together. |

`AuraBanner.sheetBody({required message, title = '', tone = info, icon, showIcon = true, onDismiss, dismissSemanticLabel})` as described in Layout.

Enums: `AuraBannerTone { info, success, warning, danger, neutral, brand }`; `AuraBannerLevel { medium, high }`.

## Content guidelines
- Title says the condition ("Payment failed", "You're offline"); message adds one supporting sentence; the link names the fix ("Switch back", "Check in").
- Outages and required fixes are not dismissible (omit `onDismiss`).
- Use `level: high` only for a required fix or a safety alert. A safety alert uses `icon: alert`.
- Any link is link blue, bold, underlined, never the tone color.

## Example
```dart
AuraBanner(
  tone: AuraBannerTone.danger,
  level: AuraBannerLevel.high,
  icon: AuraIconName.alert,
  title: 'Earthquake reported nearby',
  updated: 'Updated 2 min ago',
  message: 'Are you safe? Follow local guidance and check in with your manager.',
  actionLabel: 'Check in',
  onAction: () {},
  onDismiss: () {},
  dismissSemanticLabel: 'Dismiss',
)
```
Sheet body: `AuraBanner.sheetBody(tone: AuraBannerTone.danger, message: 'The request could not be loaded. Try again later.')`.

Neutral markup:
```
banner[tone=danger, role=alert]
  icon(alert, 22) | column( title, updated, message, link("Check in") ) | dismiss(44)
```

## Related
- [inline-alert.md](inline-alert.md), [toast.md](toast.md), [action-row.md](action-row.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/motion.md](../../foundations/motion.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
