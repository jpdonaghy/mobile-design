---
id: quick-links
kind: component
family: navigation
name: "AuraQuickLinks"
summary: "A row of shortcuts to other places, under a screen's hero."
status: review
size: M
logic: true
deps: [pressable, focus-and-keyboard, icon]
---
# AuraQuickLinks

> A row of shortcuts to other places, under a screen's hero.

| | |
|---|---|
| Category | Navigation |
| Tier | Full-bleed (owns its own screen gutters) |

## Purpose
A row of pills, each a shortcut to another place or tool. A tap goes there: to another screen, or to a sheet over this one. A link can carry a count of things waiting there, or a dot that says something there is new. A link is never selected.

**Use when**
- A screen has a few places people often go next, like documents or direct deposit.
- One of those places has work waiting. Give it a count.
- Something waits on this screen's own subject and has a place of its own, like requests on a schedule. The link may open it as a sheet over the screen.

**Don't use when**
- The tap does something on this screen. Use [Button](../01-buttons/button.md).
- The tap narrows what is shown here. Use [Chip](../04-chips-badges-avatars/chip.md).
- People move between the app's main places. Use [Nav pill](nav-pill.md).
- People switch sections of this screen. Use [Tabs](tabs.md).
- The link sits in a section's header, like "View all". Use [Text button](../01-buttons/text-button.md).
- The places are the content itself. Use [List row](../08-lists-and-data/list-row.md).
- There are more than eight. Move the rest to a list.

## Anatomy
A link, back to front:

1. Touch target: 48 tall, clear.
2. Pill: the surface, a hairline, a shadow.
3. Press layer.
4. Icon.
5. Unread dot (optional): on the icon's top end corner.
6. Label.
7. Count (optional): after the label.

The rail holds the links in one row that scrolls sideways.

Part ids: `rail`, and in each link `touch-target-padding`, `pill`, `press-layer`, `focus-ring`, `icon`, `unread-dot`, `label`, `count`.

## Variants
A link has one look. What it carries changes:

| Form | Shows |
|---|---|
| Plain | Icon and label. |
| With a count | Icon, label, then the count. |
| Unread | Icon with the dot on its corner, then the label. |
| Icon only (`iconOnly: true`) | The icon alone. Only for an icon everybody knows. The label is still given and is spoken. |

A count has one of three tones:

| `countTone` | Fill | Border | Digits |
|---|---|---|---|
| `neutral` (default) | `brand.primary` | none | `brand.ink` |
| `warning` | none | 1 `warning.color` | `warning.color` |
| `danger` | `negative.color` | none | `brand.ink` |

There is no selected form and no disabled form. A link that goes nowhere is left out.

## Sizes / Dimensions
One size.

| Dimension | Value | Token |
|---|---|---|
| Touch target height | 48 | `AuraTapTarget.standard` |
| Pill height | 44 at least, centred in the target | |
| Pill corners | full | `radii.pill` |
| Pill fill | | `surfaces.surface` |
| Pill hairline | 1, inside the pill's edge | `hairlines.lineStrong` |
| Pill shadow | | `shadow.2` |
| Side padding | 16 inside the hairline: the icon starts 17 from the pill's edge and the last piece ends 17 from the other | `s4` |
| Icon | 20 | `ink.tertiary` |
| Gap icon → label → count | 8 | `s2` |
| Label | 13 / 16, weight 500, one line | `typography.quickLink`, `ink.primary` |
| Count height | 24 | |
| Count width | 24 at least; 8 each side of the digits | `s2` |
| Count corners | full | `radii.pill` |
| Count digits | 11 / 16, weight 700, tabular | `typography.quickLinkCount` |
| Unread dot | 8 across | `info.color` |
| Unread dot ring | 2, outside the dot, in the pill's fill: 12 across with it | `surfaces.surface` |
| Unread dot place | The dot, without its ring, starts 2 above the icon's top and ends 3 past the icon's end edge | |
| Icon-only pill | The label and its gap go. Nothing else changes: 54 wide with no count | |

The rail:

| Dimension | Value | Token |
|---|---|---|
| Gap between links | 8 | `s2` |
| Inset before the first link and after the last | 20 at the default density | `padScreen` |
| Room above the targets | 4 | `s1` |
| Room below the targets | 12 | `s3` |
| Height | 64 with links of the least height | |

## States
| State | Look |
|---|---|
| Rest | As above. |
| Pressed | The pill and all it holds scale to 0.97 about the pill's centre and take the press wash (`compress`). The touch target does not scale. |
| Hovered | The pressable's hover wash, as on every control a pointer can hover. |
| Focused | Keyboard only: the canonical ring round the pill (pill corners, outside, 2 wide, 2 gap, paint only; see [focus and keyboard](../00-primitives/focus-and-keyboard.md)). |
| Count at zero | No count is drawn and the pill closes up. |
| Count above 99 | Reads "99+". |
| Unread | The dot is drawn and pulses. |
| Reduced motion | The dot holds still. The press jumps. |

## Layout & behaviour
- A link is as wide as what it holds. Its label is one line and is never cut short: a long label makes a long pill.
- The rail spans the full width it is given and pads itself. Links stand from the start edge. When they do not fit, the row scrolls sideways under the finger and the pills pass under the screen's edges. Nothing else on the screen scrolls sideways with it.
- The rail cuts its links at its start and end edges only. Shadows fall freely above and below it.
- No scrollbar, no arrows, no fade at the ends. A pill cut by the edge is the sign there is more.
- Order: links with a count above zero come first, then the rest, each group in the order given. A link whose count returns to zero goes back to its own place. Nothing else moves a link.
- Focus order follows the drawn order. Focusing a link brings all of it into view, with room for its ring.
- Right to left: the rail starts at the right and each link mirrors: icon at the right, the dot on the icon's top left corner, the count at the left.
- Text scaled up: the pill grows taller with its label and stays one line. The count grows with its digits. The rail still scrolls and the screen still does not.
- A count and a dot may be shown together.

