---
id: step-indicator
kind: component
family: banners-and-alerts
name: "AuraStepIndicator"
summary: "Shows where someone is in a task with steps: as a row of segments under the step's name, or as a list of every step."
status: review
size: M
logic: true
deps: [icon]
---
# AuraStepIndicator

> Shows where someone is in a task with steps: as a row of segments under the step's name, or as a list of every step.

| | |
|---|---|
| Category | Banners and alerts (progress) |
| Tier | Component · Inset |

## Purpose
A task with a few steps says where you are: "Step 3 of 5", the step's name, and one mark for each step. Two layouts share one set of states. `segments` stands at the top of a step's screen. `list` names every step and stands on a review step, or wherever all the steps are shown at once.

**Use when**
- A task has three to seven steps taken in order, like a set-up or a request with a review at the end.
- People should see which steps are done, which one they are on and which one needs them.
- A day's punches stand in order with now among them: in, now, a meal to come, out. Use `list`, each time as the step's `status` (decision `punch-list-form`). A day that is over has every punch complete.

**Don't use when**
- You show how much of one thing is done. Use [Progress bar](progress-bar.md).
- You show which page of a swipeable set someone is on. Use [Page indicator](../10-navigation/page-indicator.md).
- You show what happened on which day, across days. Use [Timeline](../08-lists-and-data/timeline.md).
- The task has two steps, or more than seven. Two need no indicator; more than seven need fewer, larger steps.

## Anatomy
`segments`:
1. **Position label** - "Step 3 of 5".
2. **Step name** - the current step's name, as the title.
3. **Track** - one segment for each step, in order.

`list`, one row for each step:
1. **Node** - a circle that shows the step's state.
2. **Connector** - a line from a node to the next one.
3. **Name** - the step's name.
4. **Status words** - "Complete", "Current" or "Needs attention". A step not started has none of its state's, and shows its own `status` when it is given one, such as the time it is due. An answered step's answer stands here, under its name (decision `request-step-answer`).
5. **Body** (optional) - a widget of the screen's own under a step's words, such as the open step's answers (decision `request-step-form`).

Part ids, back to front: `position-label`, `step-name`, `track`, `segment` (segments); `connector`, `node`, `name`, `status`, `body` (list). `segment`, `connector`, `node`, `name`, `status` and `body` repeat, once for each step.

## Variants
| `layout` | Look | Use it for |
|---|---|---|
| `segments` (default) | The position label, the step's name, then the track | The top of each step's screen |
| `list` | Every step on its own row, with its state in words | A review step; a summary of the task |

There are no sizes and no tones. The states below are the only colours.

## Sizes / Dimensions
`segments`:

| Part | Value |
|---|---|
| Position label | `kicker` 14/20 · 500 (decision `step-label-size`), `ink.secondary`; wraps |
| Step name | `title` 20/24 · 500, `ink.primary`; `s1/2` (2) under the position label; wraps |
| Track | `s2 + s1/2` (10) under the step name; as wide as the parent |
| Segment | Equal widths; `s1 + s1/2` (6) tall; corners half its height (3); `s1` (4) between segments. Fixed: it does not follow density or text size |
| Steps | 3 to 7 |

`list`:

| Part | Value |
|---|---|
| Row | The node column `s6` (24), `s3` (12), then the words. `s4` (16) under each row but the last |
| Node | A 24 circle (`s6`). Fixed: it does not follow density or text size |
| Number in a node | `metadata` strong 12/16 · 500, never scaled with the text size |
| Glyph in a node | 16 (`s4`) |
| Dot in the current node | `s2 + s1/2` (10) |
| Connector | 2 wide (`s1/2`), corners 1, centred under the node. It starts 2 under its node and ends 2 above the next one. The last step has none |
| Words | `s1/2` (2) down from the row's top |
| Name | `label` 16/24 · 500; wraps |
| Status words | `bodySmall` 14/20 · 400; `s1/2` (2) under the name; wraps |
| Body | `s3` (12) under the step's words; as wide as the words' column. The row grows by it and the connector runs past it. The `s4` (16) under the row comes after it |

## States
A step is in one of four states. They come from `currentIndex` and each step's `error`: steps before the current one are complete, the one at `currentIndex` is current, those after it are not started, and a step whose `error` is true shows the error look wherever it stands. In `list`, `currentIndex` may be the number of steps: then every step is complete and none is current, as a day's punches are when the day is over. The error look holds for the current step too: its segment and its node take the error look, and the position label and the step name are still its own.

