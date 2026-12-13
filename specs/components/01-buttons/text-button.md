---
id: text-button
kind: component
family: buttons
name: "AuraTextButton"
summary: "A plain text action with no fill or border. It works as a button."
status: built
size: M
logic: false
deps: [pressable, icon]
---
# AuraTextButton

> A plain text action with no fill or border. It works as a button.

| | |
|---|---|
| Category | Buttons |
| Tier | Atom · Inset |

## Purpose
A bare text action that sits in someone else's space: a header corner, beside a value, or in a content row where a full button is too heavy.

**Use when**
- A header needs "Cancel" or "Options", or a value needs "Edit" or "Change" beside it.
- A row needs "See all".
- A three-dot icon opens an overflow menu.

**Don't use when**
- The action has its own space, like an action row, form submit or empty-state button. Use [Button](button.md).
- A card or section footer needs one quiet action. Use [Section footer](../07-layout-and-containers/section-footer.md).

## Anatomy
1. **Hit area** — at least 48 x 48 (or 44 x 44), the visual centred (or bottom-centred) in it.
2. **Padded content** — start/end 8 (`s2`), top 4 (`s1`), bottom 4 (`s1`; 0 when `alignToBaseline`).
3. **Leading icon** (optional) — 18 px, then 4 px (`s1`) gap.
4. **Label** — one line, ellipsised, optional underline.
5. **Trailing icon** (optional) — 4 px gap, then 18 px glyph.
6. **Press wash** — 6% `ink.primary` clipped to the radius. Its part id is `press-layer`.

Part ids, back to front: `hit-area`, `padded-content`, `press-layer`, `focus-ring`, `leading-icon`, `label`, `trailing-icon`, `icon`.

Icon-only: one glyph in a 36 x 36 box (glyph 20) inside the hit area; wash is a circle.

## Variants (`AuraTextButtonEmphasis`)

Colour applies to label and icons together. Palette `cool`, light / dark.

| Emphasis | Colour token | Light / dark | Type role | Notes |
|---|---|---|---|---|
| `brand` (default for labelled) | `wayfinding.link` | `#334DC7` / `#A8BFFF` | `label` 16/24 · 500 | Primary affordance in guest space. |
| `ink` (default for icon-only) | `ink.primary` | `#121524` / `#F0F2F6` | `label` 16/24 · 500 | Quieter; keeps brand colour out of content. |
| `muted` | `ink.secondary` | `#26293D` / `#DCDFE9` | `labelSmall` 14/20 · 500 | Supporting header/action copy. Smaller type. |
| `destructive` | `negative.color` | `#820500` / `#FFABA6` | `label` 16/24 · 500 | Remove / discard / sign out only. Not for "subtracts something". |

There is no fill and no border in any variant. Pressed: 6% `ink.primary` wash (light `#121524` / dark `#F0F2F6` @ 6%) over the padded content, clipped to the radius.

## Sizes / Dimensions

There is no size scale; the label's own type decides the size.

| Form | Visual size | Padding | Gap | Icon | Wash radius |
|---|---|---|---|---|---|
| Label (`brand`/`ink`/`destructive`) | height 24 + 4 + 4 = 32; width = 16 + content | start/end `s2` 8; top `s1` 4; bottom 4 (baseline: 0) | `s1` 4 between icon and label | 18 | `radius.sm` (soft 10; sharp 4; pill 999) |
| Label `muted` | height 20 + 8 = 28 | as above | 4 | 18 | `radius.sm` |
| Icon-only (default) | 36 x 36 (`s7 + s1` = 32 + 4) | none | n/a | 20 | `radius.pill` (circle) |
| Icon-only with `size` (the 36 x 36 box applies only when `size` is null) | square `size + s2` (size + 8); with `alignToBaseline`, height = `size + s1` (size + 4), glyph bottom-aligned | none | n/a | `size` (e.g. hero 32) | `radius.pill` |

Tap target: the pressable layout box is at least 48 x 48 (`tapTarget: standard`) or 44 x 44 (`minimum`); the visual keeps its own size inside it. Label max lines 1, ellipsis at the end.

## States

