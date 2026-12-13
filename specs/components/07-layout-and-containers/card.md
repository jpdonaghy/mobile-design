---
id: card
kind: component
family: layout-and-containers
name: "AuraCard"
summary: "A container for one record that comes from outside the current page."
status: built
size: M
logic: false
deps: [pressable, icon]
---
# AuraCard

> A container for one record that comes from outside the current page.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Inset |

## Purpose
A container for one record that moves as a unit, like today's shift on Home. It is either a plain shell with tappable rows inside, or one tap target for the whole card.

**Use when**
- You preview an object on a workspace or section page.
- A main object or insight should travel as one unit.
- A record from another area appears inside a different screen flow.

**Don't use when**
- You show facts about the page's own subject. Use plain rows.
- You show a group of peers. Use a [List](../08-lists-and-data/list.md).
- It states a status or consequence. Use a [Banner](../05-banners-and-alerts/banner.md).
- It sits in a row of brand cards, like offers or perks. Use a rail card.
- It holds a task with built-in actions. Use [Action row](../05-banners-and-alerts/action-row.md).

Cards never nest (see [containment](../../foundations/composition-and-containment.md)).

## Anatomy
1. **Surface**: rounded rectangle with fill, 1 px border and shadow from the active card style. Painted *outside* the clip so shadows are not cut.
2. **Clip**: everything inside (media, body, press wash) is clipped to the same rounded rectangle.
3. **Media** (optional): any widget, full card width, before the body, no padding.
4. **Body**: padded box holding `child` (fills the width) and, for a tappable card, a trailing chevron.
5. **Chevron** (only when `onTap` is set): `chevron` icon, 22 px, `ink.quaternary`.
6. **Press wash** (interactive only): 6% ink tint over the whole card. Its part id is `press-layer`.

Part ids, back to front: `surface`, `clip`, `media`, `body`, `chevron`, `press-layer`, `focus-ring`.

## Variants
There are no style variants. The surface comes from the ambient **card axis** (theme setting, default `soft`); `elevation` overrides only the shadow of one instance.

| Card axis | Fill | Border | Shadow |
|---|---|---|---|
| `soft` (default) | `surfaces.surface` (light `#FFFFFF` / dark `#1F222D`) | 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) | level 1 |
| `flat` | `surfaces.surface` | 1 px `hairlines.line` | none (level 0) |
| `elevated` | `surfaces.surface` | 1 px transparent | level 2 |

`elevation: AuraCardElevation` (declared with the widget, not in the tokens) replaces the style's shadow only (border and fill unchanged):

| Value | Shadow layers (offset x,y · blur · color) |
|---|---|
| `level0` | none |
| `level1` | 0,1 · 2 · `rgba(15,18,26,0.0392)`; 0,1 · 3 · `rgba(15,18,26,0.0392)` |
| `level2` | 0,2 · 4 · `rgba(15,18,26,0.051)`; 0,6 · 18 · `rgba(15,18,26,0.0588)` |
| `level3` | 0,6 · 14 · `rgba(15,18,26,0.0588)`; 0,18 · 40 · `rgba(15,18,26,0.102)` |

Shadow colors are the same in light and dark. The border is drawn inside the box bounds (it does not add to layout size).

## Sizes / Dimensions

| Property | Value |
|---|---|
| Corner radius | `radius.lg`: soft 20, sharp 8, pill 28 |
| Body padding (all sides) | `padCard`: comfortable 20; compact 14; spacious 24 |
| Gap child to chevron | `s3` (12) |
| Chevron | 22 px, `ink.quaternary` (`#54565A` / `#9AA1AD`), vertically centred against the body |
| Media | full width, natural height, no padding, clipped by the card radius |
| Width | takes the width the parent gives; needs a bounded width |
| Height | shrink-wraps content (see `fillBody`) |

