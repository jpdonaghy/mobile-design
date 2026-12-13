---
id: composition-and-containment
kind: foundation
name: "Composition and containment"
summary: "How blocks are spaced, which page shapes exist, and what may sit inside what."
status: spec
---
# Composition and containment

> How blocks are spaced, which page shapes exist, and what may sit inside what.

Components: [AuraGroup](../components/07-layout-and-containers/group.md), [AuraSectionHeader](../components/07-layout-and-containers/section-header.md) and [AuraCard](../components/07-layout-and-containers/card.md). Spacing tokens: [spacing-and-layout](spacing-and-layout.md).

## 1. AuraCompositionContract

A composition never picks an arbitrary vertical number: it names the **relationship** between two vertically adjacent blocks, and the value is resolved from the density.

### Spacing relationships

`gapList` is the density token (compact 8 / comfortable 12 / spacious 16); `s1` = 4, `s2` = 8.

| Relationship | Meaning | Formula | compact | comfortable (default) | spacious |
|---|---|---|---|---|---|
| `clustered` | Peer rows in one collection; the row hairline provides the separation | 0 | 0 | 0 | 0 |
| `bonded` | Two parts of one thing (kicker to title, value to caption) | `s1` | 4 | 4 | 4 |
| `related` | A heading and the content it introduces | `gapList` | 8 | 12 | 16 |
| `grouped` | Sibling blocks within one section | `gapList + s1` | 12 | 16 | 20 |
| `sectioned` | Change of topic between sections | `gapList * 2 + s2` | 24 | 32 | 40 |

Strictly monotonic at every density: `clustered < bonded < related < grouped < sectioned`. Do not hand-tune spacing; pick the relationship. Related density tokens (comfortable / compact / spacious): `padScreen` 20 / 16 / 24, `padCard` 20 / 14 / 24, `rowH` 56 / 48 / 64, `controlH` 48 / 40 / 52.

The theme carries each relationship as a spacing value of the same name (`aura.spacing.related`, `grouped`, `sectioned`, `bonded`, `clustered`), worked out from the density; a component reads it and repeats no formula.

Implementations in the components: header to first body = `related`; body siblings in a group = `grouped`; groups in a screen = `sectioned` (with a rule, see section 3).

### Archetypes

Each archetype is a closed, ordered slot list. Do not mix slots from different archetypes on one surface. Cardinality: **1** exactly one, **0..1** optional, **1+** one or more. The `activity` filler list for Record is `AuraList`, `AuraCommentList`.

**Workspace** · container `screen-flat`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `greeting-head` | 1 | `AuraTopNav` |
| 2 | `hero` | 0..1 | `AuraBigNumber`, `AuraBigValue`, `AuraCard`, `AuraSlimMarquee` |
| 3 | `quick-links` | 0..1 | `AuraQuickLinks` |
| 4 | `section` | 1+ | `AuraGroup` |
| 5 | `insights` | 0..1 | `AuraCard` |
| 6 | `floating-action` | 0..1 | `AuraFab` |

**Section** · container `screen-flat`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `head` | 1 | `AuraSectionHeader` |
| 2 | `interval-navigation` | 0..1 | `AuraSequenceRail` |
| 3 | `hero` | 0..1 | `AuraBigNumber`, `AuraBigValue` |
| 4 | `content` | 1+ | `AuraGroup` |

**Collection** · container `screen-flat`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `head` | 1 | `AuraSectionHeader` |
| 2 | `filter-rail` | 0..1 | `AuraChipRail` |
| 3 | `list` | 1+ | `AuraList`, `AuraListRow` |

**Record** · container `AuraSheet-or-push-screen`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `head` | 1 | `AuraSheet.head` |
| 2 | `subject` | 0..1 | `AuraSheet.pinnedSubject` |
| 3 | `facts` | 1+ | `AuraDefinitionRow` |
| 4 | `activity` | 0..1 | `AuraList`, `AuraCommentList` |
| 5 | `capabilities` | 0..1 | `AuraSheet.footer`, `AuraButton` |

**Composer** · container `sheet-body`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `choices` | 1+ | `AuraDefinitionRow`, `AuraBinaryChoice`, `AuraCheckbox`, `AuraField`, `AuraSelectPanel`, `AuraDatePickerPanel` |
| 2 | `derived-facts` | 0..1 | `AuraDefinitionRow` |
| 3 | `commit` | 1 | `SheetFoot` |

**Triage** · container `sheet-body`

