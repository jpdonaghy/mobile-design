---
id: field
kind: component
family: inputs-and-forms
name: "AuraField"
summary: "Wraps a form control with a label, a required mark, and help or error text."
status: built
size: L
logic: false
deps: [inline-alert, focus-and-keyboard]
---
# AuraField

> Wraps a form control with a label, a required mark, and help or error text.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
The frame every form question sits in. It shows the label, a mark for required, the box around the control, and one line below for help or an error.

The Field is **controlled, not validating**: it displays whatever `helpText` / `errorText` it is handed. When an error appears or clears (presence at commit, pattern on leave, clearing the instant its check passes) is the composing screen's job.

**Use when**
- A question people answer by typing or picking needs a label, a required mark or help.
- A question has to grey out until the earlier answer it depends on is settled.

**Don't use when**
- People only read the fact. Use [Definition row](../08-lists-and-data/definition-row.md).
- The question has exactly two answers. Use [Binary choice](binary-choice.md).
- It is search. Use [Search field](search-field.md).

## Anatomy
Vertical stack, children stretched to the full width, no external margin (the composition layer owns the air around a Field):
1. **Label row** (optional, `showLabel`): label text, then the required mark, an asterisk.
2. **Gap** between label row and enclosure: `s1 + s1/2` = 6.
3. **Enclosure** (the box around the tenant; absent when `containerless`): fill, 1 px border, radius `radius.md`. Contains the tenant, padded 16 at both horizontal edges.
4. **Gap** `s1` (4) between enclosure and foot.
5. **Foot** (one reserved line): help text, or the error as an inline alert. Dropped entirely only with `collapseEmptyFoot`.

Part ids, back to front: `label`, `required-mark`, `enclosure`, `control`, `foot`. The legend's: `legend-mark`, `legend-word`.

The control sits in a part that draws nothing and wraps it (`tenant` in the widget), so the control's own parts stay named.

Focus-within: the enclosure treats the Field as focused while ANY focusable descendant of the tenant holds focus (so multi-segment tenants light the whole box). Implement with a focus-within listener on the wrapper, not on a single input.

## Variants
There are no style variants; layout switches are `fixedHeight`, `containerless`, `showLabel`, `collapseEmptyFoot` (see Layout).

Enclosure (not containerless), evaluated top to bottom, first match wins:

| State | Fill | Border (1 px) |
|---|---|---|
| `dependentPending` | `surfaces.surface2` (light `#F0F2F6` / dark `#26293D`) | `hairlines.line` (`#DCDFE9` / `#393D50`) |
| `enabled: false` | `surfaces.surface2` | `hairlines.line` |
| error (`errorText != null`) | `surfaces.surface` (`#FFFFFF` / `#1F222D`) | `negative.color` (`#820500` / `#FFABA6`) |
| focus-within | `surfaces.surface` | `brand.primary` (`#121524` / `#F0F2F6`) |
| idle | `surfaces.surface` | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) |

The border is painted as a foreground layer over the fill (it does not change layout size). Radius `radius.md` (soft 14; sharp 6; pill 999).

## Sizes / Dimensions
| Part | Value |
|---|---|
| Enclosure min height | `controlH` (comfortable 48; compact 40; spacious 52) |
| Enclosure horizontal padding | `s4` (16) each side |
| Enclosure vertical padding | 0 when `fixedHeight` (tenant centered); `s3` (12) top and bottom when `fixedHeight: false` |
| Border | 1 px |
| Label type | `labelSmall` 14/20 · 500; one line, ellipsis; color `ink.primary` (`#121524` / `#F0F2F6`), or `ink.secondary` (`#26293D` / `#DCDFE9`) when `!enabled` or `dependentPending` |
| Label to required mark gap | `s1/2` (2); the mark stands on the label's baseline; the label shrinks (ellipsis), the mark does not |
| Required mark | An asterisk (`*`), `requiredMark` 15 · 700, `negative.color` (`#820500` / `#FFABA6`). The label row is the label's line (20) tall with or without it |
| Label row to enclosure | 6 |
| Enclosure to foot | `s1` (4) |
| Foot line height | `bodySmall` 14/20 (text-scaled); reserved even when empty |
| Containerless tenant min height | `standardTapTarget` 48, tenant aligned to logical start |