| State | Visual |
|---|---|
| Default | Colour per emphasis. |
| Pressed | 6% ink wash over padded content (instant in, 120 ms eased out); selection haptic on touch-down. |
| Hover | Pointer only: the pressable's tint, the control's content colour at `affordance.hoverMix` (4%) over its surface; a press replaces it. |
| Focus ring | After a key: the canonical ring round the padded content, on its corners, from [Pressable](../00-primitives/pressable.md). Enter or Space presses it. |
| Disabled (`onPressed == null`) | Fill `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`), 1 px `hairlines.line` border (`#DCDFE9` / `#393D50`), label/glyph `ink.quaternary` (`#54565A` / `#9AA1AD`) for every emphasis; no wash, no haptic, same layout (still reserves the 48 / 44 floor). Semantics: button, disabled. |
| Underline | `underline: true` draws a text underline in the label colour (label form only). |
| Loading / selected / error | n/a |

## Layout & behaviour
- Row is hugging (min size), centred; the label is flexible so it truncates rather than overflows.
- `alignToBaseline: true`: the visual is pinned to the bottom of the hit area instead of centred (the target box extends upward and takes layout space); bottom padding drops to 0; the label's last-line descent leading is removed (text box bottom = glyph bottom). For a sized icon-only, the glyph also drops its bottom inset. Use for a trailing action in a bottom-aligned row (section header).
- `tapTarget: minimum` (44 x 44) for density-constrained inline actions where 48 would inflate the row.
- `beatBeforeTap: true` holds 73 ms (`motion.tapBeat`) between the touch-down haptic and `onPressed` when the action opens a sheet or route.
- `leadingIcon` / `trailingIcon` sit inside the label row (logical start / end; RTL mirrors). A chevron trailing icon is the "See all" pattern.
- Haptic: `selection` on touch-down.
- Controlled by the caller; stateless.

## Motion
Press-in 0 ms; release 120 ms `cubic-bezier(0.2, 0.7, 0.2, 1.0)`. No other animation. Reduced motion: release instant, `beatBeforeTap` skipped.

## Accessibility
- Role: button (not link). One authoritative label: `label` for the labelled form, `semanticsLabel` (required) for icon-only; the visible text is excluded from semantics so it is announced once.
- Touch target >= 44 x 44 (48 default) for every form, including a bare glyph.
- Disabled is announced as a disabled button.
- Contrast: `wayfinding.link` is used as a text colour (meets contrast on paper/surface in the cool palette).

## API

`AuraTextButton(...)`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Action text. |
| `emphasis` | AuraTextButtonEmphasis | `brand` | Colour weight. |
| `leadingIcon` | AuraIconName? | null | 18 px glyph before the label. |
| `trailingIcon` | AuraIconName? | null | 18 px glyph after the label. |
| `underline` | bool | false | Underline the label. |
| `onPressed` | VoidCallback? | null | Null = disabled. |
| `alignToBaseline` | bool | false | Pin the visual to the bottom of the hit area. |
| `tapTarget` | AuraTapTarget | `standard` | 48 x 48 vs `minimum` 44 x 44. |
| `beatBeforeTap` | bool | false | 73 ms hold before `onPressed`. |

`AuraTextButton.iconOnly(...)` (factory): `icon` (AuraIconName, required), `semanticsLabel` (String, required), `emphasis` default **`ink`**, `onPressed`, `alignToBaseline`, `tapTarget`, `beatBeforeTap`, `size` (double?, default glyph 20). No label, icons, or underline.

Enum: `AuraTextButtonEmphasis { brand, ink, muted, destructive }`.

## Content guidelines
- Short verbs or nouns ("Edit", "See all", "Cancel"); one line.
- Use `brand` for the primary guest action, `ink` for neutral ones (e.g. "Skip" beside prose), `muted` for quiet header copy, `destructive` only for removal/discard/sign-out (a reversible demotion between lists is `ink`).
- Icon-only: reserve for overflow/kebab; always provide `semanticsLabel`.

## Example
```dart
AuraTextButton(label: 'See all', trailingIcon: AuraIconName.chevron, onPressed: () {})
AuraTextButton.iconOnly(icon: AuraIconName.more, semanticsLabel: 'More options', onPressed: () {})
```

## Reconciliation notes
- Icon-only uses a circular press wash: the default glyph box is 36 x 36, pill radius.
- `AuraTextButtonEmphasis.muted` draws `labelSmall`; this applies only to the labelled form.

## Related
- [button.md](button.md), [pressable.md](../00-primitives/pressable.md)
- [../../foundations/color.md](../../foundations/color.md)
