---
id: section-header
kind: component
family: layout-and-containers
name: "AuraSectionHeader"
summary: "The heading that opens a section of a page, with one optional action beside it."
status: built
size: L
logic: true
deps: [section-header-scope, pinned-host, action-menu, action-sheet, icon, pressable, kicker]
---
# AuraSectionHeader

> The heading that opens a section of a page, with one optional action beside it.

| | |
|---|---|
| Category | Layout & containers |
| Tier | Composite · Full-bleed (pads itself to the screen gutter) |

## Purpose
The heading that opens a group of content on a page. It owns the space above and below it, and can carry actions that belong to the section.

**Use when**
- You open a page section with a heading, at either of the two levels.
- The section has actions that change with how many items it holds.

**Don't use when**
- It is the title bar of the page. Use [Top nav](../10-navigation/top-nav.md).
- It is a large display title or subtitle. Use the main area of the page.
- It is one small label with no section beneath. Use [Kicker](../06-core/kicker.md).
- It labels a group inside a card or section container. Use the sub-heading below.
- It would sit inside a card or section container.

## Anatomy
1. **Row**: full width, padded by the screen gutter, at least 44 tall, children vertically centred. It hugs its content: only as tall as the label or the action, never under 44. A small label that wraps is measured to its longest line, so its value stays `s2` (8) from the text.
2. **Label**: heading text, flexible, wraps.
3. **Gap** `s3` (12) between label and action (only when an action exists).
4. **Action slot** (optional): `AuraSectionHeaderActions`, at most half the screen width.
5. **Outer spacing**: computed top and bottom padding (see Layout).

Part ids, back to front: `outer-spacing`, `row`, `label`, `action-slot`, `press-layer`, `focus-ring`, `action-label`, `trailing-icon`, `action-icon`, `trailing`.

## Variants

| `level` | Role | Size / line / weight | Face | Color | Opens a gap of | Semantics |
|---|---|---|---|---|---|---|
| `h2` | `heading2` | 20 / 24 · 500 | display | `ink.primary` (light `#121524` / dark `#F0F2F6`) | `sectioned` | heading level 2 |
| `h3` (default) | `heading3` | 16 / 24 · 500 | ui | `ink.secondary` (`#26293D` / `#DCDFE9`) | `grouped` | heading level 3 |

No kicker, no uppercasing, no trailing counts: just the label. A header "directly after" another header or opening its container is `first` (no top gap).

## Sizes / Dimensions

| Property | Value |
|---|---|
| Horizontal padding | `padScreen` both sides: comfortable 20; compact 16; spacious 24 (applied even in a full-bleed container) |
| Minimum row height | `touchTarget` 44, with or without an action; the action never changes row height or padding |
| Label to action gap | `s3` (12) |
| Action max width | half the screen width (`screenWidth / 2`), and never more than the row leaves after the gap; a wider text action ellipsizes on one line |
| Top padding | 0 if `first`, else `max(0, gap(level) - spaceAbove)` |
| Bottom padding | `max(0, related - contentInset)` |

Gaps per density (`gapList` 8/12/16):

| Relationship | compact | comfortable | spacious |
|---|---|---|---|
| `related` (bottom) | 8 | 12 | 16 |
| `grouped` (h3 top) | 12 | 16 | 20 |
| `sectioned` (h2 top) | 24 | 32 | 40 |