The required mark is `negative.color` in every state: an error does not change it, and neither does a field that is disabled or dependent-pending. Required fields use the mark, not a "Required" badge. No badge and no "(optional)" stands beside a label.

## States
| State | Visual change |
|---|---|
| Idle | Border `lineControl`, fill `surface`, label `ink.primary` |
| Focused (within) | Border `brand.primary` |
| Error | Border `negative.color`; foot becomes the inline alert; the required mark stays as it is |
| Disabled (`enabled: false`) | Fill `surface2`, border `line`, label `ink.quaternary`; the tenant must itself be disabled (the Field does not block input) |
| Dependent-pending | Same enclosure/label as disabled, AND the tenant is non-focusable and ignores pointer input (excluded from focus traversal). Only for "an earlier answer this depends on is pending"; never for a missing capability (a control you cannot use must not render at all) |
| Help | Plain text foot, `bodySmall` 14/20 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`), one line with ellipsis (wraps, no limit, when text scale > 1.3) |
| Error foot | Inline alert, danger, field variant: 18 px `cancelCircle` icon at start, 8 gap, message in `metadata` 12/16 · 400 (not tabular) `negative.color`; icon top-aligned and centered on the first line; message wraps (never truncated); minimum height = the reserved foot line (20 scaled) so a one-line error does not move the form; a longer error grows the Field. A one-line error is centred in that reserved line |
| Empty foot | Reserved blank line (invisible, keeps its size) |

An error replaces the help in the same slot; help is hidden while an error shows.

## Layout & behaviour
- `fixedHeight: true` (default): enclosure has a `controlH` floor, single-line tenant vertically centered; a composite tenant may grow if it wraps.
- `fixedHeight: false`: for tenants that grow with content (multiline `AuraTextInput`, a time picker with suggestion row): `controlH` floor, 12 vertical padding, content grows from the top.
- `containerless: true`: no fill/border/padding; label, foot, focus grouping, dependent state and semantics remain. For composites whose controls own their chrome (segmented time entry, `AuraCheckboxGroup`, `AuraChoiceGroup`). Tenant is aligned to start with a 48 minimum height.
- `showLabel: false`: no visible label row or the 6 gap; use only when a sheet or Guide header already shows the label. Semantics still carry the label and required word.
- `collapseEmptyFoot: true`: only when the tenant is an `AuraSelectField`. While both `errorText` and `helpText` are null, the `s1` gap and the caption line are dropped and the Field ends at the control. An empty string counts as copy (the line stays). This is the one exception to stable geometry: height changes when copy appears or clears.
- Stable geometry otherwise: help, one-line error and empty foot occupy identical height.
- A Field stretches to its parent's width, so it needs a bounded one.
- RTL: padding and alignment are logical (start/end).
- Publishes read-only context to the tenant (`AuraFieldScope`): `label` (= `semanticLabel ?? label`), `requiredLabel`, `helpText`, `errorText`, `dependentPending`, `containerless`, `enclosureLink` (a layer link on the enclosure's box, so a [Select menu](select-menu.md) can hang from it; it draws nothing, and is null when containerless); `hasError` = `errorText != null`. Tenants read it to fold the label/required/error into their own accessible name and to grey their value when dependent-pending. A tenant must tolerate the scope being absent.

## The legend
`AuraRequiredLegend` says what the mark means, once: the asterisk and the word, as in `* Required`. A form with a required field starts with it, above its first field and above anything else the form shows.

| Part | Value |
|---|---|
| Line | One line of text: the mark, a space, the word. Aligned to the logical start; a long word wraps and is never cut |
| Word | `metadata` 12/16 · 400, proportional figures, `ink.secondary` (`#26293D` / `#DCDFE9`) |
| Mark | The Field's own: `requiredMark` 15 · 700, `negative.color`, on the word's baseline. The line is the word's line (16) tall |
| Margin | None of its own. In a form it is one more block: `grouped` to the first field |

