---
id: search-field
kind: component
family: inputs-and-forms
name: "AuraSearchField"
summary: "A small filled search box that narrows a list or index right where it is."
status: review
size: M
logic: false
glass: true
deps: [icon, focus-and-keyboard, glass]
---
# AuraSearchField

> A small filled search box that narrows a list or index right where it is.

| | |
|---|---|
| Category | Navigation (documented here with the inputs) |
| Tier | Navigation · Inset |

## Purpose
A compact search box that narrows a list, like past conversations, as people type. It has no label and no submit step.

**Use when**
- People filter a history or another index on the same screen.
- Typing changes what is shown, with no submit step.

**Don't use when**
- It is a labelled question in a form. Use [Field](field.md) with a [Text input](text-input.md).
- The search opens its own results page with suggestions.

## Anatomy
1. **Surface**: filled rounded container.
2. **Focus border** (foreground layer, 1 px): transparent at rest, brand when focused.
3. **Search icon** (start): `search` glyph in a 48 x 48 slot.
4. **Text field**: borderless, zero padding, vertically centered.
5. **Placeholder** (hint): single line, ellipsis.
6. **Clear button** (end): `close` glyph in a 48 x 48 button; only when text is non-empty.

Part ids, back to front: `surface`, `focus-border`, `search-icon`, `text-field`, `placeholder`, `clear-button`.

## Variants
| Variant | Fill | Radius | Shadow | Border (1 px) |
|---|---|---|---|---|
| Default (`floating: false`), rest | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) | `radius.md` (soft 14; sharp 6; pill 999) | none | `brand.primary` at alpha 0 (invisible) |
| Default, focused | same | same | none | `brand.primary` (`#121524` / `#F0F2F6`) |
| Floating, light, rest | `surfaces.paper` (`#F8F9FB`) | `radius.pill` (999) | `navResting`: 0 4 16 rgba(15,18,26,0.102) + 0 1 3 rgba(15,18,26,0.0588) | transparent |
| Floating, light, focused | same | pill | `navResting` | `brand.primary` |
| Floating, dark, rest | `surfaces.surface` (`#1F222D`) | pill | none (elevation replaced by tone) | `hairlines.lineStrong` (`#494F60`) |
| Floating, dark, focused | `surfaces.surface` | pill | none | `brand.primary` (`#F0F2F6`) (focus is the only brand edge) |

`floating` is a placement option for a bottom dock.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Min height | 48 (`standardTapTarget`); the text field is vertically centered |
| Border | 1 px, drawn over the fill (does not change size) |
| Search icon | size `s5` = 20, in a 48 x 48 slot, centered |
| Search icon color | `ink.tertiary` (`#494F60` / `#C1C5D0`) rest; `brand.primary` when focused |
| Text type | `body` 16/24 · 400, `ink.primary` (`#121524` / `#F0F2F6`) |
| Placeholder | `body` 16/24 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`), 1 line, ellipsis, start-aligned |
| Cursor | `brand.primary` |
| Selection | `selection.container` |
| Clear button | 48 x 48, `close` icon size 20, `ink.secondary`; a pressable (tint wash, pill) with a focus ring, in the Tab order. Its tooltip is a semantics tooltip = `clearSemanticLabel`, not a hover bubble |
| Content padding | 0 (the 48 icon slots provide the inset) |

## States
| State | Change |
|---|---|
| Rest, empty | Placeholder; no border visible; no clear button |
| Focused | Border `brand.primary`; search icon `brand.primary` |
| Has text | Clear button appears at end |
| Floating dark | See Variants |
| Disabled / error / read-only | Not supported |

## Layout & behaviour
- Fills the width its parent gives it; min height 48.
- Keyboard action key is Search; autocorrect and suggestions off.
- Tapping outside unfocuses the field.
- Clear empties the controller, calls `onChanged('')` and returns focus to the field. The clear target is inside the field’s tap region. The next query must reach the controller and results immediately, including with web accessibility enabled.
- Filtering should apply live; debounce is the host's (`searchDebounce` 500 ms is the system token for server-round-trip searches).
- RTL: icon and clear button sit at logical start/end.

## Motion
Surface/border changes animate: `durFast` 120 ms, curve `standard` cubic-bezier(0.4, 0, 0.2, 1); zero duration when reduced motion is on.

## Accessibility
- Expose one enabled, editable text field, including before the first keystroke. The clear action remains a separate control.
- `semanticLabel` is the sole accessible name and is NOT rendered as a visible label.
- The placeholder is exposed as a hint only while the field is empty and differs from `semanticLabel`; the visible placeholder is excluded from semantics.
- Give the 48 x 48 clear action a single spoken label from `clearSemanticLabel`.
- Resting edge is intentionally invisible (filled affordance); focus gives a 1 px brand outline plus icon color change.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

Only the floating field has a glass form, and only where a page is declared behind it. The field in a page's flow is drawn as above.

| Part | In glass |
|---|---|
| `surface` | With `floating: true`: a pane, fully round, tinted `surfaces.paper` in light and `surfaces.surface` in dark, at 0.7. The `navResting` shadow in light and the `hairlines.lineStrong` border in dark are not drawn |
| `focus-border` | As above, over the pane |
| `search-icon`, `text-field`, `placeholder`, `clear-button` | As above, on the pane |

- **Focused.** The pane's tint rises to 0.85 in `durFast`, so what is typed reads over anything.
- **No press behaviour.** A field does not grow under a press.
- **Stands in.** Glass is drawn only where a page is declared behind the floating field, transparency is on and more contrast is not asked for. Otherwise the field is drawn as above.
- Estimated: every number here. No reference picture has been measured for the search field.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `controller` | `TextEditingController` | required | Text state |
| `semanticLabel` | `String` | required | Spoken name |
| `placeholder` | `String` | required | Visible hint |
| `clearSemanticLabel` | `String` | required | Clear button label |
| `onChanged` | `ValueChanged<String>?` | null | Text changed (and `''` on clear) |
| `autofocus` | `bool` | false | Focus on mount |
| `floating` | `bool` | false | Paper/pill/shadow dock treatment; glass where a page is declared behind |

## Content guidelines
- Placeholder names what is searched ("Search by conversation title").
- Do not repeat the label visibly; the semantic label is spoken only.

## Example
```dart
AuraSearchField(
  controller: searchController,
  semanticLabel: searchLabel,
  placeholder: searchHint,
  clearSemanticLabel: clearSearchLabel,
  onChanged: filter,
)
```

## Related
- [AuraTextInput](text-input.md), [AuraField](field.md)
- [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md), [../../foundations/motion.md](../../foundations/motion.md)
