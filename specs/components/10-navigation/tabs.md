---
id: tabs
kind: component
family: navigation
name: "AuraTabs"
summary: "A row of section names over the content they switch, with a line under the chosen one."
status: review
size: L
logic: true
deps: [pressable, focus-and-keyboard, badge]
---
# AuraTabs

> A row of section names over the content they switch, with a line under the chosen one.

| | |
|---|---|
| Category | Navigation |
| Tier | Full-bleed (owns its own screen gutters) |

## Purpose
A row of tabs inside one destination, one for each section, where each section's content is different. The tabs sit from the start edge and each takes its own width; when they do not fit, the row scrolls. Labels can wrap but never form a second row. Choosing a tab makes its label bold and dark and moves the line under it. Scrolling or keyboard focus shows more tabs without choosing one. You hold the chosen section and the content below.

**Use when**
- Two to six sections of one page each hold different content.
- You use it once, under the page title and above the content it switches.

**Don't use when**
- The content stays the same and only its view changes, like a list or a grid. Use [Segmented control](../02-inputs-and-forms/segmented-control.md).
- People move between app-level destinations. Use [Nav pill](nav-pill.md).
- The choices filter content. Use [Chip rail](../04-chips-badges-avatars/chip-rail.md).
- The choices are form answers. Use the form controls.
- The content is a carousel, ordered periods or records, or scrolls sideways.

## Anatomy
1. **Rail surface**: full width, `surfaces.paper`, a 1 px hairline along its bottom.
2. **Scroll viewport**: horizontal, no scrollbar; drag works with touch and mouse; its start and end padding is the screen gutter.
3. **Tab** (`item`): one per section, the rail's full height; the tap target, with tab semantics and centred content. Its press wash and focus ring (keyboard only) stop at the bar's top.
4. **Label**: wraps, centred; `tab` type at rest, `tabSelected` when chosen.
5. **Count** (optional): a small neutral [Badge](../04-chips-badges-avatars/badge.md) after the label.
6. **Bar**: one line as wide as the chosen tab, on the rail's bottom edge over the hairline; it slides and resizes between tabs.
7. **Edge fades**: a paint-only alpha mask across each outer gutter.

Part ids, back to front: `rail-surface`, `edge-fades`, `scroll-viewport`, `item`, `press-layer`, `focus-ring`, `label`, `count`, `bar`.

## Variants
One look. Tabs differ only by chosen or resting, and by an optional count.

| Part | Token | Light | Dark |
|---|---|---|---|
| Rail fill | `surfaces.paper` | `#F8F9FB` | `#13151D` |
| Rail bottom hairline (1 px) | `hairlines.line` | `#DCDFE9` | `#393D50` |
| Resting label | `ink.secondary` | `#26293D` | `#DCDFE9` |
| Chosen label | `ink.primary` | `#121524` | `#F0F2F6` |
| Bar | `selection.indicator` | `#121524` | `#F0F2F6` |
| Count | Badge `sm`, `neutral`, `soft`: fill `neutral.soft`, number `ink.secondary` | `#DCDFE9`, `#26293D` | `#393D50`, `#DCDFE9` |
| Keyboard focus ring (2 px) | `selection.outline` | `#121524` | `#F0F2F6` |
| Press wash | `ink.primary` @ 6% | | |

A resting label draws in the `tab` slot, 14/20 · 500; the chosen label in `tabSelected`, 14/20 · 700. Weight, ink and the bar together mark the choice. Every label is measured at the wider of its two weights, so choosing never moves a neighbour or changes the rail's height. With the system's bold text setting every label is drawn and measured bold. The count looks the same on every tab, chosen or not.

## Sizes / Dimensions
| Measure | Formula | Comfortable | Compact | Spacious |
|---|---|---|---|---|
| Screen gutter (each side) | `padScreen` | 20 | 16 | 24 |
| Tab side padding (each side) | `s4` | 16 | 16 | 16 |
| Gap between tabs | `s1` | 4 | 4 | 4 |
| Label to count | `s2` | 8 | 8 | 8 |
| Tap target floor (w and h) | `standardTapTarget` | 48 | 48 | 48 |
| Bar thickness | `tabsBarThickness` | 3 | 3 | 3 |
| Bar length | the chosen tab's width, padding and count included | | | |
| Bar corners | top: `tabsBarThickness` (3); bottom: square | | | |
| Rail bottom hairline | the standard hairline | 1 | 1 | 1 |
| Count | Badge `sm`: `s2` each side of the number, 18 tall at 100% text | | | |
| Focus ring width | `s1 / 2` | 2 | | |
| Press wash and focus ring height | rail height - `tabsBarThickness` | 45 | 45 | 45 |
| Press wash and focus ring corners | `radius.sm`, all four | 10 (soft; sharp 4; pill 999) | | |
| Reading width | `viewportWidth - 2 x gutter` | e.g. 350 on 390 | | |
| Max label width | `readingWidth - 2 x s4 - count room` | 318 on 390 with no count | | |