| State | Segment | Node | Connector after it | Name | Status words |
|---|---|---|---|---|---|
| Complete | `progress.stepComplete` (`coolNeutral.400` `#9AA1AD` / `coolNeutral.600` `#646A79`) | fill `brand.primary` (`#121524` / `#F0F2F6`), `check` in `brand.ink` (`#F0F2F6` / `#121524`) | solid, `brand.primary` | `ink.primary` | "Complete", `ink.secondary` |
| Current | `brand.primary` | fill `surfaces.surface` (`#FFFFFF` / `#1F222D`), a 2 ring in `brand.primary` drawn inside, the dot in `brand.primary` | dashed, `hairlines.lineStrong` (`#C1C5D0` / `#494F60`), 4 on and 4 off | `ink.primary` | "Current", `ink.secondary` |
| Not started | fill `surfaces.surface`, a 1 edge in `hairlines.lineStrong` drawn inside (decision `step-upcoming-segment`) | fill `surfaces.surface`, a 2 ring in `hairlines.lineStrong` drawn inside, the step's number in `ink.secondary` | solid, `hairlines.lineStrong` | `ink.secondary` | none, or its own `status`, `ink.secondary` |
| Error | `negative.color` (`#820500` / `#FFABA6`) | fill `negative.color`, `exclamation` in `surfaces.surface` | dashed, `hairlines.lineStrong`, 4 on and 4 off | `ink.primary` | "Needs attention", `negative.color` |

It is not interactive: no hover, press, focus or disabled look. Back and Next are the screen's, in its footer. A step's body is the screen's own and may be: the indicator lays it out, and opens and closes it (Motion), and does nothing else with it.

## Layout & behaviour
- `segments`: the track is as wide as its parent and the segments share it equally. `list`: rows stack, each as tall as its words.
- **An error never stands alone.** The indicator only flags the step. The screen adds the alert that fits: an [inline alert](inline-alert.md) under the step when the person can fix it there, or a [banner](banner.md) at the top of the screen when the step failed on our side.
- The position label comes from `progressLabelBuilder(current, total)`, counted from 1. The default is "Step 3 of 5". For a stopped process in `segments`, set `showPosition` to false and name the outcome in the step title. The position and its gap disappear, but the position is still spoken.
- Reading direction: step 1 is at the start, so at the right in right-to-left. In `list` the nodes and connectors stand at the start.
- Text size: the words follow it and wrap. The track, the nodes and the connectors do not. In `list` a row grows with its words and its connector with it.
- In `list`, a plan that has yet to begin uses `currentIndex: -1`. All its steps start numbered and none is current. As with a completed list, there is no position to announce.
- Fewer than 3 steps or more than 7 is an error in debug builds, as is a `currentIndex` that names no step, apart from -1 or the number of steps in `list`. Both are checked when it is built, so a list of steps can be a constant.
- A change of `currentIndex` is drawn at once.
- **Body.** In `list` a step with a `body` draws it under its words. It is usually the current step's: a task taken as steps down one page shows the open step's answers there, and each step still to come stands under them. `segments` draws no body.

## Motion
`segments`: none.

`list`: when `currentIndex`, a step's `error` or which steps carry a `body` changes, the list goes from how it was to how it is on one clock: `durSlow` (320 ms) on `standard`. Nothing moves when it is first built.

- **A body opens and closes.** A body that arrives unfolds downward from under its step's words; one that leaves folds up to there. It is cut at the fold and never squeezed ([`AuraFold`](../00-primitives/pinned-host.md)): its content keeps its size and stands still under the step's words while the fold's edge travels. The `s3` (12) above it opens and closes with it. A body that is taken away is kept, as it was last given, until it has closed; closing, it takes no touch and is not read out.
- **Its content fades.** An opening body's content fades in over the second half of the clock; a closing one's fades out over the first half. While one step closes and the next opens, the two are never both in full.
- **The rows beneath move with the fold**, and a connector grows and shrinks with its row. The list's own height changes with them, so what stands under the list moves too.
- **A node and its line.** A node's fill, ring and mark and a connector's colour cross-fade from the old state to the new on the same clock, and a name's ink turns with them.
- **Words that change.** Status words that change, and a name given new words with its new state (a question while it is open, a short name before and after), fade as a body's content does: the old out over the first half of the clock, the new in over the second, so two lines of words never lie on each other. Words that change the row's height take the rows beneath with them, as a body does. Words that change with no change of state or body change at once.
- **A change while it is moving** starts from where the list is: a fold and a body's fade from where they have got to, a cross-fade from the nearer of its two ends.
- **A body keeps what it holds.** It is one piece from the frame it starts to open until it has closed: what is typed, chosen or focused in it is not lost when the clock ends.
- **A body swapped for another on the same step** changes at once: what is in it is the screen's own.
- **Reduced motion.** Everything changes at once.

