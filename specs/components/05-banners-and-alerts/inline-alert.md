---
id: inline-alert
kind: component
family: banners-and-alerts
name: "AuraInlineAlert"
summary: "A short note with an icon about one thing on the screen, such as a field."
status: built
size: M
logic: true
deps: [banner, notification-link, icon]
---
# AuraInlineAlert

> A short note with an icon about one thing on the screen, such as a field.

| | |
|---|---|
| Category | Banners and alerts |
| Tier | Composite · Inset |

## Purpose
A line of text with a colored icon, placed beside the thing it describes. It has no background, border or button, and stays until that thing changes.

**Use when**
- You show the status of a record on screen.
- A form field has an error.
- Some data failed to load and people can retry.
- A field needs a note, like when a change takes effect.

**Don't use when**
- It is about the whole page, like an outage. Use [Banner](banner.md).
- It reports something people did a moment ago. Use [Toast](toast.md).
- You would show more than two in one section. Write one alert that sums them up.
- It labels the status of a row or card. Use [Badge](../04-chips-badges-avatars/badge.md).

## Anatomy
1. **Icon** - outlined glyph, tone `color`, top-aligned and centered on the first text line.
2. **Message** - one polite live region.
3. **Link** (optional) - link-style action after the message (same line if it fits, else next line).

Part ids, back to front: `icon`, `message`, `link`.

## Variants
| Variant | Icon | Gap | Text role | Wraps |
|---|---|---|---|---|
| `snapshot` | 17 | 6 (= `s1` 4 + `s1`/2 2) | `metadata` strong: 12/16 · 500 | wraps (keep copy to one line) |
| `field` (default) | 18 | 8 (`s2`) | `metadata`: 12/16 · 400 | wraps |

Both use non-tabular figures. `snapshot` sits under a card's figure; `field` under a field or in context.

| Tone | Icon + text color light / dark | Default icon |
|---|---|---|
| `info` (default) | `info.color` `#20219E` / `#A8BFFF` | `info` |
| `success` | `positive.color` `#026035` / `#8BD5AD` | `checkCircle` |
| `warning` | `warning.color` `#772900` / `#FFC17B` | `warning` (triangle) |
| `danger` | `negative.color` `#820500` / `#FFABA6` | `cancelCircle` |
| `neutral` | `neutral.color` `#494F60` / `#C1C5D0` | `info` |

`brand` is not allowed (assert). `icon` overrides the glyph.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Container | No fill, border, radius or own padding; width = parent width |
| Icon vertical inset | `max(0, (firstLineHeight - iconSize) / 2)`; firstLineHeight = text line height (16 at 100% text scale, scaled with the text scaler), or `max(lineHeight, 24)` when the link is inline. At 100%: snapshot 0 (text inset 0.5), field 0 (text inset 1) |
| Text vertical inset | `max(0, (iconSize - firstLineHeight) / 2)` so a taller icon centers on a short line |
| Link | `metadata` strong 12/16 · 500, underlined, color `wayfinding.link` (light `#334DC7` / dark `#A8BFFF`); minimum height 24 (`s6`); radius for press wash `radius.sm` 10 |
| Gap message to inline link | 4 (`s1`) |

## States
| State | Change |
|---|---|
| Default | As above. |
| Link pressed | 6% `ink.primary` wash over the link (clipped `radius.sm`), instant in, 120 ms ease-out release; selection haptic, which comes from the shared link. |
| Other | None: not focusable or disabled as a whole; no entrance animation. |

## Layout & behaviour
- Row: icon, gap, flexible text. Icon and text are top-aligned (with the insets above) so the icon centers on the first line at any text scale.
- Link placement is measured: the link goes inline (after the message, 4 gap) only when `messageWidth + 4 + linkWidth <= availableWidth` (available = parent width - icon - gap), measuring single-line text at the current text scale. Otherwise the link takes its own line below the message, start-aligned. An inline link raises the first line height to at least 24.
- Text start-aligned; logical start/end under RTL.
- At most two per section.
- `AuraField` draws its own error this way, through `errorText`.

## Motion
None.

## Accessibility
- Message is a container with a polite live region and the message as its label; the visible text node is excluded from the tree.
- Link is announced as a link, 24 minimum target (WCAG 2.5.8), not a 44 button.
- Icon always present; color is not the only signal.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `message` | `String` | required | The text. |
| `tone` | `AuraBannerTone` | `info` | `neutral`, `info`, `success`, `warning`, `danger` (`brand` asserts). |
| `variant` | `AuraInlineAlertVariant` | `field` | `snapshot` / `field`. |
| `icon` | `AuraIconName?` | tone glyph | Override glyph. |
| `actionLabel` / `onAction` | `String?` / `VoidCallback?` | null | Link; given together. |

## Content guidelines
- One short sentence; link names the fix ("Retry", "Try again").
- Snapshot: one line under a figure. Field errors say what to enter and the limit.
- Link is link blue, bold, underlined, never the tone color.

## Example
```dart
AuraInlineAlert(
  variant: AuraInlineAlertVariant.snapshot,
  tone: AuraBannerTone.warning,
  message: 'Time-off request pending manager review',
)
AuraInlineAlert(tone: AuraBannerTone.warning, message: "2 timecards couldn't load.", actionLabel: 'Retry', onAction: retry)
```

## Related
- [banner.md](banner.md) (includes the message-component decision table), [toast.md](toast.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/typography.md](../../foundations/typography.md)
