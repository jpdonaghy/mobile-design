---
id: list
kind: component
family: lists-and-data
name: "AuraList"
summary: "Groups of entries, each with an icon or date beside it and thin lines between."
status: built
size: M
logic: false
deps: [pressable, section-header-scope]
---
# AuraList

> Groups of entries, each with an icon or date beside it and thin lines between.

| | |
|---|---|
| Category | Lists and data |
| Tier | Composite · Full-bleed |

## Purpose
A vertical stack of groups. Each group has something on the left, such as a date, icon or picture, beside a column of entries you supply. It draws the thin lines and formats nothing. [Timeline](timeline.md) follows the same pattern, a date block beside a column of entries, with its own spacing, lines, month headings and bands.

**Use when**
- Entries group by day or section and the left side is not a date.
- You are building a new agenda-style component.

**Don't use when**
- You show one flat list of tappable rows. Use [List row](list-row.md).
- You show a day-by-day agenda with a date on the left. Use [Timeline](timeline.md).

## Anatomy
1. Group: optional leading well + entry column.
2. Entries: any widgets, stacked.
3. Inset hairline between entries in a group.
4. Full-bleed hairline between groups.
5. Empty label (when no groups).

Part ids, back to front: `group`, `leading`, `entries`, `entry-line`, `group-line`, `focus-ring`, `empty-label`.

## Dimensions
| Item | Value |
|---|---|
| Group start padding | `padScreen` (comfortable 20; compact 16; spacious 24) on the logical start only; trailing edge open so entries pad themselves |
| Leading well | top padding `s3` (12) so its top aligns with the first entry's top padding; gap to entries `s3` (12); leading is top-aligned, caller sets its size |
| Entry column | fills remaining width, entries stretched |
| Hairlines | 1 px, `hairlines.line` (light `#DCDFE9` / dark `#393D50`), zero vertical margin |
| Between groups | spans full width edge to edge |
| Within a group | starts at the entry column (after padding and leading well) and runs to the trailing edge |
| Top inset reported | `s3` (12) (0 when empty) |
| Empty state | vertical padding `s4` (16), centered; `bodySmall` 14/20 · 400 `ink.secondary` (light `#26293D` / dark `#DCDFE9`); default text "Nothing to show" |

## States
| State | Visual |
|---|---|
| Default | As above |
| Group with `onTap` | Whole group (leading well + entries, full width) is one hit target: full-bleed 6% `ink.primary` wash (120 ms `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1)), selection haptic; optional `beatBeforeTap` holds a 73 ms still beat before the callback (for taps that open a surface). Min tap target not enforced (row height provides it). |
| Group with `onTap`, focused (keyboard) | The ring round the row's box (see [Rows](../00-primitives/focus-and-keyboard.md#rows)), round the whole group; the group stands full width. Enter or Space activates it. |
| Empty | Centered `emptyLabel` |

## Layout & behaviour
- Entries inside a tappable group must leave their own taps null (no nested gestures); groups with several independently tappable entries leave `onTap` null.
- Self-bleeding like `AuraListRow`: place full-bleed; content insets to the gutter while dividers reach the edge.
- Logical start padding (RTL mirrors).

## Motion
Press wash only; instant with reduced motion.

## Accessibility
- Group with `onTap`: one button node, label `semanticLabel` (child semantics excluded, so include the leading well's meaning, e.g. the date).
- Otherwise entries keep their own semantics.

## API
`AuraList`

| Prop | Type | Default | Purpose |
|---|---|---|---|
| `groups` | List<AuraListGroup> | required | Groups in order |
| `emptyLabel` | String | `'Nothing to show'` | Shown when `groups` is empty |

`AuraListGroup`

| Field | Type | Default | Purpose |
|---|---|---|---|
| `entries` | List<Widget> | required | Stacked rows |
| `leading` | Widget? | null | Well shown once, top-aligned; null = entries flush to gutter |
| `onTap` | VoidCallback? | null | Whole group is one target |
| `semanticLabel` | String? | null | Spoken label for the group target |
| `beatBeforeTap` | bool | false | Hold 73 ms before `onTap` |

## Content guidelines
Every string is the caller's. Keep entries as full-bleed-friendly rows that pad their own trailing gutter.

## Example
```dart
AuraList(
  groups: [
    AuraListGroup(
      leading: const AuraDateBlock(dow: 'Mon', date: 14),
      entries: const [Text('First entry'), Text('Second entry')],
    ),
  ],
).fullBleed()
```

## Related
[AuraTimeline](timeline.md) · [AuraListRow](list-row.md) · [Spacing](../../foundations/spacing-and-layout.md)