## Accessibility
- `segments`: the position label and the step name are one node, read first: "Step 3 of 5, Bank". The track is one more node named by `semanticLabel`, with each step under it.
- `list`: a list named by `semanticLabel`.
- Each step is one node: "Step 2 of 5, Tax, complete". The states are spoken as "complete", "current", "not started" and "needs attention": the four label strings, in lower case. A step's own `status` changes the words shown and never the state spoken. A row's visible words are not read a second time. A step's body is read after its step, as its own content, and keeps its own focus and touch.
- When `currentIndex` changes and `announce` is true, the indicator announces the new position, "Step 3 of 5, Bank", in the ambient reading direction. A screen that moves focus to the step's title instead passes `announce: false`: one or the other, never both. With every step complete there is no position to announce, and nothing is.
- Colour is never the only signal: the position label carries the place, a node carries a check, a dot, a number or an exclamation mark, and the list adds words.
- Pass localized strings.

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `steps` | List<AuraStep> | required | The steps in order, 3 to 7 |
| `currentIndex` | int | required | The current step, counted from 0. In `list`, -1 means all upcoming and the number of steps means all complete |
| `showPosition` | bool | true | Show the position above the title in `segments`. The position is always spoken |
| `layout` | AuraStepLayout | `segments` | `segments` or `list` |
| `semanticLabel` | String | required | The spoken name of the set, such as "Set-up steps" |
| `progressLabelBuilder` | String Function(int current, int total)? | null ("Step 3 of 5") | The position label, shown and spoken |
| `announce` | bool | true | Announce the new position when `currentIndex` changes |
| `completeLabel` | String | `'Complete'` | Status words of a complete step |
| `currentLabel` | String | `'Current'` | Status words of the current step |
| `errorLabel` | String | `'Needs attention'` | Status words of a step in error |
| `notStartedLabel` | String | `'Not started'` | Spoken only |

### `AuraStep`
| Name | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | The step's name |
| `error` | bool | false | The step needs attention |
| `status` | String? | null | Words in place of the state's own, in `list`. The only words a step not started shows |
| `body` | Widget? | null | A widget under the step's words in `list`, such as the open step's answers. Not drawn in `segments` |

## Content guidelines
- Write the place as "Step 2 of 5", then the step's name.
- Step names are short nouns: "Tax", "Bank", "Review".
- Say what is wrong in the alert, not in the step's name.

## Example
```dart
AuraStepIndicator(
  semanticLabel: 'Set-up steps',
  currentIndex: 2,
  steps: const <AuraStep>[
    AuraStep(label: 'Details'),
    AuraStep(label: 'Tax', error: true),
    AuraStep(label: 'Bank'),
    AuraStep(label: 'Documents'),
    AuraStep(label: 'Review'),
  ],
)
```

## Related
[Progress bar](progress-bar.md), [Page indicator](../10-navigation/page-indicator.md), [Inline alert](inline-alert.md), [Banner](banner.md), [Timeline](../08-lists-and-data/timeline.md), [Page footer](../07-layout-and-containers/page-footer.md).

## Reconciliation notes
- **Source.** Measured from the reference, which proposes this component in both layouts.
- **Complete segment.** The reference mixes the brand colour at 38% over the surface, which sits on no ramp. Here it is the nearest ramp steps, the token `progress.stepComplete`.
- **Quiet text.** The reference draws the position label, the status words and a not started step's name in a weaker ink. Ours has one quiet ink for text, `ink.secondary`.
- **Step names in the list.** The reference draws them bold. The type scale has no 16/24 bold, so they are `label`. Queued as `step-name-weight`.
- **API.** The reference gives each step a state and also passes `currentIndex`. Here the states come from `currentIndex` and a step's `error`, so two current steps cannot be written.
- **Glyph on the error node.** The reference names an ink for words on the negative colour that the tokens do not have; `surfaces.surface` stands in and clears 4.5:1 in light and dark.