`spaceAbove` is what the container already placed above the header (e.g. the screen's child gap); `contentInset` is the top inset of the content directly below the header (list rows, definition rows and lists declare `s3` = 12; an `AuraTimeline` opening on a day declares `gapList`; anything else 0). So a header over rows has bottom padding `max(0, 12 - 12) = 0` at comfortable density and reads as close to them as to a card.

Worked (comfortable, plain `AuraScreen`, child gap 12): h2 top = 32 - 12 = 20; h3 top = 16 - 12 = 4. In a `sectioned` screen the air above is 33 (32 + the 1 px rule) so an h2 adds 0.

## Actions (`AuraSectionHeaderActions`)
Selected from the action data, not from rendered controls:

| Items | Presentation |
|---|---|
| 1, not destructive, `singleStyle: text` | inline text action |
| 1, not destructive, `singleStyle: iconOnly` | icon-only action (default icon `chevron`) |
| 2 to 4, none destructive | anchored overflow menu (`AuraActionMenu.overflow`, ⋮ glyph) |
| 5 or more, **or any destructive item** | ⋮ trigger opening an `AuraActionSheet` |

Visuals (trigger is vertically centred on the label inside a header):

| Trigger | Visual | Hit area |
|---|---|---|
| Text action | label `label` 16/24 · 500 in `wayfinding.link` (`cool` light `#334DC7`, dark `#A8BFFF`; `black` light `#000000`, dark `#FFFFFF`), optional trailing icon 18 px with `s1` (4) gap; padding start/end `s2` (8), top/bottom `s1` (4); one line, ellipsis | min 44 x 44, tint wash radius `radius.sm` (10) |
| Icon-only action | icon 20 px (`s5`) in `ink.primary`, glyph box 28 x 28 (20 + `s2`) | 44 x 44, pressed wash pill radius |
| Overflow ⋮ | `more` icon 20 px `ink.primary`, padding 4; the action menu's compact 44 trigger, which centres its dots among centred actions | 44 x 44, wash radius `radius.sm` |
| Sheet ⋮ | icon-only `more`, 20 px | 44 x 44 |

Disabled (null `onPressed`): fill `surfaces.surface2`, 1 px `hairlines.line` border, icon/label `ink.quaternary`, still announced as a disabled button. Menu and sheet rows themselves are standard 48 dp controls (see `AuraActionMenu` / `AuraActionSheet`). The sheet closes then returns screen-reader focus to its trigger. Outside a header the action sits on the bottom of its 44 box with no bottom padding, so its text shares a baseline with the text beside it. Inside a header, or among actions standing alone on a pinned row, it centres.

`AuraSectionHeaderAction`:

| Field | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required, non-empty | Visible copy / menu row title |
| `onPressed` | VoidCallback? | required | Null disables the item |
| `semanticLabel` | String? | null | Spoken name (replaces label for text; used as the icon-only name) |
| `icon` | AuraIconName? | null | Leading icon in menu rows / sheet rows; glyph for icon-only |
| `trailingIcon` | AuraIconName? | null | Trailing icon on an inline text action |
| `subtitle` | String? | null | Sheet row second line |
| `meta` | String? | null | Menu/sheet row trailing meta (sheet uses it as subtitle if `subtitle` is null) |
| `external` | bool | false | Marks an external destination (external-link glyph in a sheet row) |
| `destructive` | bool | false | Forces the sheet presentation; passed to the sheet row as `destructive` (styling owned by `AuraActionSheet`) |
| `singleStyle` | AuraSectionHeaderSingleActionStyle | `text` | `text` or `iconOnly` when it is the only action |

`AuraSectionHeaderActions` props: `items` (non-empty), `menuSemanticLabel` (default "More actions"), `sheetTitle` (the action sheet's title; null uses `menuSemanticLabel`), `sheetCloseLabel` ("Close", what the sheet's Close is called aloud), `sheetBarrierLabel` ("Close actions", what its barrier is called aloud), `useRootNavigator` (`bool?`: null takes the overlay scope's choice, else true).

## States

| State | Appearance |
|---|---|
| Default | as above |
| Action pressed | `ink.primary` @ 6% wash on the trigger; 0 ms in / 120 ms out |
| Action disabled | fill `surfaces.surface2`, 1 px `hairlines.line` border, content `ink.quaternary` |
| Large text | label wraps; row height grows; action keeps its half-width cap |

## Layout & behaviour
- Level 1 is always the app bar or page header, so sections start at h2.
- The header owns its vertical space, so callers never add spacers around headers.
- In a sheet body a header is allowed for group labels only.
- **Spacing contract.** Header top = `max(0, gap(level) − spaceAbove)` unless `first`. `AuraScreen` and `AuraGroup` tell each child how much space they put above it and add **no gap after a header**; the header supplies the `related` gap itself. A header that opens a container or directly follows another header is `first`. This also works when the header sits at the **top** of a child (an `AuraGroup`, or a feature widget that builds one): "at the top" means nothing between the child and the header moves its top edge (composing widgets, proxies, padding with no top inset, the first child of a top-aligned column). A header inside a card's padding or below other content keeps its own defaults.
- **`first`** (`bool?`): `true` drops the top gap; null asks the enclosing group/screen (false when there is none). Outside a screen/group (plain column, sheet, scrolling list) pass `first: true` at the top of the container.
- **Gutter.** The header pads itself with `padScreen`; `AuraScreen`/`AuraGroup` leave a bare header (or a `.fullBleed()` one) unpadded so the gutter is not doubled. A header wrapped in other widgets takes the container's gutter in addition.
- Label wraps; action ellipsizes at half the screen width; both centred on the same axis.
- RTL: label at logical start, action at logical end.

## Motion
None on the header. Action wash and menu/sheet transitions are owned by those components.

## Accessibility
- Label is a **heading** (level 2 or 3) with the label as its name; its inner text is excluded to avoid double reading.
- Action targets are 44 dp minimum; `semanticLabel` can replace the spoken name of a text action and must contain the visible label.
- The overflow trigger is named by `menuSemanticLabel` ("More actions" by default); localise it.

## API (`AuraSectionHeader`)

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Heading text |
| `actions` | AuraSectionHeaderActions? | null | Count-aware action slot |
| `level` | AuraSectionHeaderLevel | `h3` | `h2` or `h3` |
| `first` | bool? | null | Drop the top gap; null defers to the container |

## `AuraSubsectionHeader` (in-card group label)

> A kicker with an optional trailing value or widget, introducing a group **inside** a card or section. Unpadded.

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `label` | String | required | Group label |
| `trailing` | Widget? | null | Companion widget (badge, colored delta); wins over `trailingText` |
| `trailingText` | String? | null | Plain muted value |
| `tracking` | AuraKickerTracking (`inline`, `normal`, `display`) | `inline` | Accepted but has no visual effect yet |
| `color` | AuraKickerColor (`muted`, `primary`, `brand`) | `muted` | Label color |
| `leadingGap` | double? | null → `s4` (16) | Space above the label; `0` removes it |

Accessibility: plain text, not a heading.

Visuals: label is `kicker` 14/20 · 500; `muted` and `primary` both resolve to `ink.secondary` (`#26293D` / `#DCDFE9`), `brand` to `brand.primary` (`#121524` / `#F0F2F6`); not uppercased. `trailingText` is `bodySmall` 14/20 · 400 in `ink.secondary` (`#26293D` / `#DCDFE9`). With a trailing part the two sit in one baseline-aligned row: the label is flexible and shrinks first, then `s2` (8) gap, then the trailing part immediately after the label (it is **not** pushed to the far edge). Adds no horizontal padding (the host owns the gutter) and no space below. Use it in cards/bands where `AuraSectionHeader` is not allowed.

## Content guidelines
- Sentence-case section names, short ("Breakdown · Aug 14"); use H2 for page sections, H3 beneath.
- One action per header; if two to four actions are needed they live in the menu.
- Count and other metadata belong in the label text or the section body, not a trailing slot.

## Example
```dart
AuraSectionHeader(
  label: 'Breakdown · Aug 14',
  level: AuraSectionHeaderLevel.h2,
  actions: AuraSectionHeaderActions(items: [
    AuraSectionHeaderAction(label: 'See all', onPressed: seeAll),
  ]),
)
```
```
header(padding-x=padScreen, min-height=44, align=center)
  label(h2: 20/24 500 ink.primary | h3: 16/24 500 ink.secondary)  [flex, wraps]
  [gap 12] actions(max-width=screen/2)
margin-top = first ? 0 : max(0, gap(level) - spaceAbove); padding-bottom = max(0, related - contentInset)
```

## Related
[AuraGroup](group.md) · [AuraSectionContainer](section-container.md) · [Composition & containment](../../foundations/composition-and-containment.md) (screen scaffold) · [Typography](../../foundations/typography.md)
