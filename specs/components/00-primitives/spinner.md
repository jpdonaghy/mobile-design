---
id: spinner
kind: primitive
family: primitives
name: "AuraSpinner"
summary: "A small turning arc that says something is busy."
status: built
size: S
logic: false
deps: []
---
# AuraSpinner

> A small turning arc that says something is busy.

| | |
|---|---|
| Category | Primitives |
| Tier | Shared atom |

## Purpose
One spinner for every place that waits: a loading button, a switch that is saving, a busy action lane. Whatever shows it picks the size, the stroke and the colour, so it always matches the thing it sits in. It can also stand on its own with words beside it, for a wait that no control owns, such as a list loading its next page.

**Use when**
- A control or a row is busy and how long it will take is not known.
- Something with no control of its own waits for one to three seconds: a search, a list loading more.

**Don't use when**
- Progress is known. Use [Progress bar](../05-banners-and-alerts/progress-bar.md) or [Progress ring](../05-banners-and-alerts/progress-ring.md).
- A whole area is loading and its shape is known. Use [Skeleton](../06-core/skeleton.md).
- The wait is under a second. Show nothing: the pressed state is enough.

## Anatomy
1. **Arc** — one open arc with round ends, drawn inside a square box.
2. **Label** (on its own only) — the words that say what is waiting.

Part ids, back to front: `arc`, `label`.

## API

| Prop | Type | Default | Notes |
|---|---|---|---|
| `size` | double | required | The side of the square box. The arc is drawn inside it, the stroke included. |
| `stroke` | double | required | The arc's thickness. |
| `color` | Color | required | One flat colour. |

Inside a control it takes no theme colour of its own and has no sizes of its own: each component's spec states the three values (the button: 18, stroke 2, the label colour).

## On its own
`AuraSpinner.status` draws the arc with its words. It is the only form that speaks.

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | String | required | What is waiting: "Loading more", "Searching". Always shown. |
| `size` | `AuraSpinnerSize` | `sm` | `sm`: the arc is `spinnerSm` 20 with a `spinnerStrokeSm` 2.5 stroke, and the label follows it on the same line. `md`: the arc is `spinnerMd` 32 with a `spinnerStrokeMd` 3 stroke, and the label sits under it, centred. |
| `delay` | Duration | `waitDelay` 1 s | How long it shows nothing before it appears. |
| `liveRegion` | bool | true | Announce the label when it appears. |

| Part | Value |
|---|---|
| Arc colour | `brand.primary` (light `#121524` / dark `#F0F2F6`) |
| Label | `bodySmall` 14/20 · 400, `ink.secondary`; wraps |
| Arc to label | `s2` 8 |

- For the length of `delay` it draws nothing and says nothing, yet keeps its room, so nothing moves when it appears. A wait that ends inside the delay never shows a spinner.
- While it waits the arc does not turn; it starts from its first frame when it appears.
- It appears over `durBase` (180 ms, `easeOut`), opacity only. Under reduced motion it appears without the fade, still after the delay.
- A new `delay` counts from when the wait began. Once shown it stays shown.
- At `sm` the arc is centred on the label's first line, however many lines the label takes.
- The arc does not scale with text size. The label does, and wraps.
- Pair it with a way to cancel when the wait can run long.

## Layout & behaviour
- The box is exactly `size` x `size`. The arc's outer edge touches the box.
- It does not scale with text size.
- It never takes a tap or focus.

## Motion

| What | Duration | Curve |
|---|---|---|
| One cycle | `spinnerCycle` 1333 ms, looping | The arc shrinks to a short dash and grows back to three quarters of a turn on `standard` while it turns. |

Reduced motion: a still arc of three quarters of a turn, starting from the top. A component may show something else instead (the switch shows a dot).

## Accessibility
Inside a control it is hidden from screen readers. Whatever shows it says what is busy.

On its own it is one node: the label, as a live region unless `liveRegion` is off. It is announced when it appears, after the delay, and never before. The arc itself is hidden.

## Used by
`AuraButton`, `AuraSwitch`, and by spec: slide to confirm, select field, toast, action row, stat, sheet actions.

## Reconciliation notes
- How it moves is a reading: the reference gives only its size and stroke. The owner has not seen it move yet.
- On its own, at `md`, the label under the arc is a reading: the reference gives the two sizes and asks for a label, and shows only the small one with its words.
- The reference draws its spinner as a quarter arc turning on a faint full ring. Ours stays the one open arc, in both forms, until the owner has seen the two side by side.