- Not spoken (excluded from semantics): every required field says the word itself.
- It takes no state. A form with no required field does not show it.

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | The localized word ("Required"), the same string the fields take as `requiredLabel` |

## Motion
Enclosure fill and border cross-fade via an animated container: `durBase` 180 ms, curve `standard` cubic-bezier(0.4, 0, 0.2, 1). Under reduced motion the fill and border change at once. Switching `fixedHeight` swaps the enclosure variant.

## Accessibility
- The required mark is not spoken: the tenant says the word in `requiredLabel` as its hint, so a screen reader hears "required" and never "star". The mark and the spoken word come from the one prop, so they cannot differ.
- Outer boundary is a structural semantics container with explicit child nodes and no name of its own; the tenant owns the resolved field name and required context (composed announcement like "Amount, required, edit text").
- The visible label row is excluded from semantics (the tenant announces it through the scope). `semanticLabel` overrides the spoken label published to the tenant.
- Help foot: live region with its text as label (the visible text itself is excluded to avoid double reading). Error foot: inline alert is a polite live region ("status", not "alert"); the icon means color is not the only error signal.
- Dependent-pending removes the tenant from focus and pointer.
- Resting edge uses `hairlines.lineControl` to meet 3:1 non-text contrast; help text is `ink.secondary`.
- Tenant touch target is the tenant's own (`controlH` min 48 comfortable).

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | Label text |
| `child` | `Widget` | required | The tenant |
| `requiredLabel` | `String?` | null | Marks the field required: the asterisk after the label. The localized word is spoken as the tenant's hint and is not drawn |
| `helpText` | `String?` | null | One line of help; a fact the answer needs, never instructions |
| `errorText` | `String?` | null | Error copy replacing help; verbatim from host |
| `enabled` | `bool` | true | Enabled enclosure/label styling; match the tenant |
| `dependentPending` | `bool` | false | Greys enclosure/label; disables tenant interaction |
| `fixedHeight` | `bool` | true | See Layout |
| `containerless` | `bool` | false | Remove enclosure |
| `semanticLabel` | `String?` | null | Spoken label override for the tenant |
| `showLabel` | `bool` | true | Render label row |
| `collapseEmptyFoot` | `bool` | false | Drop empty foot (select tenants only) |

## Content guidelines
- `helpText` is a fact from the API (e.g. "Available: 16 Hours · Vacation"), not instructions.
- `errorText` is host-owned copy; the Field never composes validation text.
- `requiredLabel` is the localized word ("Required"). The Field draws the asterisk and the tenant speaks the word; the legend draws the word once.
- Mark required fields and leave optional ones unmarked. Use the mark on every form.
- Ask only for what is needed. In a form with more optional fields than required ones, cut optional fields first.
- Spacing around Fields: `grouped` gap between Fields, `related` gap from an opener/kicker to the first Field (composition layer, not the Field).

## Example
```dart
AuraRequiredLegend(label: 'Required'),

AuraField(
  label: 'Amount',
  requiredLabel: 'Required',
  helpText: 'Available: 16 Hours · Vacation',
  errorText: amountError,
  child: AuraTextInput(
    contentType: AuraTextInputContentType.amount,
    controller: amountController,
    unit: 'HOURS',
  ),
)
```

## Related
- [AuraTextInput](text-input.md), [AuraSelectField](select-field.md), [AuraFixedPercentPicker](fixed-percent-picker.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md), [../../foundations/motion.md](../../foundations/motion.md)
