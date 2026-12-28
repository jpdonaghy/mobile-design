---
id: text-input
kind: component
family: inputs-and-forms
name: "AuraTextInput"
summary: "The typing area inside a Field. You pick the kind of content and it sets the rest."
status: built
size: L
logic: true
deps: [field, pressable, focus-and-keyboard, icon, value-primitives]
---
# AuraTextInput

> The typing area inside a Field. You pick the kind of content and it sets the rest.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed (tenant of `AuraField`; has no chrome of its own) |

## Purpose
The editable area inside a Field. You name the kind of content once, and the keyboard, autofill, capital letters, autocorrect and allowed keys follow.

**Use when**
- People type free text or a free number inside a Field.

**Don't use when**
- It is a date. Use [Date picker](../03-calendars-and-time/date-picker.md).
- It is a time. Use [Time picker](../03-calendars-and-time/time-picker.md).
- It is a small count, like 0 to 6 guests. Use a stepper.
- It is search. Use [Search field](search-field.md).

## Anatomy
1. **Editable region** (the text field): borderless, no fill, zero content padding, fills the row.
2. **Placeholder** (hint): format specimen only (e.g. `0.0`), never a label or instructions.
3. **Cursor**: `brand.primary`, drawn by the editable region; it is not a part of its own.
4. **Trailing slot** (at most ONE of): unit word, secure eye toggle, clear button.

Part ids, back to front: `label`, `required-mark`, `enclosure`, `placeholder`, `editable-region`, `unit`, `eye-toggle`, `clear-button`, `foot`.

Row: `[ editable region (expanded) ][ trailing ]`, min height 48, vertically centered (single line) or top-aligned (multiline). The editable region itself has a minimum height of 44 (`touchTarget`) and the whole region is tappable to focus (tap anywhere in it focuses the field).

## Variants (content types)
`AuraTextInputContentType`:

| Value | Keyboard | Capitalization | Autocorrect | Autofill hint | Keystroke filter |
|---|---|---|---|---|---|
| `prose` | text (multiline when `maxLines > 1`) | sentences | on (only type that gets it) | none | none. Multiline allowed |
| `name` | name | words | off | name | none |
| `email` | email address | none | off | email | rejects whitespace |
| `phone` | phone | none | off | telephone number | digits only (grouping is host-supplied via `extraInputFormatters`) |
| `oneTimeCode` | number | none | off | one-time code | digits only; pair with `maxLength` |
| `amount` | decimal number (signed variant if `signed`) | none | off | none | see Amount |
| `duration` | datetime (carries `:` and `.`) | none | off | none | see Duration |
| `identifier` | number | none | off | none | digits only; pair with `secure` when sensitive |
| `credentialUsername` | text | none | off | username | rejects whitespace; suggestions disabled |
| `credentialPassword` | visible-password | none | off | password | none; secure entry on; suggestions disabled |

Autocorrect is on only for `prose`; suggestions are disabled only for the two credential types. All types other than `prose` and `name` use no capitalization. Paste is always allowed; masks reformat pasted content, they never reject it.

### Amount
- Allowed characters: `0-9` and `.` (plus `-` when `signed`). Only one `.`; a keystroke that would add a second is discarded (value unchanged).
- `signed` (amount only): one `-`, only as the first character (`1-2`, `--1` unrepresentable); asks for a signed keyboard.
- `fractionDigits` (amount only, `>= 0`): on commit (blur, done/editing complete, submit) the value is padded with zeros to exactly that many decimals (`7.5` -> `7.50`; empty whole part becomes `0`; `fractionDigits: 0` removes the point). More decimals than allowed are NOT rounded: left as typed so validation can report it. Only values matching `^-?\d*\.?\d*$` are touched; empty or lone `.`/`-` are left. Nothing changes while typing. If normalization changes the text, `onChanged` fires again with the new value, and `onSubmitted` receives the normalized text.
- Pair with `unit` for the trailing word (e.g. `HOURS`, `USD`).

