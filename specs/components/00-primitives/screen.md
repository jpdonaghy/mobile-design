---
id: screen
galleryScreen: [360, 600]
kind: primitive
family: primitives
name: "AuraScreen"
summary: "The frame of every page. It sets margins and spacing, and holds the floating button."
status: built
size: L
logic: true
deps: [section-header-scope, pinned-host, glass]
---
# AuraScreen

> The frame of every page. It sets margins and spacing, and holds the floating button.

| | |
|---|---|
| Category | Primitives (layout) |
| Tier | Composition root |

## Purpose
Every page is built on a Screen. It pads the content at the sides, spaces it by how the items relate and can draw lines between sections. It scrolls, can pin a bar that shrinks under the top navigation, and holds the one floating button.

**Use when**
- You are building a page of content.

**Don't use when**
- You need a header or footer. Use [Top nav](../10-navigation/top-nav.md) or [Page footer](../07-layout-and-containers/page-footer.md).

## Anatomy
1. **Column** of the children, stretched to full width, with top and bottom padding. Keep the available width even when there are no children so a pinned bar remains visible.
2. **Per-child gutter**: each inset child is wrapped in start/end padding of `padScreen`; a child that is `AuraFullBleed` or a bare `AuraSectionHeader` is not (they reach the edge or pad themselves). Each child sits in its own box, inside its gutter.
3. **Gap or boundary** between consecutive children.
4. **Scroll container** (vertical) around the column, unless `scrollable: false`.
5. **Pinned slot** (optional): a widget laid over the top of the scroll area, children start below its open height.
6. **FAB slot** (optional): a floating widget at the bottom end corner.

Part ids, back to front: `scroll-container`, `column`, `per-child-gutter`, `child`, `gap-or-boundary`, `pinned-slot`, `fab-slot`.

There is no header slot and no footer slot on `AuraScreen`: the top nav, bottom nav and footers are separate components the shell places. `AuraScreen` also applies no safe-area padding of its own (the host/shell provides it); the only inset it reads is the horizontal safe padding used to size the page-swipe back-gesture edge.

## Dimensions (density-driven; default comfortable)

| Item | Value |
|---|---|
| Gutter `padScreen` | comfortable 20; compact 16; spacious 24 (start and end, per inset child) |
| Top padding (`padTop`) | default `s4` 16 |
| Bottom padding (`padBottom`) | default `s7` 32 (room above a fixed bottom nav) |
| Gap between children (`gap`, not sectioned) | default `gapList`: comfortable 12; compact 8; spacious 16 |
| Section boundary rule | 1 px, `hairlines.lineStrong` (full-bleed), see below |

Composition gaps come from the theme by name (`aura.spacing.related`, `aura.spacing.sectioned` and the rest; see [composition-and-containment.md](../../foundations/composition-and-containment.md)) (`gapList` = g): `clustered` 0, `bonded` `s1` 4, `related` g (12), `grouped` g + `s1` (16), `sectioned` 2g + `s2` (32; compact 24; spacious 40).

## Behaviour

### Children and gutters
- Inset children get `EdgeInsetsDirectional.symmetric(horizontal: padScreen)`. `AuraFullBleed` (or the `.fullBleed()` extension) opts out; use it for edge-to-edge components (`AuraTable`, `AuraTabs`, `AuraNavPill`, ...) and for components that pad themselves (`AuraSectionHeader`, `AuraListRow`, `AuraChipRail`, ...) to avoid doubled padding. `AuraFullBleed` forwards the section-header marker and top-inset of its child.
- A bare section header is never padded by the screen (it pads itself `padScreen`); a header the caller wrapped in other widgets takes the screen gutter.

### Vertical spacing
Not sectioned: `SizedBox(height: gap)` between children, except **no gap after a section header** (the header owns its bottom gap, see [section-header-scope.md](section-header-scope.md)). The first child opens with slot `(first: true, above: 0)`; later children are told `above = gap`.

Sectioned (`sectioned: true`): between consecutive direct children, instead of the gap, a boundary column:
```
space  = sectioned - related      (comfortable 32 - 12 = 20)   // trails the previous section
rule   = 1 px full-bleed, hairlines.lineStrong (light/dark per theme)
space  = related                   (12)                        // opens the next section
total air around the rule = sectioned (+1 for the rule); children are told above = sectioned + 1
```
Model rule: each direct child is one unrelated `AuraGroup` section; never flatten related blocks into siblings or hand-roll dividers.

### Scrolling
`scrollable` (default true) wraps the column in a vertical scroll view with the optional `controller`. With no `pinned` and no `controller`, the scroll view keeps the primary controller; the screen makes its own only to host a pinned bar. A pinned screen given a loose height shrinks to its content; a screen with a floating button fills. `scrollable: false` returns the bare padded column (caller owns scrolling and a bounded height).