| # | Slot | Cardinality | Allowed fillers |
|---|---|---|---|
| 1 | `chip-rail` | 1 | `AuraChipRail` |
| 2 | `record-pages` | 1+ | `record` |
| 3 | `verdict` | 1 | `SheetFoot` |

Containers: `screen-flat` is a full-screen page (an `AuraScreen`); `AuraSheet-or-push-screen` a record opened in a sheet or pushed page; `sheet-body` the body of a sheet (Composer, Triage); Notes: Workspace sections are `AuraGroup`s; in Triage each `record-pages` entry is itself a Record body; `SheetFoot` is the sheet's pinned footer.

## 2. AuraContainmentMatrix

Closed matrix: a component/container pair that is absent, or a component not listed, is **forbidden**. Flat placement on the screen is the design default; boxing content in a container needs a reason. Legend: **A** allowed, **C** conditional (see notes below), **-** forbidden.

Containers: `screenFlat` flat screen subject flow; `sectionContainer` an `AuraSectionContainer`; `cardStatic` an `AuraCard` without tap; `cardTappable` an `AuraCard` with `onTap`/`onLongPress` (a leaf target: no nested targets); `sheetHead`, `sheetPinnedSubject`, `sheetBody`, `sheetFoot` the zones of `AuraSheet`.

Global rules: cards never nest (card in card and embedded record card in card are both forbidden); a section container never nests and sits beneath a section header, not around it; a tappable card contains no other targets.

| Component | Screen (flat) | Section container | Card (static) | Card (tappable) | Sheet head | Sheet pinned subject | Sheet body | Sheet foot |
|---|---|---|---|---|---|---|---|---|
| `AuraCommentList` | A | - | C | - | - | - | A | - |
| `AuraCommentRow` | C | - | C | - | - | - | C | - |
| `AuraActionRow` | C | - | - | - | - | - | - | - |
| `AuraDefinitionRow` | A | A | A | - | - | - | A | - |
| `AuraListRow` | A | A | C | - | - | - | A | - |
| `AuraTable` | A | C | - | - | - | - | C | - |
| `AuraBigNumber` | A | - | C | C | - | - | - | - |
| `AuraBigValue` | A | - | C | C | - | - | - | - |
| `AuraSectionHeader` | A | - | - | - | - | - | A | - |
| `AuraPercent` | A | A | A | A | - | - | A | - |
| `AuraCompositionBar` | A | A | A | A | - | - | A | - |
| `AuraSpanTrack` | A | A | A | - | - | - | A | - |
| `AuraChart` | A | A | A | A | - | - | C | - |
| `AuraButton` | A | C | - | - | - | - | - | A |
| `AuraChipRail` | A | - | - | - | - | - | C | - |
| `AuraQuickLinks` | A | - | - | - | - | - | C | - |
| `AuraFab` | C | - | - | - | - | - | - | - |
| `AuraInlineFab` | - | C | - | - | - | - | - | - |
| `AuraSlideConfirm` | - | - | - | - | - | - | C | - |
| `AuraChip` | A | - | - | - | - | - | A | - |
| `AuraBadge` | A | C | A | A | A | A | A | - |
| `AuraBinaryChoice` | C | - | - | - | - | - | A | - |
| `AuraCheckbox` | C | - | - | - | - | - | A | - |
| `AuraSwitch` | C | - | - | - | - | - | A | - |
| `AuraSelectField` | C | - | - | - | - | - | C | - |
| `AuraSelectPanel` | - | - | - | - | - | - | A | - |
| `AuraDatePicker` | C | - | - | - | - | - | C | - |
| `AuraDatePickerPanel` | - | - | - | - | - | - | A | - |
| `AuraRangePicker` | A | - | - | - | - | - | - | - |
| `AuraWeekPicker` | A | - | - | - | - | - | - | - |
| `AuraCheckboxGroup` | C | - | - | - | - | - | C | - |
| `AuraChoiceGroup` | C | - | - | - | - | - | C | - |
| `AuraField` | C | - | - | - | - | - | A | - |
| `AuraBanner` | A | - | - | - | - | - | C | - |
| `AuraToast` | C | - | - | - | - | - | - | - |
| `AuraAccordion` | A | - | - | - | - | - | C | - |
| `AuraSegmentedControl` | C | - | - | - | - | - | - | - |
| `AuraTabs` | C | - | - | - | - | - | - | - |
| `AuraSequenceRail` | C | C | - | - | - | - | - | - |
| `AuraIconOrAvatar` | C | C | C | C | - | - | C | - |
| `AuraSectionContainer` | C | - | - | - | - | - | - | - |
| `AuraSectionFooter` | - | C | - | - | - | - | - | - |
| `AuraEmbeddedRecordCard` | - | - | - | - | - | - | C | - |
| `AuraCard` | C | - | - | - | - | - | - | - |
| `AuraSlimMarquee` | C | - | - | - | - | - | - | - |