## Motion
| What | Duration | Curve |
|---|---|---|
| Press in | 0 ms | none |
| Press release | `affordance.durFast` | `affordance.easeOut` |
| Unread pulse | `badgePulse` 1600 ms, repeating | ease-out |

The pulse: a copy of the dot, drawn over the dot and the icon, grows from 1 to 2.6 times the dot while it fades from 60% to nothing. It stops under reduced motion and when the dot goes.

## Accessibility
- The rail is one list, named by `semanticLabel` ("Pay shortcuts").
- A link is one button. Its name is its label, or `semanticLabel` when given. The icon, the count and the dot are not announced on their own.
- A link with a count or a dot needs `semanticLabel` (asserted), since only the caller can word it: "Documents, 3 new", "Tax withholding, updated".
- The spoken name starts with the label people see (asserted), so someone using voice control can say what they see.
- An icon-only link is named by its label.
- Each link is a tab stop. Enter and Space open it.
- Touch target is 48 tall and as wide as the pill.
- The count's tone is never the only sign: the number says how much, and the spoken name says what.

## API
`AuraQuickLinks`, the rail:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `links` | `List<AuraQuickLink>` | required | The links, in their standing order. Not empty (asserted). |
| `semanticLabel` | `String` | required | The spoken name of the rail. |

`AuraQuickLink`, one link. It is a widget and can stand alone. Both constructors are `const`:

| Name | Type | Default | Purpose |
|---|---|---|---|
| `label` | `String` | required | The destination's name. |
| `icon` | `AuraIconName` | required | The leading icon. |
| `onTap` | `VoidCallback` | required | Opens the destination. |
| `count` | `int` | `0` | Things waiting there. Zero draws nothing. Negative is invalid (asserted). |
| `countTone` | `AuraQuickLinkCountTone` | `neutral` | `neutral`, `warning`, `danger`. |
| `unread` | `bool` | `false` | Draws the dot. |
| `iconOnly` | `bool` | `false` | Hides the label. |
| `semanticLabel` | `String?` | null (-> `label`) | The spoken name. Required with a count above zero or `unread` (asserted). Starts with `label` (asserted when built). |

Logic, exposed for tests: `AuraQuickLink.countLabel(int count)` gives null at zero, the number from 1 to 99, and "99+" above. `AuraQuickLinks.ordered(List<AuraQuickLink> links)` gives the drawn order.

## Content guidelines
- Name the place with a noun: "Direct deposit", "Tax forms". Sentence case. No verbs: "Documents", never "View documents".
- Give every link an icon.
- Four to eight links. The rail takes more, but past eight people stop looking.
- One rail on a screen. It goes under the hero and above the tabs or the content.
- Write the links so the last one in view is cut by the edge.
- A count is work waiting. A dot is something new. Use neither for decoration.

## Example
```dart
AuraQuickLinks(
  semanticLabel: 'Pay shortcuts',
  links: <AuraQuickLink>[
    AuraQuickLink(
      label: 'Documents',
      icon: AuraIconName.doc,
      count: 3,
      semanticLabel: 'Documents, 3 new',
      onTap: openDocuments,
    ),
    AuraQuickLink(label: 'Direct deposit', icon: AuraIconName.bank, onTap: openDeposit),
    AuraQuickLink(
      label: 'Tax withholding',
      icon: AuraIconName.tax,
      unread: true,
      semanticLabel: 'Tax withholding, updated',
      onTap: openWithholding,
    ),
    AuraQuickLink(label: 'Earnings report', icon: AuraIconName.chart, onTap: openEarnings),
  ],
)
```

## Reconciliation notes
- Measured on the reference drawing, in light and dark: target 48, pill 44, hairline 1, padding 16 inside it, icon 20, gaps 8, label 13, count 24 with 8 each side and 11 at weight 700, dot 8 with a ring of 2 at 2 above and 3 past the icon, rail gap 8, rail insets 20, 4 above and 12 below, press scale 0.97.
- The reference asks for the label at weight 600 and its own face has no such weight: one file serves 500 and 600, so the label is drawn medium. Ours is 500, as drawn.
- The warning and danger counts are described in the reference's words only ("an amber outline", "a critical fill"). Their colours and the 1 border here are a reading, not a measurement.
- The icon-only link is allowed by the reference and not drawn. Its shape here is a reading.
- Line heights of 16 for the label and the digits are ours. The reference leaves both to the browser.
- The reference pulses over 1.8 s. Here it runs on `badgePulse` (1.6 s), the one idle clock.
- The reference only scales a pressed pill. Here it also takes the wash, as every `compress` press does.
- The reference orders by a priority the caller sets. Here a count above zero is that priority.
- The reference names a second form for one to six suggestions that change. It does not draw it, and it is not specified here.

## Related
- [chip](../04-chips-badges-avatars/chip.md) narrows what is shown; [tabs](tabs.md) switch sections; [nav pill](nav-pill.md) is the app's main navigation; [button](../01-buttons/button.md) does something here.
- [pressable](../00-primitives/pressable.md), [focus and keyboard](../00-primitives/focus-and-keyboard.md), [typography](../../foundations/typography.md), [motion](../../foundations/motion.md), [composition and containment](../../foundations/composition-and-containment.md).