### Duration
Elapsed time as `H:MM` or decimal hours. Digits-only entry with a derived colon:
- Characters accepted: digits and `:` (a `/` typed from the date/time keypad is converted to `:`). Anything else is refused: a keystroke that does not fit changes nothing, and a paste keeps its digits, `:` and `.`, with at most four digits. A value containing `.` is accepted only if it is digits with exactly one `.` (decimal hours, e.g. `8.5`) and is NOT reformatted while typing.
- Colon derivation: at exactly four bare digits the colon is inserted after the second (`0830` -> `08:30`). Fewer than four digits stay bare. A typed `H:MM`/`HH:MM` shape is kept (hours max 2 digits, minutes max 2 digits). Selection-aware replace still works.
- Delete behavior: a colon left at the end, or with no hours before it, goes, leaving bare digits (four bare digits take the colon again). Deleting the colon itself between four digits removes the digit beside it instead (backspace the one before, forward delete the one after) and the colon is derived again from the rest. The caret stays after the same digit, not forced to the end; clearing all digits yields an empty field.
- On commit (blur, done, editing complete, submit): normalized to `H:MM`: `8` -> `8:00`, `85` -> `85:00`; three digits split before the last two (`830` -> `8:30`); `8:` -> `8:00`; `8:3` -> `8:30`; minutes beyond two digits truncated to two; decimal `8.5` -> `8:30` (fraction x 60, rounded half up; 60 minutes rolls to the next hour; a leading zero width of the whole part is kept; lone `.` left as typed). A value that cannot be normalized is left as typed. Range validation (minutes 00-59 etc.) is the host's job.
- A controller value of exactly four ASCII digits attached at mount or when the content type changes is formatted to `HH:MM` after the first frame, so the host is never told of a change while it is building.
- A form's duration field type maps to this content type with `maxLength` 5 (never an `AuraTimePicker`); the host applies only the authored pattern.

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row min height | 48 (`standardTapTarget`) |
| Editable region min height | 44 (`touchTarget`) |
| Value type | `prose`: `body` 16/24 · 400. All other types: `fieldValue` 16/24 · 400 (same metrics at default) |
| Value color | `ink.primary` (light `#121524` / dark `#F0F2F6`); `ink.quaternary` (`#54565A` / `#9AA1AD`) when the owning Field is dependent-pending |
| Placeholder | `fieldValue` 16/24 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`); `ink.quaternary` while disabled or waiting |
| Cursor | `brand.primary` (`#121524` / `#F0F2F6`) |
| Unit gap | `s2` (8) between editable region and unit |
| Unit type | `metadata` 12/16 · 400, `ink.secondary` (`ink.quaternary` while disabled or waiting); digits set tabular (digit runs only; punctuation and letters stay proportional); not selectable; read as a separate node |
| Eye / clear button hit area | 48 x 48 square (`standardTapTarget`), icon aligned to logical end |
| Eye / clear icon size | `s5` = 20 |
| Eye icon color | `ink.secondary` when enabled, `ink.quaternary` when disabled; glyph `eye` while hidden, `eyeOff` (slashed) while revealed |
| Clear icon | `close` glyph, `ink.quaternary` |
| Scroll-into-view padding (keyboard) | `s5` (20) all sides, overridable via `scrollPadding` |
| Multiline | The typing area reserves `minLines` even when empty. It grows to `maxLines` and then scrolls internally. Both limits are between 1 and 4. It has no drag handle. |

Counter text is suppressed: `maxLength` is silent and no interior counter is drawn.

## States
The Field draws the enclosure; this table is the interior.

| State | Interior change |
|---|---|
| Empty | Placeholder shown (if any) |
| Filled | Value in `ink.primary` |
| Focused | Cursor visible; the Field border becomes `brand.primary`. Clear button appears (if enabled) while focused and non-empty |
| Disabled (`enabled: false`) | Not editable, not focusable, tap does nothing; value, placeholder and unit `ink.quaternary` (`#54565A` / `#9AA1AD`); the Field supplies the muted enclosure. Eye icon uses `ink.quaternary` and is inert |
| Dependent-pending (via Field) | Treated as disabled; value, placeholder and unit `ink.quaternary` |
| Error | None inside; the Field draws border/foot |
| Read-only | No read-only mode exists |
| Secure | Value obscured; eye toggle. Reveal re-obscures the instant focus leaves the field |

## Layout & behaviour
- Trailing slot: **at most one** of `unit`, secure eye toggle (`secure` or `credentialPassword`), or `showClearButton` (asserted). Unit wins if present; then secure; then clear (shown only while focused AND non-empty). Clear empties the text and calls `onChanged('')`; it keeps focus behaviour of a tap target of its own.
- The eye and clear buttons show the focus ring on keyboard focus only.
- Eye toggle: tapping flips obscured state and requests focus. Obscured state can be controlled with `obscureText` / `onObscureTextChanged`. Press treatment: compress (scale 0.97, tint wash), release 120 ms, selection haptic on touch-down.
- Secure entry is single-line (`maxLines` must be 1). Secure requires both localized `revealSemanticLabel` and `hideSemanticLabel` (spoken only, never painted).
- Align multiline text and its trailing control at the top. Use `AuraField(fixedHeight: false)`. Reserve lines inside the editor so a tap on any empty line can start typing.
- `signed` and `fractionDigits` apply only to `amount`.
- Commit points for duration and fraction-padded amount: focus loss, editing complete (when no `onEditingComplete`, the field also unfocuses), submit.
- `extraInputFormatters` run after the content-type filter; entry aids only.
- RTL: logical start/end for alignment, trailing slot and unit.
- Keyboard: `textInputAction`, `autofocus`, `focusNode`, `controller` supported.