### Cell guidance (allowed and conditional cells)

Forbidden cells carry no guidance. The default for a cell not listed is forbidden.

**`AuraCommentList`**
- Screen (flat) (A): Full comments section with no body clamp.
- Card (static) (C): Preview only: max is at most three and one View all route owns clipping.
- Sheet body (A): Full comments section with no body clamp.

**`AuraCommentRow`**
- Screen (flat) (C): Compose rows through AuraCommentList so heading and source order stay owned.
- Card (static) (C): Only as a row inside an AuraCommentList preview.
- Sheet body (C): Compose rows through a full AuraCommentList.

**`AuraActionRow`**
- Screen (flat) (C): Band slot only; at most one lifecycle strip per screen subject.

**`AuraDefinitionRow`**
- Screen (flat) (A): Allowed in the screen subject flow.
- Section container (A): Facts inside one bounded current-subject module.
- Card (static) (A): Facts owned by the card object.
- Sheet body (A): Default record facts.

**`AuraListRow`**
- Screen (flat) (A): Allowed in the screen subject flow.
- Section container (A): Short current-subject row cluster; the container owns the gutter.
- Card (static) (C): Object preview only: at most three rows, with view-all last.
- Sheet body (A): Activity slot.

**`AuraTable`**
- Screen (flat) (A): Document sections.
- Section container (C): A compact local ledger only.
- Sheet body (C): Segments or ledger only.

**`AuraBigNumber`**
- Screen (flat) (A): One hero slot per screen.
- Card (static) (C): Hero card only.
- Card (tappable) (C): The card is the target; the number is not.

**`AuraBigValue`**
- Screen (flat) (A): One hero slot per screen.
- Card (static) (C): Hero card only.
- Card (tappable) (C): The card is the target; the value is not.

**`AuraSectionHeader`**
- Screen (flat) (A): Opens a section.
- Sheet body (A): Group labels only.

**`AuraPercent`**
- Screen (flat) (A): Beside heroes or rows.
- Section container (A): Inline chart or row annotation.
- Card (static) (A): KPI content.
- Card (tappable) (A): Read-only content, never a nested target.
- Sheet body (A): Fact rows.

**`AuraCompositionBar`**
- Screen (flat) (A): The track and built-in rows remain one object.
- Section container (A): Canonical bounded chart-and-ledger module.
- Card (static) (A): Read-only object content.
- Card (tappable) (A): Read-only content; the card remains the only target.
- Sheet body (A): Segments block.

**`AuraSpanTrack`**
- Screen (flat) (A): One authoritative span inside a section or hero instrument.
- Section container (A): Bounded current-subject chart module.
- Card (static) (A): Interactive interval detail inside a non-tappable object card.
- Sheet body (A): Span detail inside a record subject block.

**`AuraChart`**
- Screen (flat) (A): Inside a section.
- Section container (A): Bounded current-subject visualization.
- Card (static) (A): Hero or insight card.
- Card (tappable) (A): Read-only chart; the card remains the only target.
- Sheet body (C): Sparkline or segment scale only.

**`AuraButton`**
- Screen (flat) (A): Screen foot.
- Section container (C): At most one local module action; the container itself stays static.
- Sheet foot (A): Capability-earned sheet action.

**`AuraChipRail`**
- Screen (flat) (A): Filter rail.
- Sheet body (C): Triage rail slot only.

**`AuraQuickLinks`**
- Screen (flat) (A): Workspace quick links slot, under the hero; four to eight shortcuts to other places. One rail on a screen.
- Sheet body (C): Only when a sheet explicitly earns a rail of quick links.

**`AuraFab`**
- Screen (flat) (C): Only through AuraScreen.fab; at most one per screen.

**`AuraInlineFab`**
- Section container (C): Home Quick clock card only: the card's Clock button, wearing the Time Clock FAB's face.

**`AuraSlideConfirm`**
- Sheet body (C): Inside a contained destructive confirmation panel at the bottom of an editable record.