Derived geometry (per tab; measured with the current locale, text direction, text scale and all spacing):
- Label width = min(max label width, ceil(the wider of the `tab` and `tabSelected` layouts at max label width)); both are then laid out at exactly that width, centred. Label height = ceil(the taller of the two line-box heights).
- Count, only when it is above zero: width = ceil(its number's width in the badge's type) + 2 x `s2`; height = the badge's, 12 x text scale + 2 x `badgePadSmY` (18 at 100%). Count room = `s2` + count width; 0 with no count.
- Content = the label, then the count, centred on each other's middle. Content width = label width + count room; content height = max(label height, count height).
- Tab width = max(48, content width + 2 x 16). Tab start `start[i] = sum(previous widths) + 4 x i`.
- Rail height (all tabs share it) = max(48, tallest content height + 2 x s1 + bar thickness) = max(48, contentHeight + 11). A one-line label (20) gives 48; wrapped labels or larger text grow the whole rail.
- The content is centred in the tab above a bottom padding equal to the bar thickness (3), so the bar never touches it.
- Bar: start = the chosen tab's start, width = its width, bottom = the rail's bottom edge; it covers the hairline under that tab.
- Press wash and focus ring: the tab's start and width, from the rail's top to the bar's top (rail height - bar thickness; 45 when the rail is 48), round on all four corners. The ring is drawn inside that box. The tap target is still the whole tab, the bar's room included.
- Content extent = last start + last width; content width = max(readingWidth, extent). If it fits, nothing scrolls: the tabs sit from the start edge and the rest of the rail stays empty.
- The host must give a finite width of at least `2 x gutter + 48`; otherwise it is a programming error.

## States
| State | Visual |
|---|---|
| Resting | `ink.secondary` label in `tab`, no bar |
| Chosen | `ink.primary` label in `tabSelected` (bold); the bar in `selection.indicator` across the whole tab |
| With a count | The badge after the label, the same chosen or not |
| Hovered (mouse only) | A faint wash from the shared pressable, the press wash's shape; touch never shows it, and a press replaces it |
| Pressed | 6% `ink.primary` wash above the bar: from the tab's top to the bar's top, radius 10 on all four corners; instant in, 120 ms `easeOut` out; selection-tick haptic on touch-down; no scale |
| Focused (keyboard only) | 2 px `selection.outline` border, radius 10, inside the tab from its top to the bar's top (transparent otherwise, layout unchanged). An arrow key chooses the tab it moves the ring to |
| Overflowing | Content scrolls; each outer gutter fades by remaining scroll distance |
| All fit | No fade, no scrolling |
No disabled, loading or icon states.

