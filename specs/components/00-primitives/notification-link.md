---
id: notification-link
kind: primitive
family: primitives
name: "AuraNotificationLink"
summary: "The action link inside a banner or inline alert. Blue, bold and underlined."
status: built
size: S
logic: false
deps: [pressable]
---
# AuraNotificationLink

> The action link inside a banner or inline alert. Blue, bold and underlined.

| | |
|---|---|
| Category | Primitives |
| Tier | Internal atom |

## Purpose
The one style for an action link in a notification. It looks like a link and has a tap area 24 high, so it fits in a line of text.

**Use when**
- A banner or inline alert offers an action.

**Don't use when**
- There is no action to run. The link exists only when an action does.
- You want it in the alert's colour. It stays link blue.

## Anatomy
1. **Label** text, underlined, link-coloured.
2. **Pressable wrapper** (tint wash, radius `radius.sm`) sized to the label with a 24 minimum height.

Part ids, back to front: `pressable-wrapper`, `label`, `focus-ring`.

## Dimensions
| Item | Value |
|---|---|
| Minimum height | `s6` = 24 (the label is vertically centred in it) |
| Width | Shrink-wrapped to the label (width factor 1) |
| Alignment | Logical start, vertical centre |
| Wash radius | `radius.sm` (soft 10; sharp 4; pill 999) |
| Hit area | The 24-high box (`enforceMinTapTarget: false`; no 44/48 inflation) |

## Style
| Property | Value |
|---|---|
| Type | `metadata` 12/16 · weight `strong` = 500 (Medium), tabular figures **off** |
| Colour | `wayfinding.link`: light `#334DC7` / dark `#A8BFFF` (`linkPress` is the same value; no colour change on press) |
| Decoration | Underline, underline colour = text colour |

## States
| State | Behaviour |
|---|---|
| Default | As above |
| Pressed | Standard `tint` press wash of [pressable.md](pressable.md): `ink.primary` @ 6% over the label, instant in, 120 ms out; selection haptic on touch-down |
| Focus | After a key: the canonical ring, from [Pressable](pressable.md). See [focus-and-keyboard.md](focus-and-keyboard.md) |
| Disabled | Not supported: the link exists only when an action handler exists |

## Layout & behaviour
- `AuraBanner`: the link sits below the message text with `s1` (4) spacing above it, start-aligned in the text column.
- `AuraInlineAlert`: the link goes **inline** after the message (`Row`: message flexible, `s1` 4 gap, link) when message width + 4 + link width fits the available width (text measured with the same styles); otherwise it drops below the message (column, start-aligned). When inline, the first line height is `max(lineHeight, s6 24)` so the status glyph stays centred on the first line.
- `styleOf(aura)` exposes the text style so callers can measure the link.

## Accessibility
- Semantics: **link** role (not button), with the label; assistive tap calls `onTap`. Child semantics excluded so it reads once.
- Colour is not the only cue: bold plus underline.
- The 24 minimum target follows WCAG 2.5.8.
- Contrast: link blue against the notification's tone fills is the system's link pairing; do not recolour it to the tone.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Link text |
| `onTap` | VoidCallback | required | Action |
| `AuraNotificationLink.styleOf(aura)` | static | | The text style |

## Content guidelines
Short imperative label (one to three words: "View", "Try again"). One link per notification.

## Used by
`AuraBanner` ([../05-banners-and-alerts/banner.md](../05-banners-and-alerts/banner.md)), `AuraInlineAlert` ([../05-banners-and-alerts/inline-alert.md](../05-banners-and-alerts/inline-alert.md)).

## Related
- [pressable.md](pressable.md)
- [../../foundations/typography.md](../../foundations/typography.md), [../../foundations/color.md](../../foundations/color.md)
