---
id: binary-choice
kind: component
family: inputs-and-forms
name: "AuraBinaryChoice"
summary: "A question with two answers, such as Yes and No, that can also stay unanswered."
status: built
size: M
logic: false
deps: [pressable, icon]
---
# AuraBinaryChoice

> A question with two answers, such as Yes and No, that can also stay unanswered.

| | |
|---|---|
| Category | Forms |
| Tier | Form · Full-bleed |

## Purpose
A question row with two answers shown as a two-part control below it. People pick one, switch to the other, or tap the chosen one again to clear it.

**Use when**
- A question has exactly two short answers that exclude each other.
- The answer waits for a later save or submit.
- A required question should start with no answer.

**Don't use when**
- The setting takes effect at once. Use [Switch](switch.md).
- People switch between views, like Week and Month. Use [Segmented control](segmented-control.md).
- There are three to six answers. Use [Choice group](choice-group.md).
- The choice approves or declines and acts at once. Use a [Button](../01-buttons/button.md).

## Anatomy
1. Row container (optional bottom hairline).
2. Question (optional `showQuestion`) with the required mark, an asterisk, after it.
3. Segmented control: bordered, clipped rounded container.
4. Selection pill (solid) sliding behind the segments.
5. Two segments (labels).
6. Message lane (always reserved): alert icon + error text.

Vertical order: question, 12 gap, control, 4 gap, message lane.

Part ids, back to front: `row-container`, `question`, `required-mark`, `segmented-control`, `selection-pill`, `segment`, `message-lane`. `segment` repeats, once per option.

## Variants
| Option | Effect |
|---|---|
| `showQuestion` false | question and mark hidden (the 12 gap below them too); `question` still used for semantics |
| `last` true | no bottom hairline |
| `divider` false | no bottom hairline (group separates by space) |

## Sizes / Dimensions
| Part | Value |
|---|---|
| Row min height | `s9 − s1` = 52 |
| Row padding | horizontal `padScreen` (20 / 16 / 24), or 0 when `contained`, vertical `s3` (12) |
| Bottom hairline | 1 px `hairlines.line` (`#DCDFE9` / `#393D50`) |
| Question | `body` 16/24 · 400, `ink.primary` (`#121524` / `#F0F2F6`), wraps; the required mark after its last word, `s1/2` (2) from it and on its baseline, never alone on a new line. The mark is the one a Field draws: an asterisk, `requiredMark` 15 · 700, `negative.color` (`#820500` / `#FFABA6`) in every state |
| Control radius | `radius.md` (soft 14; sharp 6; pill 999) |
| Control fill | `surfaces.surface` (`#FFFFFF` / `#1F222D`) |
| Control border | 1 px (see States) |
| Segment width | `max(44, 50% of the available content width)` each (`s8 + s1` = 44 floor); two segments fill the row. With unbounded width: `max(s9 + s5 = 76, widest label + 2 × horizontal padding)` |
| Segment min height | `s8 + s1` = 44 (whole segment takes the tap); control is 44 tall inside its 1 px border |
| Segment padding | horizontal `s4` (16), or `s2` (8) when system text scale > 1; vertical `s2` (8) |
| Segment label | `labelSmall` 14/20 · 500, one line, ellipsis, centred |
| Selection pill inset | `binaryChoiceInset` 3 on all sides of the control's inner area; half-width, full height; radius `radius.md − 3` (soft 11) |
| Message lane | alert icon `s4` (16) in `negative.color`, gap `s1` (4), text `bodySmall` 14/20 · 400 in `negative.color`, one line, ellipsis. Lane height reserved when hidden |

## States
| State | Control border | Segment label | Pill |
|---|---|---|---|
| Unanswered | `hairlines.lineControl` (`#7B8290` / `#9AA1AD`) | `ink.secondary` (`#26293D` / `#DCDFE9`) | hidden (opacity 0) |
| Selected | `hairlines.lineControl` | selected: `selection.onIndicator` (`#F0F2F6` / `#121524`); other: `ink.secondary` | `selection.indicator` (`#121524` / `#F0F2F6`) behind the selected segment |
| Error, unanswered (`errorText` set) | `negative.color` (`#820500` / `#FFABA6`) | `ink.secondary` | hidden; message lane visible; the required mark stays as it is |
| Error, answered | `lineControl` | as selected | as selected |
| Disabled (`onChanged` null) | `hairlines.line` | `ink.quaternary` (`#54565A` / `#9AA1AD`) | as state, no taps |
| Pressed | `ink.primary` @ 6% wash over the pressed segment (clipped by the control radius), instant in, 120 ms ease-out out | | |