## Layout & behaviour
- One horizontal row of natural-width tabs inside a horizontal scroller, from the start edge. Labels wrap inside their tab (no ellipsis, no max lines, no text-scale cap).
- Count: a count above zero draws `AuraBadge.count` (`sm`, `neutral`, `soft`) `s2` after the label, centred on the label's line (on the label's middle when it wraps). Above nine it reads "9+", as the badge has it. No count, or zero, draws nothing and takes no room.
- Controlled: `value` must match an item ID on every build. The widget never repairs it; invalid input throws `ArgumentError` (fewer than 2 items, blank or duplicate IDs, blank labels, a negative count, blank `semanticLabel`, unknown `value`).
- Activation (tap, Enter, Space, accessibility tap) of a different ID calls `onChange(id)` once. Activating the selected ID does nothing. The caller may decline; the old value then stays.
- A drag that ends over a tab is not a tap.
- Keyboard: Left and Right choose the adjacent tab, the way they point (RTL flips), and go round at the ends: focus moves to that tab and `onChange(id)` is called once, as for a tap. Home and End choose the first and the last. A key that lands on the chosen tab calls nothing. Up and Down are left to the page. Only one tab is a tab stop (the focused tab, else the chosen tab), so Tab enters and leaves the group. Where the caller declines a change, focus stays on the tab asked for and the keys go on from there (decision `tabs-arrow-keys`). See [Arrow keys inside groups](../00-primitives/focus-and-keyboard.md#arrow-keys-inside-groups).
- Reveal: on mount (no animation), and on any change of value, items, labels, counts, viewport, locale, text scale, direction or reduced-motion flag, scroll so the chosen tab's centre sits at the viewport centre: `offset = start + width/2 - readingWidth/2`, clamped to the scroll extent. Focus movement and screen-reader focus reveal the focused tab the same way. A user scroll cancels any pending reveal; manual scroll never auto-selects.
- Fade: viewport spans the full width. `startFade = clamp(offset / gutter, 0, 1)`, `endFade = clamp((maxOffset - offset) / gutter, 0, 1)`. A horizontal alpha mask runs across the logical start and end gutters: alpha at the outer edge = `1 - startFade` (start) and `1 - endFade` (end), rising linearly to 1 at the gutter's inner edge; the middle is fully opaque. Applies to content (labels, counts, bar, focus), not the rail background/hairline. No chevrons.
- Full-bleed: the rail owns the gutters; the parent adds no horizontal padding. RTL: scroll axis and gutters mirror.
- Gutters: the first tab's edge sits on the page's margin (the screen gutter), its label a tab padding further in; the last tab ends a gutter from the far edge once the row is scrolled to its end.

## Motion
| What | Duration | Curve |
|---|---|---|
| Bar slide (start and width) | `motion.durMedium` 220 ms | `affordance.easeOut` cubic-bezier(0.2, 0.7, 0.2, 1.0) |
| Programmatic reveal scroll (after first layout) | 220 ms | same |
| Press wash release | 120 ms | easeOut |
The label's ink and weight change at once. A count that changes eases as the badge's own motion has it. Reduced motion: the bar snaps (0 ms), the reveal jumps; switching the flag re-reveals. The caller owns any content transition.

## Accessibility
- Group node: container labelled `semanticLabel`; children stay individually discoverable.
- Each tab: one node, role `tab`, label = item label, then its count when it has one ("Requests, 12": the exact number, even when it shows "9+"), `selected`, in a mutually exclusive group, focusable, tap action; label, count, bar and ring are excluded. Gaining screen-reader focus reveals the tab.
- Target: the whole tab, 48x48 at least, the bar's room included; focus ring 2 px distinct from the bar; the choice is never colour alone (bar, weight and ink).
- Contrast: labels need 4.5:1 on paper, bar and ring 3:1; the count as the badge spec has it.
- Native screen-reader verification is a release gate and is not completed.

## API
`AuraTabs({key, required items, required value, required onChange, required semanticLabel})`

| Prop | Type | Purpose |
|---|---|---|
| `items` | `List<AuraTabsItem>` | At least 2; unique non-blank `id`, non-blank `label`, no negative `count`; list is copied (unmodifiable) |
| `value` | `String` | Chosen item ID; must exist |
| `onChange` | `ValueChanged<String>` | Selection request with the activated ID |
| `semanticLabel` | `String` | Non-blank localized group name |

`AuraTabsItem({required String id, required String label, int? count})`: `id` is stable and independent of order and locale; `label` is the visible and spoken text; `count`, when above zero, shows as a badge after the label and is spoken after it.
In `AuraScreen` it is placed with `.fullBleed()`.

## Content guidelines
- Distinct, short noun labels for sections whose content differs ("Overview", "Activity", "Documents"); no icons or disabled tabs.
- A count says how many things in that section want attention. Leave it out, or give zero, when there are none.
- Do not use statuses, dates or filters as labels. If the chosen section is removed, the caller updates `items` and `value` together.
- Do not shrink type or truncate labels to fit; labels wrap.
- Use two to six sections. More than six needs a review of how the app is organised. Nothing is cut or dropped.
- If the content stays the same and only its view changes, it is a segmented control.

## Example
```dart
AuraTabs(
  items: const [
    AuraTabsItem(id: 'overview', label: 'Overview'),
    AuraTabsItem(id: 'activity', label: 'Activity', count: 3),
    AuraTabsItem(id: 'documents', label: 'Documents'),
    AuraTabsItem(id: 'requests', label: 'Requests', count: 12),
  ],
  value: section,
  onChange: (id) => setState(() => section = id),
  semanticLabel: 'Workspace sections',
).fullBleed()
```

## Reconciliation notes
- Swipe: the reference says panes swipe from one to the next; ours has no swipe. Decision `tabs-swipe`.
- Icon: the reference allows one with no size or colour; ours has words only. Decision `tabs-icon`.

## Related
- [AuraTopNav](top-nav.md), [AuraNavPill](nav-pill.md), [AuraPageIndicator](page-indicator.md), [AuraBadge](../04-chips-badges-avatars/badge.md)
- [Typography](../../foundations/typography.md), [Spacing](../../foundations/spacing-and-layout.md), [Motion](../../foundations/motion.md), [Interaction & accessibility](../../foundations/interaction-and-accessibility.md)