## Motion
None of its own. Eye/clear press: scale to 0.97 instantly on touch, release eases out over `durFast` 120 ms with `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1); no animation when reduced motion is on. Field border cross-fade is the Field's (180 ms).

## Accessibility
- The editable node is the text field: name = `semanticLabel ?? Field label`, hint = `semanticHint ?? Field requiredLabel`, enabled state reflected. Pass the same string as the Field's label so one coherent name is announced.
- Unit, eye toggle and clear button are independent nodes (not merged into the field). Eye toggle: button with toggled state, spoken label = reveal/hide label depending on state. Clear: button, label `clearSemanticLabel`.
- Min 44 touch region for the editable area, 48 for trailing buttons (non-overlapping).
- Derived colon creates no extra focus stop.
- Help/error and required announcements belong to the Field.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `contentType` | `AuraTextInputContentType` | required | See Variants |
| `controller` | `TextEditingController?` | internal | Text state |
| `focusNode` | `FocusNode?` | internal | Focus |
| `placeholder` | `String?` | null | Format specimen |
| `unit` | `String?` | null | Trailing unit word (amount/duration use) |
| `signed` | `bool` | false | Amount only |
| `fractionDigits` | `int?` | null | Amount only, `>= 0` |
| `secure` | `bool` | false | Obscure + eye toggle |
| `showClearButton` | `bool` | false | Clear when focused and non-empty |
| `maxLength` | `int?` | null | Silent keystroke cap, no counter |
| `minLines` | `int` | 1 | From 1 through `maxLines`, including empty lines |
| `maxLines` | `int` | 1 | 1 to 4 |
| `onChanged` | `ValueChanged<String>?` | null | Text changed (also after commit normalization) |
| `onSubmitted` | `ValueChanged<String>?` | null | Submit (receives normalized text) |
| `onEditingComplete` | `VoidCallback?` | null | Done |
| `enabled` | `bool` | true | |
| `autofocus` | `bool` | false | |
| `semanticLabel` | `String?` | null | Spoken name |
| `semanticHint` | `String?` | null | Spoken hint |
| `scrollPadding` | `EdgeInsets?` | all `s5` | Keyboard avoidance inset |
| `textInputAction` | `TextInputAction?` | null | Keyboard action key |
| `extraInputFormatters` | `List<TextInputFormatter>?` | null | Host formatters after built-ins |
| `revealSemanticLabel` / `hideSemanticLabel` | `String?` | null | Required when secure |
| `obscureText` / `onObscureTextChanged` | `bool?` / `ValueChanged<bool>?` | null | Controlled secure state |
| `clearSemanticLabel` | `String?` | null | Spoken name of Clear; required when `showClearButton` is true |

Asserted constraints: `maxLines` 1-4; secure => `maxLines == 1` and both secure labels; at most one trailing thing; `clearSemanticLabel` whenever `showClearButton`; `signed` only with amount; `fractionDigits` only with amount and `>= 0`.

## Content guidelines
- Placeholder is a format specimen (`0.0`, `(555) 555-0100`), never the label or instructions.
- Never make a user type what autofill already knows: declare the content type.
- Visible character budget belongs in the Field's help text, not an interior counter.
- Pair `maxLength` with `oneTimeCode` for fixed length.
- Prose is the only type for comments/notes; keep to at most 4 visible lines.

## Example
```dart
AuraField(
  label: 'Account number',
  helpText: 'Checking · Deposit starts next pay period',
  child: AuraTextInput(
    contentType: AuraTextInputContentType.identifier,
    controller: acctController,
    secure: true,
    revealSemanticLabel: copy.show,
    hideSemanticLabel: copy.hide,
  ),
)
```

## Related
- [AuraField](field.md), [AuraSearchField](search-field.md), [AuraFixedPercentPicker](fixed-percent-picker.md)
- [../../foundations/typography.md](../../foundations/typography.md), [../../foundations/interaction-and-accessibility.md](../../foundations/interaction-and-accessibility.md)