### Pinned rail
`pinned` takes a pinned `AuraSequenceRail`. Requires `scrollable`.
- The pinned widget is overlaid at the top (start 0, end 0, top 0, full width) and measured (`AuraMeasureSize`); the children get extra top padding equal to the rail's **open** height (reported by the rail, else the measured height). Until measured, the scroll area is fully transparent (opacity 0) but stays in the semantics tree.
- The rail collapses with the page offset: progress `p = clamp(offset / (open - compact), 0, 1)`.
- **Under the rail's top edge**: the scroll area is cut `s1` 4 below the top of the screen, behind the rail. Where the rail's top edge falls between two device pixels the rail covers only part of the row they share, and without the cut a line of the page shows there as it scrolls by. The cut does not move with a page swipe.
- **Settle**: after scrolling ends (or the last pointer lifts) with offset strictly between 0 and `open - compact`, the page glides to the end in the direction of the last scroll delta (down: to `min(open - compact, maxScrollExtent)`; up: 0) over `motion.durBase` 180 ms with `motion.decelerate` `cubic-bezier(0, 0, 0.2, 1)`; jumps instantly when reduced motion is on. Not while a pointer is down.
- **Selection change**: a compact rail stays compact: if the offset is past the collapse range it jumps to the range (clamped to max extent) after the frame.
- **Page swipe** (`pageSwipe: true`, needs `pinned`): a horizontal drag on the children steps the rail by one item (see [pinned-host.md](pinned-host.md) for thresholds). Ignored from the back-gesture edge: starts with `x <= max(s5 20, safe-area start inset)` (mirrored in RTL) are not claimed. While dragging the content translates by the drag distance; if the neighbour exists it follows 1:1, at an end it rubber-bands (`limit * excess / (excess + limit)`, `limit = touchTarget` 44). On commit the new content slides in from the side the swipe came from: starts at offset `-sign(travel) * max(0, width - |dx|)` and eases to 0 over 180 ms `decelerate` (`shift = from * (1 - curve(t))`); on reject it eases back from the current shift. Reduced motion: instant.
  - Travel is counted from where the finger landed, so the touch slop is part of it.
  - Commit rule: flick velocity > 400 px/s going the way of the travel, or travel > 30 px, and a neighbour must exist in that direction.
- The tree shape is the same whether `pageSwipe` is on or off (no remount).

### FAB slot (`fab`)
The only place an `AuraFab` may live; at most one per screen ([fab.md](../01-buttons/fab.md)).
- Screen becomes a stack (fill): body + FAB. **Needs a bounded height.**
- Position: logical end / bottom, `end = (anchor.end ?? padScreen) - hitInset`, `bottom = (anchor.bottom ?? padScreen) - hitInset`, where `hitInset = s1 / 2` = 2 (the FAB's transparent tap padding, so the 56 visual sits exactly on the anchor; its touch target is 60). Comfortable: 20 - 2 = 18 from each edge.
- The last child scrolls clear: `bottom padding = max(padBottom, (anchor.bottom ?? padScreen) + 56 + s4 16)` where 56 = `AuraFab.extentOf` = `s9`. Comfortable no anchor: max(32, 20 + 56 + 16 = 92) = 92.
- The slot widget may build an `AuraFab` or nothing from feature state; keep the slot itself (null vs non-null) fixed for the screen's life because adding/removing it re-parents the children.
- Debug builds throw when an `AuraFab` is mounted outside a floating-button slot, when a second one is mounted under one screen (counted by a registry scope, limit 1), and when screens with a floating button nest. Other builds check nothing.
- `AuraFabRegistry.specimen({child})` is a registry without limits, for previews. `AuraFabRegistry.debugCheckIn(context)` returns the check-out call: a floating button calls it once on mount and calls the result on dispose.

### AuraFabAnchor
An inherited value supplied by a **shell** whose navigation floats over the page bottom: `bottom` (required, distance from the screen's bottom edge to the FAB's bottom edge) and `end` (optional, distance from the end edge, default `padScreen`). Both measured from the `AuraScreen`'s own edges. Changes notify dependants when either differs.

### RTL
Gutters, FAB (`end`) and swipe direction use logical start/end; swipe toward the start edge steps to the next item in both directions.

## Motion
Only the pinned settle (180 ms `decelerate`), swipe slide-in (180 ms `decelerate`) and nothing else. Reduced motion: both are instant.

## Accessibility
Pure layout; the section boundary rule is decorative. Pinned content stays in the semantics tree even while the first frame is hidden.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)) a screen declares its scroll area as what is behind its `fab-slot`, so a glass button there bends the page beneath it. The screen takes that picture only while glass in the slot is drawn; in `flat` it takes none. The scroll area itself sees nothing declared behind it. Layout does not change.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `children` | List of widgets | required | One per section/block |
| `gap` | double? | `gapList` | Spacing between children (ignored when sectioned) |
| `padTop` | double? | `s4` 16 | Space above first child |
| `padBottom` | double? | `s7` 32 | Space below last child |
| `scrollable` | bool | true | Wrap in vertical scroll |
| `sectioned` | bool | false | Rule between children |
| `controller` | ScrollController? | null | Scroll controller (also drives the pinned collapse) |
| `pinned` | Widget? | null | Pinned sequence rail; requires `scrollable` |
| `pageSwipe` | bool | false | Swipe steps the rail; requires `pinned` |
| `fab` | Widget? | null | The screen's one FAB |

`AuraFullBleed({child})`; `Widget.fullBleed()` shorthand.

## Used by
Every page. `AuraAppPreferencesPage` and `AuraFullScreenModal` instantiate it; `AuraFab` ([fab.md](../01-buttons/fab.md)) must be mounted through its `fab` slot; `AuraSequenceRail` (pinned variant) binds to its pinned host ([pinned-host.md](pinned-host.md)); `AuraGroup` ([../07-layout-and-containers/group.md](../07-layout-and-containers/group.md)), `AuraSectionHeader` ([../07-layout-and-containers/section-header.md](../07-layout-and-containers/section-header.md)) and `AuraTimeline` read its slot scopes ([section-header-scope.md](section-header-scope.md)).

## Example
```dart
AuraScreen(
  sectioned: true,
  fab: AuraFab.circle(icon: 'add', onPressed: add),
  children: [
    AuraGroup(header: AuraSectionHeader(label: 'Today'), children: [...]),
    AuraGroup(header: AuraSectionHeader(label: 'Upcoming'), children: [...]),
  ],
)
```

## Related
- [section-header-scope.md](section-header-scope.md), [pinned-host.md](pinned-host.md)
- [../../foundations/spacing-and-layout.md](../../foundations/spacing-and-layout.md)