Body layout is a row: `child` (flex, fills remaining width) then, if `onTap`, `s3` gap + chevron; row is vertically centred. With media the card is a column: media, then body.

## States

| State | Static card | Whole-card target |
|---|---|---|
| Default | surface as above | same, plus trailing chevron if `onTap` (long-press-only cards show **no** chevron) |
| Pressed | not applicable | `ink.primary` @ 6% wash over the card, clipped to the radius; appears on touch-down with no animation, eases out over 120 ms on release |
| Hover | not applicable | pressable tint (content colour at `affordance.hoverMix`, 4%); a press replaces it |
| Focused | A card with `onTap`: the canonical ring round the card after a key, from the pressable | none: it is not a control |
| Disabled | not applicable | not applicable (omit `onTap`/`onLongPress`) |

## Layout & behaviour
- A card does not hold general grouping, forms or prose.
- **Interaction modes**: exactly one. Static: `onTap` and `onLongPress` null; children may be interactive. Whole-card: `onTap` and/or `onLongPress` set; the card must contain no other interactive targets, and media must not hold an independent action.
- Tap fires after a 73 ms "tap beat" (`motion.tapBeat`) so the selection haptic lands before the next surface opens; skipped when reduced motion is on. Touch-down fires a *selection* haptic.
- **`fillBody`** (default false, only meaningful with `media`): when the card is given an **exact (tight) height**, the body expands to fill the space below the media, the row stretches, and the chevron stays centred. With a loose or unbounded height it shrink-wraps as normal. Ignored without media. Cannot be measured by intrinsic-size passes (measure with it off).
- RTL: the chevron sits at the logical end; padding is directional.
- Long text in `child` wraps; the card grows.

## Motion
Press wash only: in 0 ms, out 120 ms (`dur.fast`) with `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1). Tap beat 73 ms. No other animation. Reduced motion: no tap beat.

## Accessibility
- Static card adds no semantics owner; media and body descendants stay independent nodes.
- Interactive card is one **button** (enabled) named by `semanticLabel`; tap and long-press actions exposed; every descendant is excluded from semantics, so name the whole object in the label.
- `semanticLabel` is **required** when `onTap` or `onLongPress` is set.
- Hit area is the whole card (always larger than 48x48).
- Do not repeat the label inside the card in a way a screen reader reads twice (an interactive card announces only the label).

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `child` | Widget | required | Content owned by the represented object |
| `media` | Widget? | null | Edge-to-edge media before the padded body |
| `onTap` | VoidCallback? | null | Whole-card tap; reveals the chevron |
| `onLongPress` | VoidCallback? | null | Whole-card long press; no chevron |
| `semanticLabel` | String? | null | Spoken name; required when interactive |
| `elevation` | AuraCardElevation? | null | Per-instance shadow override (`level0..level3`); null keeps the theme's card style |
| `fillBody` | bool | false | Hand slack height to the body when the card has an exact height |

## Content guidelines
- One object per card; a strong title line plus a quiet detail line is the canonical body.
- Object previews with rows: at most three rows, "view all" last (containment matrix).
- Never put buttons, fields or another card inside a whole-card target.

## Example
```dart
AuraCard(
  media: poster,
  semanticLabel: 'Open latest pay statement',
  onTap: openStatement,
  child: AuraDefinitionRow(...),
)
```
```
card(surface, radius=lg, border=1 line, shadow=card-style|override)
  media?            // full width
  body padding=padCard
    row: child(flex) [gap s3, chevron 22 ink.quaternary if onTap]
```

## Related
[AuraSectionContainer](section-container.md) · [Composition & containment](../../foundations/composition-and-containment.md) · [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md) · [Interaction & accessibility](../../foundations/interaction-and-accessibility.md)

## Reconciliation notes
- An earlier description has the card style own surface, border, shadow, radius and padding: padding `padCard` and radius `lg` are in fact read directly from spacing/radii; surface/border/shadow come from the card axis.
