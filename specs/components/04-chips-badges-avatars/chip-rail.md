---
id: chip-rail
kind: component
family: chips-badges-avatars
name: "AuraChipRail"
summary: "A small label above a wrapped set of chips, such as follow-up prompts."
status: review
size: S
logic: false
deps: [chip, kicker]
---
# AuraChipRail

> A small label above a wrapped set of chips, such as follow-up prompts.

| | |
|---|---|
| Category | Chips, badges, avatars |
| Tier | Composite · Full-bleed (pads itself) |

## Purpose
A small label above a wrapped set of tappable chips. It is the standard "Try asking" block at the bottom of an AI reply.

**Use when**
- An AI reply ends with follow-up prompts that people can tap.
- You show a set of "Try asking" prompts.

**Don't use when**
- There is a single tappable label. Use [Chip](chip.md).
- The action needs high emphasis. Use [Button](../01-buttons/button.md).

## Anatomy
1. Outer padding (the rail owns its screen gutter).
2. Kicker (optional): `AuraKicker`.
3. Wrap of `AuraChip`s, compact size.

Part ids, back to front: `outer-padding`, `kicker`, `chips`.

## Layout & dimensions
| Item | Value |
|---|---|
| Padding, start/end | `padScreen` (comfortable 20; compact 16; spacious 24), always applied, even inside a full-bleed parent |
| Padding, top/bottom | `s2` (8) |
| Kicker → chips gap | `s2` (8) |
| Chip spacing in a row | `s2` (8) |
| Rows | Rows of pills are `s3` (12) apart (decision `chip-row-gap`). Tappable chips are 44 tall round a 32 pill, so their tap areas touch: run spacing 0. Display-only chips (no `onTap`) are 32 tall: run spacing `s3` (12) |
| Alignment | Column, cross-axis start; chips flow from logical start and wrap onto new lines |
| Chip size | `compact` always; each interactive chip lays out 44 tall (32 pill) |
| Chip variant | `variant` applies to every chip, default `defaultStyle` |
| Chip icon | the item's `icon`; no trailing icon |

No edge-flush use case exists; do not scroll horizontally.

## States
Rail has none of its own. Each chip: see [chip.md](chip.md). With `onTap` null every chip is display-only.

## Motion / Accessibility
None of its own; chips are separate button nodes. The kicker is plain text.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `items` | `List<AuraChipRailItem>` | required | Chips to render. |
| `kicker` | `String?` | null | Eyebrow text above the chips. |
| `onTap` | `ValueChanged<AuraChipRailItem>?` | null | Called with the tapped item; null makes chips display-only. |
| `variant` | `AuraChipVariant` | `defaultStyle` | Applied to all chips. `prompt` only for suggested questions. |

`AuraChipRailItem`: `label` (`String`, required), `icon` (`AuraIconName?`).

## Content guidelines
Neutral chips by default; a rail of suggested questions opts into `prompt`. Prompts are short user-voice questions or requests; the kicker is a short eyebrow such as "Try asking".

## Example
```dart
AuraChipRail(
  kicker: 'Try asking',
  items: const [
    AuraChipRailItem(label: 'Why is my pay lower?', icon: AuraIconName.spark),
    AuraChipRailItem(label: 'Set up direct deposit', icon: AuraIconName.spark),
  ],
  onTap: (item) {},
)
```

## Related
[chip.md](chip.md), [../06-core/kicker.md](../06-core/kicker.md), [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md)
