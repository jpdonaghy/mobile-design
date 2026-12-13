---
id: section-footer
kind: component
family: layout-and-containers
name: "AuraSectionFooter"
summary: "The low-key action row at the bottom of a section container."
status: built
size: S
logic: false
deps: [icon, pressable]
---
# AuraSectionFooter

> The low-key action row at the bottom of a section container.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Inset |

## Purpose
Holds one text action in the brand color, with short trailing text at the end if needed. It is the footer of a [Section container](section-container.md), which draws the divider and sets the spacing.

**Use when**
- One local action completes a bounded module about the current subject.
- A download or details action has short trailing text, like "PDF".

**Don't use when**
- The action is a main or destructive one. Use [Button](../01-buttons/button.md).
- The action sits outside a section container. It works only in that footer.
- You have several actions or long trailing text.

## Anatomy
1. **Action**: a text button: optional leading icon, label.
2. **Trailing metadata** (optional): quiet short text at the logical end.

Part ids, back to front: `action`, `hit-area`, `leading-icon`, `label`, `trailing-metadata`, `focus-ring`.

## Variants
None.

| Part | Value |
|---|---|
| Label | `label` role 16/24 · 500, color `wayfinding.link` = `brand.primary` (light `#121524` / dark `#F0F2F6`), one line, ellipsis |
| Leading icon | 18 px, same color as label, gap to label `s1` (4) |
| Metadata | `labelSmall` 14/20 · 500, `ink.secondary` (`#26293D` / `#DCDFE9`) |

## Sizes / Dimensions

| Part | Value |
|---|---|
| Action inner padding | start/end `s2` (8), top/bottom `s1` (4); visual height 24 + 8 = 32 |
| Action hit area / layout min | 48 x 48 (`standardTapTarget`) |
| Pressed wash radius | `radius.sm` (10) |
| Optical offset | the action is translated **`s3` (12) toward the logical start** (left in LTR, right in RTL) so the label's text edge lines up with the container's content gutter instead of its padded button edge |
| Row | start-aligned action, end-aligned metadata, space between |
| Overflow | when the two do not fit on one line, the metadata wraps below, end-aligned, `s1` (4) spacing. The action counts as its width less the 12 offset. |
| Metadata, one line | centred vertically on the 48 tall action |

Footer insets (gap above, side gutters, bottom) come from the container, not from this widget.

## States

| State | Appearance |
|---|---|
| Default | as above |
| Pressed | `ink.primary` @ 6% wash on the action's rounded rectangle; timing as the text button (in 0 ms, out 120 ms) |
| Disabled (`onPressed == null`) | fill `surfaces.surface2`, 1 px `hairlines.line` border, label and icon `ink.quaternary`; announced as a disabled button; 48x48 minimum remains |
| Hover | the pressable's tint (content colour at `affordance.hoverMix`, 4%); a press replaces it |
| Focused | none defined |

## Layout & behaviour
- Action is intrinsic-width (hugs its label). Metadata is not interactive.
- Single line preferred; overflow layout stacks action then metadata (end-aligned).

## Motion
Press wash only (see states). No other animation.

## Accessibility
- Action is a button named by `label`; metadata is plain text, read separately.
- 48 dp target. Contrast: link color on surface passes 4.5:1.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Action copy |
| `onPressed` | VoidCallback? | required | Null renders disabled |
| `leadingIcon` | AuraIconName? | null | 18 px icon before the label |
| `trailingMetadata` | String? | null | Short quiet text at the end (e.g. "PDF") |

## Content guidelines
- Label: a verb phrase, two to four words ("Download statement").
- Metadata is a format or count, a few characters.

## Example
```dart
AuraSectionFooter(
  label: 'Download statement',
  leadingIcon: AuraIconName.download,
  trailingMetadata: 'PDF',
  onPressed: download,
)
```

## Related
[AuraSectionContainer](section-container.md) · [AuraSectionHeader](section-header.md) · [Iconography](../../foundations/iconography.md)

## Reconciliation notes
- The leading icon glyph is any `AuraIconName`; `download` is the canonical use.
