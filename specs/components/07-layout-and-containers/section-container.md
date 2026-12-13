---
id: section-container
kind: component
family: layout-and-containers
name: "AuraSectionContainer"
summary: "A plain surface for one bounded module about what the page is showing."
status: built
size: S
logic: false
deps: [card, divider]
---
# AuraSectionContainer

> A plain surface for one bounded module about what the page is showing.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Inset |

## Purpose
A surface for content that has to be read together, like a chart and its ledger or a few related rows. It is styled like a [Card](card.md), yet it is never tapped as a whole and never nests.

**Use when**
- A bounded module about the current subject, like a chart, its ledger and one action.
- A few related rows about the current subject have to read as one unit.

**Don't use when**
- Plain facts read clearly in the normal flow of the page.
- It is an object that could travel to another screen. Use [Card](card.md).
- It would nest, be tapped as a whole, or sit inside a card.

Place it **beneath** an `AuraSectionHeader`, never around one (containment matrix). Inside it, `AuraChipRail`, `AuraQuickLinks` and `AuraBanner` are not allowed; `AuraButton` is conditional (at most one local action, normally via `AuraSectionFooter`).

## Anatomy
1. **Surface**: the card's surface tokens (card-axis fill, 1 px border, shadow, radius `lg`), painted by the container itself, not by the card widget; clipped.
2. **Body**: padded area holding `child`.
3. **Footer block** (only when `footer` is set): gap, 1 px divider, then the footer slot (an [AuraSectionFooter](section-footer.md)).

Part ids, back to front: `surface`, `body`, `divider`, `footer`. The `footer` part is the slot only, inside the footer's side and bottom padding.

## Variants
`AuraSectionContainerVariant` changes only the body padding.

| Variant | Body padding (start / top / end / bottom), no footer | With footer |
|---|---|---|
| `content` (default) | `padCard` all sides (20) | `padCard`, `padCard`, `padCard`, **0** |
| `rows` | `padCard` horizontal (20), `s1` vertical (4) | `padCard`, `s1` (4), `padCard`, **0** |

`rows` is for list rows that carry their own vertical padding (the container owns only the horizontal gutter plus a 4 px top/bottom).

## Sizes / Dimensions

| Part | Value |
|---|---|
| Surface fill | `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`) under the default `soft` card axis |
| Border | 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) (card axis: `flat` same border; `elevated` transparent) |
| Shadow | card axis: soft level 1, flat none, elevated level 2 (see [AuraCard](card.md)) |
| Radius | `radius.lg`: soft 20 |
| `padCard` | comfortable 20; compact 14; spacious 24 |
| Gap body to divider (`sectionFooterBeforeRule`) | 6 |
| Divider | 1 px, `hairlines.line`, no vertical margin, inset `padCard` on both sides (not edge to edge) |
| Gap divider to footer (`sectionFooterAfterRule`) | `s2` (8) |
| Footer padding | start `padCard`, top 8 (this is the gap divider to footer, counted once), end `padCard`, bottom `sectionFooterBottomInset` = `s1` (4) |
| Width | fills the width the parent gives (inside a screen, wrap in `.fullBleed()` equivalent or give the screen gutter yourself) |

Footer block height after the body: 6 + 1 + 8 + footer row (48, the footer's tap target) + 4 = 67.

## States
Static: no interactive states on the container. The footer action and any body content own their own states.

## Layout & behaviour
- Column: body, then (if footer) 6 gap, divider, footer. Children stretch to the container width. The container shrink-wraps its height.
- The clip prevents content from painting past the rounded corners.
- RTL: padding is directional; the footer's optical offset flips (see section footer).
- No scrolling, no max width of its own.

## Motion
None.

## Accessibility
- Exposed as a semantics container (grouping only), not a button, not a card.
- Footer action is the only target the container adds.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `child` | Widget | required | Module body |
| `footer` | Widget? | null | Footer slot, expected to be `AuraSectionFooter`; adds divider and insets |
| `variant` | AuraSectionContainerVariant | `content` | `content` or `rows` (body padding) |

## Content guidelines
- One module per container; one local action at most, in the footer.
- Do not draw your own rule or action boundary in the body when a footer is set.

## Example
```dart
AuraSectionContainer(
  child: AuraCompositionBar(...),
  footer: AuraSectionFooter(
    label: 'Download statement',
    leadingIcon: AuraIconName.download,
    trailingMetadata: 'PDF',
    onPressed: download,
  ),
)
```

## Related
[AuraSectionFooter](section-footer.md) · [AuraSectionHeader](section-header.md) · [AuraCard](card.md) · [AuraGroup](group.md) · [Composition & containment](../../foundations/composition-and-containment.md)

## Reconciliation notes
- The divider's `y: 0` removes its default 8 px vertical margin.