**`AuraChip`**
- Screen (flat) (A): Filter rails.
- Sheet body (A): Triage or filter rail.

**`AuraBadge`**
- Screen (flat) (A): Inside rows and heads.
- Card (static) (A): Inside the object facts.
- Card (tappable) (A): Read-only status, never a target.
- Sheet head (A): Worded record status beside the title or subtitle.
- Sheet pinned subject (A): Worded status owned by the pinned subject.
- Sheet body (A): Status field.

**`AuraBinaryChoice`**
- Screen (flat) (C): Settings questions that commit through a separate action.
- Sheet body (A): Composer body.

**`AuraCheckbox`**
- Screen (flat) (C): Authored form content; groups compose through AuraField.
- Sheet body (A): Composer body.

**`AuraSwitch`**
- Screen (flat) (C): Immediate-effect settings surfaces.
- Sheet body (A): Preferences and settings body.

**`AuraSelectField`**
- Screen (flat) (C): Only as an AuraField tenant.
- Sheet body (C): Only as an AuraField tenant in Composer content.

**`AuraSelectPanel`**
- Sheet body (A): Normal select sheet body or AuraSheetStack layer-two body.

**`AuraDatePicker`**
- Screen (flat) (C): Only as an AuraField tenant.
- Sheet body (C): Only as an AuraField tenant in Composer content.

**`AuraDatePickerPanel`**
- Sheet body (A): Inline calendar in a sheet or layer that owns the modal chrome; a Composer choice, committed from the sheet foot.

**`AuraRangePicker`**
- Screen (flat) (A): A range scrubbed on a page, with its own label and hint.

**`AuraWeekPicker`**
- Screen (flat) (A): Full width, its header inset with headerPadding, so seven day targets fit a phone.

**`AuraCheckboxGroup`**
- Screen (flat) (C): Authored form content; groups compose through AuraField.
- Sheet body (C): Only as an AuraField(containerless: true) tenant.

**`AuraChoiceGroup`**
- Screen (flat) (C): Authored form content; groups compose through AuraField.
- Sheet body (C): Only as an AuraField(containerless: true) tenant.

**`AuraField`**
- Screen (flat) (C): Settings screens, stacked full-width; ≤ 3 Fields visible per step.
- Sheet body (A): Composer body.

**`AuraBanner`**
- Screen (flat) (A): About the subject, at the top of a section.
- Sheet body (C): Use AuraBanner.sheetBody so the banner owns one gutter.

**`AuraToast`**
- Screen (flat) (C): Transient viewport tier; the toast belongs to no content container.

**`AuraAccordion`**
- Screen (flat) (A): Long reference content.
- Sheet body (C): Secondary-fact disclosure only.

**`AuraSegmentedControl`**
- Screen (flat) (C): At most once, under the hero and above the content it switches.

**`AuraTabs`**
- Screen (flat) (C): At most once, full-bleed under destination context and above peer content.

**`AuraSequenceRail`**
- Screen (flat) (C): At most once per caller-owned sequential navigation scope.
- Section container (C): Only when the section owns the complete sequence window.

**`AuraIconOrAvatar`**
- Screen (flat) (C): Allowed wherever the parent permits; never a freestanding target.
- Section container (C): Allowed wherever the contained chart or row contract permits.
- Card (static) (C): Allowed wherever the parent permits; never a freestanding target.
- Card (tappable) (C): Read-only decoration; the card remains the only target.
- Sheet body (C): Allowed wherever the parent permits; never a freestanding target.

**`AuraSectionContainer`**
- Screen (flat) (C): One bounded current-subject module beneath a section header.

**`AuraSectionFooter`**
- Section container (C): Only in the dedicated final footer slot.

**`AuraEmbeddedRecordCard`**
- Sheet body (C): One per record; owns that record's facts and never nests.

**`AuraCard`**
- Screen (flat) (C): A foreign object in a section slot.

**`AuraSlimMarquee`**
- Screen (flat) (C): The workspace hero: the one insight, before the quick links.

## 3. Screen scaffold (`AuraScreen`)

`AuraScreen` is the composition root for flat pages: a vertical column of children with gutters, gaps and optional section rules.

### Gutters

| Child kind | Horizontal treatment |
|---|---|
| Naked child (atoms, hero composites, charts, tables) | padded `padScreen` on both sides (comfortable 20; compact 16; spacious 24), directional |
| `AuraFullBleed` child (`child.fullBleed()`): `AuraListRow`, `AuraChipRail`, `AuraGroup` ... | no padding; paints edge to edge and manages its own gutter |
| Bare `AuraSectionHeader` | no padding; it pads itself with `padScreen` |
| `AuraSectionHeader` wrapped in other widgets | gets the screen gutter (in addition to its own) |

