---
id: section-header-scope
kind: primitive
family: primitives
name: "Section header scope"
summary: "How a page tells a section header where it sits, so spacing fits."
status: built
size: L
logic: true
deps: []
---
# Section header scope

> How a page tells a section header where it sits, so spacing fits.

| | |
|---|---|
| Category | Primitives (layout) |
| Tier | Internal contract |

## Purpose
A section header cannot see what is above or below it. The page tells it, so headings never double their gap and rows sit as close to their header as a card does.

**Use when**
- You are building something that stacks children and can hold section headers.

**Don't use when**
- The header sits inside other content, like a card. It keeps its own spacing there.

## Contract

### 1. Markers
| Interface | Meaning | Implemented by |
|---|---|---|
| `AuraSectionHeaderMarker.isSectionHeader` | "I am, or forward to, a section header" | `AuraSectionHeader` (true); `AuraFullBleed` (forwards to its child) |
| `AuraTopInsetMarker.topInset(aura)` | Space this content leaves above its first visible line | `AuraListRow` `s3` 12; `AuraDefinitionRow` `s3` 12; `AuraList` `s3` 12 (0 if it has no groups); `AuraTimeline` `gapList` 12 (0 when empty, when it opens with a month kicker, or when it opens with a band); `AuraFullBleed` (forwards to child) |

`auraIsSectionHeader(w)` recognises a header through transparent wrappers; `auraIsBareSectionHeader(w)` only when `w` itself is the marker (a header wrapped in other widgets keeps the stacker's gutter).

Transparent wrappers (keep their child's box and top edge): semantics, merge/exclude semantics, keyed subtree, padding with **no top inset**. `auraTopInsetOf` additionally looks into the first child of a vertical, top-down flex whose main axis alignment is start (the cross axis does not move the top); anything else reports 0. A marker answers for itself and is never looked through. A wrapper with no child is not a header and has inset 0. A keyed child keeps its key through the stacker.

### 2. Slot scope: `AuraSectionHeaderSlotScope(first, above)`
Wraps every child a stacker places.
- `first`: the child opens the stacker (it is the first child, or sits directly after a section header).
- `above`: how much space the stacker has already put above this child.

`auraSectionHeaderSlotOf(context)` returns the slot only when `context` is at the top of the nearest stacker child. Between the scope and the context only top-preserving widgets may sit: composed widgets, proxy boxes (for example semantics, gesture, decoration, constraints, opacity, clip), padding whose top is 0, and the first child (index 0) of a top-aligned vertical flex. Anything else (a card's padding, a column below other content, a stack) returns null, so a header nested inside other content keeps its own defaults (`first` false, `above` 0). A reader that gets null does not depend on the scope.

### 3. Stacking algorithm (`auraStackWithSectionHeaders`)
```
laid = []
for i, child in children:
    if i == 0:                         slot = opener            // AuraScreen: (first:true, above:0); AuraGroup: its own slot or (true, 0)
    elif isSectionHeader(children[i-1]): slot = (first: true, above: 0)   // a header owns its bottom gap: no gap after it
    else:
        gap = gapAfter(i-1);  laid.add(gap.widget)
        slot = (first: false, above: gap.height)
    scoped = SlotScope(slot.first, slot.above, child = contentInset(children, i))
    laid.add(wrap(scoped, children[i]))        // wrap adds the padScreen gutter unless full-bleed/bare header
```
`contentInset(children, i)`: when `children[i]` is a header and `children[i+1]` exists, wraps it in a content-inset scope with `inset = topInsetOf(children[i+1])` (omitted when 0).

`gapAfter` by stacker: `AuraScreen` = `gap` (default `gapList`) or, sectioned, `sectioned + 1` (the boundary rule); `AuraGroup` = `related` after its own `header`, `grouped` between other children.

### 4. Content-inset scope: `AuraSectionHeaderContentInsetScope(inset)`
`.of(context)` returns the inset (0 if none). Set by the stackers from `AuraTopInsetMarker` and by components that place a header over their own padded rows (`AuraTimeline` sets `inset = gapList` around each month heading).

### 5. Centred-actions scope: `AuraSectionHeaderCenteredActionsScope`
Presence-only scope. `AuraSectionHeader` wraps its `actions` in it; the actions (`AuraSectionHeaderActions`, and the `AuraActionMenu` trigger inside a header) read it and **centre on the label's row** instead of aligning to a text baseline. The related `AuraStandaloneActionsScope` (see [pinned-host.md](pinned-host.md)) gives the same result for actions standing on their own row.

## Resolved spacing (what AuraSectionHeader computes)
Comfortable density; `g = gapList` 12 (compact 8, spacious 16).

| Quantity | Formula | Comfortable | Compact | Spacious |
|---|---|---|---|---|
| Top, first header | 0 | 0 | 0 | 0 |
| Top, h3 (default) not first | `max(0, grouped - above)`, `grouped = g + s1` | 16 - above | 12 - above | 20 - above |
| Top, h2 not first | `max(0, sectioned - above)`, `sectioned = 2g + s2` | 32 - above | 24 - above | 40 - above |
| Bottom | `max(0, related - contentInset)`, `related = g` | 12 - inset | 8 - inset | 16 - inset |
| Start / end | `padScreen` | 20 | 16 | 24 |
| Min height | `touchTarget` | 44 | 44 | 44 |
| Gap before actions | `s3` | 12 | 12 | 12 |
| Actions max width | half of the screen width | | | |

`first` can be passed explicitly (`first: true/false`); null asks the slot and means false without one.

Worked examples (comfortable):
- h3 after a plain gap of 12 in an `AuraScreen`: top = 16 - 12 = 4 (so total air above heading = grouped 16).
- h2 after the sectioned boundary: `above = sectioned + 1 = 33`, top = max(0, 32 - 33) = 0 (the boundary already provides the air).
- h3 followed by an `AuraListRow` (inset 12): bottom = 12 - 12 = 0; the row's own top padding supplies the gap.
- h3 followed by a card (inset 0): bottom = 12.
- h3 as the first child of an `AuraGroup` that is itself placed after content with `above = 12`: the group's opener is that slot, so top = 16 - 12 = 4.

## Used by
`AuraScreen` ([screen.md](screen.md)) and `AuraGroup` ([../07-layout-and-containers/group.md](../07-layout-and-containers/group.md)) are the stackers; `AuraSectionHeader` ([../07-layout-and-containers/section-header.md](../07-layout-and-containers/section-header.md)) is the consumer; `AuraListRow`, `AuraDefinitionRow`, `AuraList`, `AuraTimeline` implement/feed the top-inset; `AuraSectionHeaderActions` and `AuraActionMenu` read the centred-actions scope.

## Related
- [screen.md](screen.md), [pinned-host.md](pinned-host.md)
- [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md)
