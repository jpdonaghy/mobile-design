---
id: group
kind: component
family: layout-and-containers
name: "AuraGroup"
summary: "Keeps a heading close to its content and spaces blocks apart."
status: built
size: M
logic: true
deps: [section-header-scope, screen]
---
# AuraGroup

> Keeps a heading close to its content and spaces blocks apart.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Full-bleed |

## Purpose
Keeps a heading close to the content it introduces and sets looser gaps between sibling blocks, so the heading reads as part of what is below it.

**Use when**
- You wrap each section of a screen, the heading with its rows, table or chart.
- A related subgroup keeps its own heading-to-content spacing inside the same section.
- A screen would otherwise use one even gap for headings and for sections.

**Don't use when**
- A single element has no heading. Add it to the screen directly.
- You want to box a region. Use [Section container](section-container.md).

Only **direct screen children** are distinct sections: related subgroups stay inside one outer group.

## Anatomy
1. **Header** (optional, `header` param): normally an `AuraSectionHeader`.
2. **Body blocks** (`children`): stacked vertically.
3. **Gaps** between them (spacer boxes, no rules).

Part ids, back to front: `header`, `gap`, `body-block`.

## Variants
None (one form).

## Sizes / Dimensions
Vertical rhythm (comfortable shown; `gapList` 8/12/16 by density). The gaps come from the theme by name: `aura.spacing.related` and `aura.spacing.grouped`.

| Between | Relationship | compact | comfortable | spacious |
|---|---|---|---|---|
| Header and first body block | `related` | 8 | 12 | 16 |
| Sibling body blocks | `grouped` | 12 | 16 | 20 |
| After an `AuraSectionHeader` header | none added by the group (the header owns its `related` bottom gap, minus the content's top inset) | | | |

- Horizontal: a **naked** child gets `padScreen` on both sides (comfortable 20; compact 16; spacious 24). A child marked full-bleed (`AuraFullBleed` / `.fullBleed()`) or a bare `AuraSectionHeader` gets none (it manages its own gutter, so list rows' hairlines reach the screen edges). A `header` wrapped as full-bleed gets no gutter, by the same rule.
- Layout is a column with children stretched to full width; the group shrink-wraps height.
- The group itself should be marked full-bleed when it is a screen child (its children already carry the gutter) so the screen does not pad it a second time.

## States
None; purely compositional.

## Layout & behaviour
- It paints nothing: no fill, border or padding of its own beyond gutters for children that have none.
- **Header collapse rules.** The group passes each child a "slot": whether it is first (the group's first child, or directly after a header) and how much space has been placed above it. A section header at the top of a child tops its top gap up to its level gap (h2 `sectioned`, h3 `grouped`) minus that space, and drops it when first. The group's own first child takes the group's slot in its parent: a header opening a group that follows content is topped up to the right gap, and a group alone opens its surface with no gap.
- A non-header `header` widget is followed by a `related` gap; a section-header `header` is not (it supplies it).
- A header followed by content that declares a top inset (rows: 12) has its bottom gap reduced by that inset so the content sits as close as a card would.
- A group is not a top-inset marker: a heading placed directly above a group is told the inset is 0.
- Children are not scrolled or clipped; scrolling belongs to the screen.
- RTL: gutters are symmetric.

## Motion
None.

## Accessibility
No semantics of its own; headings and children are read in order. Preserve source order = visual order.

## API

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `header` | Widget? | null | Section opener bound tightly to `children` |
| `children` | List&lt;Widget&gt; | required | The related content |

## Content guidelines
- One topic per group; related subgroups with their own heading stay in the same outer group.
- Never hand-roll spacers or dividers between groups: the screen owns the boundary.

## Example
```dart
AuraScreen(
  sectioned: true,
  children: [
    AuraGroup(
      header: const AuraSectionHeader(label: 'Timecard'),
      children: [
        AuraTable(columns: [...], rows: [...]).fullBleed(),
        AuraListRow(...).fullBleed(),
      ],
    ).fullBleed(),
    AuraGroup(
      header: const AuraSectionHeader(label: 'Schedule'),
      children: [AuraListRow(...).fullBleed()],
    ).fullBleed(),
  ],
)
```

## Related
[AuraSectionHeader](section-header.md) · [AuraSectionContainer](section-container.md) · [Composition & containment](../../foundations/composition-and-containment.md)