`AuraFullBleed` forwards "is a section header" and "top inset" information to its child so header spacing still works. An `AuraGroup` placed in a screen is marked full-bleed (its children carry the gutter).

### Vertical layout

| Property | Default | Notes |
|---|---|---|
| Top padding (`padTop`) | `s4` (16) | above the first child |
| Bottom padding (`padBottom`) | `s7` (32) | room above a fixed bottom nav; raised to clear a FAB |
| Child gap (`gap`, plain mode) | `gapList` (comfortable 12) | between every pair of children |
| Section-header-aware gaps | see below | no gap is added after a section header; the header owns its `related` gap |

Each child is told whether it is first (the first child, or directly after a header) and how much space sits above it, so a header at its top (direct child, or top of a group/feature widget) adds only the missing air to its level gap (h2 `sectioned`, h3 `grouped`; see [AuraSectionHeader](../components/07-layout-and-containers/section-header.md)).

### Sectioned mode (`sectioned: true`)

Each direct child is one unrelated `AuraGroup` section. Instead of a plain gap the screen draws a **boundary** between consecutive children:

| Part (top to bottom) | Height (comfortable) | Formula |
|---|---|---|
| Air before the rule | 20 | `sectioned - related` (compact 16, spacious 24) |
| Rule | 1, full-bleed, `hairlines.lineStrong` (light `#C1C5D0` / dark `#494F60`) | reaches both screen edges regardless of child bleed |
| Air after the rule | 12 | `related` (compact 8, spacious 16) |

Total air around the rule = `sectioned` (32) plus the 1 px rule. The asymmetry lets the next header open tight under the rule. Never hand-roll a divider between sections and never flatten related blocks into sibling screen children (content on one topic, including a subgroup with its own header, stays inside one `AuraGroup`).

### Scrolling and sizing
- `scrollable` (default true): the column is wrapped in a vertical scroll view; pass `false` to embed in an already-scrolling parent. An optional external scroll controller is accepted.
- Children stretch to the full width (cross axis stretch). **The scaffold defines no maximum content width**; width is whatever the host gives. Width caps (e.g. dialog 312, action menu 248) belong to those components.
- Vertical scroll behaviour is otherwise the caller's choice.

### `pinned` rail (optional)
`pinned` takes an `AuraSequenceRail(variant: pinned)` laid over the scrolling children (children start below its open height). Requires `scrollable`. The rail shrinks as the page scrolls; when scrolling stops part-way the page glides in the direction of travel until the rail is open or compact (animation 180 ms `durBase`, decelerate cubic-bezier(0, 0, 0.2, 1); jumps without animation when reduced motion is on). A new selection on a compact rail keeps it compact at the top of the new content.

`pageSwipe` (requires `pinned`): a horizontal swipe on the content steps the rail's selection by one: toward the start edge for next, toward the end for previous. Commit when travel exceeds 30 or velocity exceeds 400 px/s; at the ends the content rubber-bands (max travel 44, `touchTarget`, resisted as `limit * x / (x + limit)`); the new content slides in from the swipe side over 180 ms decelerate. Swipes starting within `max(s5 = 20, safe-area inset)` of the start edge are ignored (back gesture), as are swipes in the content's own horizontal scrollers.

### `fab` (optional)
`fab` is the **only** place an `AuraFab` may live; at most one per screen, and FAB screens do not nest. The screen floats it over the content at the bottom end corner: at the shell's FAB anchor (`bottom`, optional `end`) or `padScreen` from both edges when no anchor is provided; the FAB's tappable padding (`s1 / 2` = 2) sits outside its visual. The last child scrolls clear: bottom padding becomes `max(padBottom, anchorBottom(or padScreen) + 56 + s4(16))` (FAB extent = `s9` 56). Needs a bounded height. Keep the slot's presence fixed for the screen's life.

### Page-level pinned foot
A pinned foot below the scrolling body is [AuraPageFooter](../components/07-layout-and-containers/page-footer.md), outside the screen.

## Related
[Spacing and layout](spacing-and-layout.md) · [Radii, elevation, surfaces](radii-elevation-surfaces.md) · [AuraGroup](../components/07-layout-and-containers/group.md)