## Layout & behaviour
- Controlled: `selectedValue` null, first or second option value; any other value reads as unanswered.
- Tap unselected segment: `onChanged(option.value)`. Tap selected segment: `onChanged(null)`.
- Keys: the control is one Tab stop, and keyboard focus draws the canonical ring round it, on its radius. The key toward the start chooses the first answer and the key toward the end the second: Left and Right the way they point, Up as the first, Down as the second, Home and End the same. A key for the answer already chosen calls nothing. Enter or Space clears the answer, as a tap on it does; with no answer they do nothing. Disabled, it takes no focus. See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- First option at logical start, second at end (RTL mirrors, pill included).
- The pill remembers the last selected side, so when deselected it fades in place instead of sliding.
- Haptic: selection tick on touch-down.

## Motion
| What | Duration | Curve |
|---|---|---|
| Pill slide between segments | `durBase` 180 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Pill fade (answered / unanswered) | `durFast` 120 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
| Segment label colour change | `durFast` 120 ms, with the pill | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |
Reduced motion: the slide is instant (0 ms); the fade keeps its duration.

## Accessibility
- Outer node: container with explicit child nodes; label = `semanticLabel ?? question`; value = selected option's `semanticLabel ?? label`; hint = `errorText ?? requiredLabel`.
- Segment node: button, label `semanticLabel ?? label`, toggled, in mutually exclusive group, enabled.
- Message lane is a live region; the visible question is excluded from the semantics tree (the outer label speaks it).
- Segments are >= 44 tall. Control border and selected pill meet 3:1 non-text contrast.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `question` | `String` | required | Question above the control |
| `firstOption` | `AuraBinaryChoiceOption<T>` | required | Start segment |
| `secondOption` | `AuraBinaryChoiceOption<T>` | required | End segment |
| `selectedValue` | `T?` | null | Controlled answer |
| `onChanged` | `ValueChanged<T?>?` | null (disabled) | Option value or null on deselect |
| `requiredLabel` | `String?` | null | Marks the question required: the asterisk after it. The localized word is spoken as the hint and is not drawn |
| `errorText` | `String?` | null | Localized validation message |
| `semanticLabel` | `String?` | null | Spoken override for the question |
| `showQuestion` | `bool` | true | Show visible question and mark |
| `last` | `bool` | false | Suppress hairline |
| `divider` | `bool` | true | Draw hairline |
| `contained` | `bool` | false | Omit horizontal padding when the parent already supplies the gutter |

`AuraBinaryChoiceOption<T>`: `value` (T, required), `label` (String, required), `semanticLabel` (String?).

## Content guidelines
- Answer labels are single short words ("Yes" / "No"); they must fit on one line (they ellipsize).
- Required questions start unanswered; error copy is localized by the caller.

## Example
```dart
AuraBinaryChoice<String>(
  question: 'Were you injured on shift?',
  firstOption: const AuraBinaryChoiceOption(value: 'yes', label: 'Yes'),
  secondOption: const AuraBinaryChoiceOption(value: 'no', label: 'No'),
  selectedValue: answer,
  onChanged: (value) => setState(() => answer = value),
)
```

## Reconciliation notes
- The message renders on one line with an ellipsis, though an earlier description says it wraps. The build wins.
- The control's 1 px border is inside the 50% + 50% segment row, so the second segment's outer 2 px can be clipped by the rounded clip; reproduce as two equal halves of the inner area.

## Related
- [AuraChoiceGroup](./choice-group.md), [AuraSegmentedControl](./segmented-control.md), [AuraSwitch](./switch.md)
- [Color](../../foundations/color.md), [Motion](../../foundations/motion.md)
