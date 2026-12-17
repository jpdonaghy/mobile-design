---
id: top-nav
kind: component
family: navigation
name: "AuraTopNav"
summary: "The bar at the top of each main page: account picture, title and tools."
status: review
size: M
logic: true
glass: true
deps: [avatar, icon, pressable, glass]
---
# AuraTopNav

> The bar at the top of each main page: account picture, title and tools.

| | |
|---|---|
| Category | Navigation |
| Tier | Full-bleed |

## Purpose
The full-width bar at the top of a main page. It has the account picture at the start, a one-line title, the page's own tools, any other actions you add, and up to three built-in tools: Search, To-do and Assistant. It sits on a fixed band of the page colour with a square bottom edge, a thin line and a slight shadow. When the page scrolls it condenses to hug its content, and it opens again when the page is back at its top.

**Use when**
- Each main tab needs a title and tools that are always there.

**Don't use when**
- You want a large title that collapses as people scroll.
- It is a sub-page of a record. Use the page header from the route.

## Anatomy
1. **Surface** — full width band, `surfaces.paper`, level-1 shadow, 1 px bottom hairline drawn over the surface.
2. **Safe-area spacer** — the top system inset is added to the band height and padding (content sits below it).
3. **Content row** — fixed height `rowH`, vertically centered, laid out start to end:
4. **Account target** — 48x48 tap target around a 36 px avatar disc (initials or caller avatar).
5. **Gap** — 10 px.
6. **Title** — flexible, one line, ellipsis.
7. **Caller `actions`** — arbitrary widgets, placed after the title and before the page's tools.
8. **Page tool** (optional) — the place before the rule is reserved for the page's own preferences: what this page shows, and how. Its mark is the two slider mixer, the horizontal one (the owner's pick). It is the mark alone, drawn as the built-in tools are: a 48x48 target, a 22 px glyph (decision `top-bar-page-tool`).
9. **Tool rule** — a thin upright line after the page's tools and actions, when a built-in tool follows. It sets what the page added apart from the tools every page has.
10. **Search tool** (optional) — 48x48 target, 22 px `search` glyph.
11. **To-do tool** (optional) — 48x48 target, 22 px `checkCircle` glyph, optional warning dot badge.
12. **Assistant tool** (optional) — 48x48 target, 22 px glyph (`sparkle` default), emphasized color.
13. **Press feedback** — 32 px circular ink wash + glyph scale, per tool/account target (36 px wash on the account, the avatar's size).

The sizes here are the bar's at rest; condensed, see Sizes: Condensed.

Part ids, back to front: `surface`, `safe-area-spacer`, `content-row`, `account-target`, `title`, `page-tool`, `tool-rule`, `search-tool`, `todo-tool`, `badge`, `assistant-tool`, `press-layer`, `focus-ring`. The press feedback is `press-layer` and repeats, one per target; `page-tool` repeats, one per page tool. The gap and the hairline are not named.

## Variants
Single variant. Content differences are only which optional parts are supplied.

| Part | Color token | Light | Dark |
|---|---|---|---|
| Surface fill | `surfaces.paper` | `#F8F9FB` | `#13151D` |
| Bottom hairline (1 px) | `hairlines.line` | `#DCDFE9` | `#393D50` |
| Shadow | elevation level 1: `0 1 2 rgba(15,18,26,.0392)` + `0 1 3 rgba(15,18,26,.0392)` | same | same |
| Title | `ink.primary` | `#121524` | `#F0F2F6` |
| Search / To-do glyph, a page tool's glyph | `ink.secondary` | `#26293D` | `#DCDFE9` |
| Tool rule | `hairlines.line` | `#DCDFE9` | `#393D50` |
| Assistant glyph | `brand.press` | `#393D50` | `#C1C5D0` |
| To-do badge fill | `warning.color` | `#772900` | `#FFC17B` |
| To-do badge ring | `surfaces.paper` | `#F8F9FB` | `#13151D` |
| Press wash | `ink.primary` @ 6% (`affordance.tintOpacity`) | | |
| Default avatar (neutral tone) | one of 7 `avatar.*` hues, see below | | |

Default account avatar: `AuraAvatar` neutral tone, size 36 (the avatar default), no own semantics. Initials are trimmed,
upper-cased and cut to the first 2 characters; text is `label` role at `size x 0.36` (13 px) with line-height 1.0.
Hue = `hues[hash % 7]` over `[indigo, violet, blueTeal, berry, rose, gold, slate]`, where `hash` starts at 0 and for each UTF-16
code unit does `hash = (hash*31 + unit) & 0xFFFFFFFF` (computed over the 2-char upper-case string). Hue colors (fill/ink,
light): indigo `#DCE0EB/#273E82`, violet `#EFECF8/#6F6297`, blueTeal `#DBE2E3/#1F4851`, berry `#F7EAEF/#935771`,
rose `#E8DDE2/#6E2A4B`, gold `#F3EDDB/#806618`, slate `#DFE1E4/#394355`; dark: indigo `#3F4B6E/#B0BDE4`, violet `#4C4D5D/#D8C9FF`,
blueTeal `#325159/#A3C4C8`, berry `#534A56/#FCBEDC`, rose `#634453/#D7B6C3`, gold `#525043/#F3D86B`, slate `#474C58/#B9BDC7`.

## Sizes / Dimensions

| Measure | Formula | Comfortable | Compact | Spacious |
|---|---|---|---|---|
| Band breathing | `s2 + s1/2` | 10 | 10 | 10 |
| Content row height | `rowH` | 56 | 48 | 64 |
| Bar height (below safe area) | `rowH + 10` | 66 | 58 | 74 |
| Total height | bar height + top safe-area inset | 66 + inset | 58 + inset | 74 + inset |
| Padding start | `s3 + s1/2` | 14 | 14 | 14 |
| Padding end | `s2 + s1/4` | 9 | 9 | 9 |
| Padding top | safe-area inset | inset | inset | inset |
| Padding bottom | none | 0 | 0 | 0 |
| Gap avatar to title | `s2 + s1/2`; built as 4 after the 48 target, so 10 from the avatar's edge | 10 | 10 | 10 |
| Tap target (account and each tool) | `affordance.standardTapTarget` | 48x48 | 48x48 | 48x48 |
| Tool glyph size | `actionIconSize` | 22 | 22 | 22 |
| Tool rule | 1 wide, `s6 + s1` tall, centred on the row; `s1 + s1/2` each side | 1 x 28, 6 each side | 1 x 28, 6 | 1 x 28, 6 |
| Avatar | | 36 circle | 36 | 36 |
| Press wash diameter | `s7`; the account target washes at the avatar's 36 | 32 | 32 | 32 |
| Badge dot diameter (the dot alone; the ring is drawn outside it) | `s2 - s1/4` | 7 | 7 | 7 |
| Badge ring width | `s1/2` | 2 | 2 | 2 |
| Badge offset | `-s1/2` from glyph top and end corner | -2 / -2 | | |
| Title type | `barTitle` slot | 16/24 · 500 | | |

The content row is vertically centered in the band; the extra 10 px is spread equally (5 above, 5 below). The bottom
hairline is 1 px, painted over the content (does not add to height). Corner radius: none (square).

### Condensed
With `condensed` the bar hugs its content. When the page scrolls the bar condenses to shrink wrap its content, and expands again at the top. It moves to the smallest avatar size. The page title keeps its size and has more space. The same in every density: it follows the content, not the row.

| Measure | At rest | Condensed |
|---|---|---|
| Avatar | 36 | 24, the avatar's smallest size |
| Bar height (below safe area) | `rowH + 10` | 36: the avatar's 24 and `s3`, 6 above and 6 below |
| Content row height | `rowH` | 36, the whole bar |
| Band breathing | 10 | 0 |
| Account target | 48x48 | 44 wide (`affordance.touchTarget`), 36 tall, centred on the avatar |
| Account press wash | 36 | 24, the avatar's size |
| Padding start | 14 | `s2 + s1/2`, 10 |
| Gap from the account target to the title | 4 | 0: the title starts 10 from the avatar's edge, as at rest |
| Tool target | 48x48 | 48 wide, 36 tall |
| Tool rule | 28 tall | `s5`, 20 tall |
| Title type, tool glyph, tool wash, badge, padding end | | unchanged |

- The avatar's start edge stays where it is, 20 from the bar's start edge, and the avatar shrinks toward it. The title starts 12 nearer the start, at 54, and is 12 wider.
- The tools keep their width, so their glyphs do not move sideways.
- A caller's avatar is scaled down, whole, by 24/36. Caller `actions` are centred on the row and must fit 36.
- A target is as tall as the bar and no taller. The tools' 32 press wash fits with 2 above and below.
- Between the two, every measure above moves together (Motion).
- The owner named the avatar's smallest size and the hug, and picked the height 36 from 44, 40, 36 and 32 shown side by side. 44 was the least with a full tap target in it; 32 is the least before the press wash is cut. The widths here are estimates.

## States
Per tap target (account, search, to-do, assistant):

| State | Visual |
|---|---|
| Default | Glyph/avatar only; no wash |
| Pressed | 32 px circle of `ink.primary` @ 6% appears instantly behind the glyph; glyph scales to 0.97 instantly (under reduced motion the press is a tint with no scale) |
| Release | Wash fades out and scale returns over 120 ms (`durFast`) using `easeOut` (see Motion) |
| Hover | No custom treatment; a tooltip with the accessibility label shows on long-press/hover |
| Focus | Each tool takes focus and shows the canonical ring after a key, from the pressable |
| Disabled / selected | Not supported. A tool is either rendered or omitted |
| To-do with `showTodoBadge` | 7 px `warning.color` dot with 2 px `surfaces.paper` ring at the glyph's top-end corner; wordless |

## Layout & behaviour
- Full width. The height does not grow with text scale; it has two values, at rest and condensed. Safe-area top inset is added above the content row.
- `condensed` is the host's to set: true once the page has scrolled off its top, false when it is back there. The bar does not watch the page. A host that lays the page under the bar pads the page by the bar's height at rest, so nothing under the bar moves when it condenses; a host with the bar above the page gives the page the room the bar gives up.
- Order, start to end: account, title, `actions`, the page's `tools`, the rule, Search, To-do, Assistant. Built-in tools only render when their tap callback is supplied. The rule is drawn only when the page gave tools or actions and a built-in tool follows.
- A page's own tool is one of `tools`, never a ringed button among `actions` (decision `top-bar-page-tool`). `actions` is for what a mark cannot say.
- The place before the rule is for page level preferences and nothing else: filters, what is shown, how it is sorted or grouped. It always wears the same mark, the two slider mixer drawn horizontally, so the place reads the same on every page. An action on the page's content, such as Share, does not go there.
- The icon set has no two slider mixer yet: `filter` and `customize` both draw the three slider `tune`. Until the glyph is added the scenes draw `filter` in this place, and the gallery's specimen still shows Share there.
- The title takes all remaining width, one line, ellipsis. Text scale applied to the title is capped at 1.3x.
- RTL: all paddings and the badge corner are directional (start/end flip); order mirrors.
- Account avatar: supply either `initials` or `accountAvatar` (exactly one). Initials are trimmed in the bar before they reach the avatar. A caller avatar is placed unchanged inside the target at rest, and scaled down whole when condensed.
- Each tap target is fully opaque to hit testing (whole 48x48). Activation fires a selection haptic (light tick) on tap-up.
- System status-bar style follows the theme: dark theme requests light status-bar content, light theme dark content.

## Motion
| What | Duration | Curve |
|---|---|---|
| Press-in (wash and scale) | 0 ms (instant) | n/a |
| Wash fade on release | 120 ms (`affordance.durFast`) | linear (default opacity animation) |
| Glyph scale on release (0.97 to 1) | 120 ms | `affordance.easeOut` = cubic-bezier(0.2, 0.7, 0.2, 1.0) |
| Condensing and opening: height, avatar, targets, paddings, together | 220 ms (`motion.durMedium`) | `motion.decelerate` |
Reduced motion: the press is a tint with no scale, so the scale stays at 1; the wash still appears/disappears (wash release duration unchanged). Condensing and opening jump to their end.

## Accessibility
- Account, each page tool, Search, To-do, Assistant: each is one `button` node, enabled, with the exact localized label supplied (`accountSemanticsLabel`, `searchSemanticsLabel`, ...). Child semantics (avatar, glyph) are suppressed; activation is the node's tap action.
- Title is exposed as a `header` with the title text; child text semantics are excluded.
- The tool rule is not read. The badge is wordless and is not announced; mention unread state in the To-do label if it matters.
- Tap target 48x48 for every tool (visual 22 px glyph). Condensed, a target is as tall as the bar, 36: under `affordance.touchTarget` (44), the system's floor, which the owner's pick of the height costs. The bar is at rest, with full targets, whenever the page is at its top.
- Glyph colors `ink.secondary`/`brand.press` on `surfaces.paper`; title `ink.primary` on paper.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

The bar is glass only where the host lays the page under it, so that the page scrolls beneath the bar. In a column above the page, with nothing behind it, it is drawn as above.

| Part | In glass |
|---|---|
| `surface` | A pane across the bar, square cornered, tinted `surfaces.paper` at 0.7. Its top and sides are the screen's edges and are cut: no rim, bend or shadow there. The level 1 shadow and the bottom hairline are not drawn: the pane's own rim and shadow mark its bottom edge |
| The fade | Under the pane, `surfaces.paper` at 80% laid over the page: held from the bar's top, safe area included, to `s6` (24) above its bottom edge, then clear at that edge. It lies under the glass, so the glass bends it with the page |
| `title`, the tools, `badge` | As above, on the pane. The badge's ring is `surfaces.paper`, as above |
| `press-layer` | As above |

- **The host's part.** The page starts under the bar and is padded by the bar's height at rest, so its first row is clear of the bar at rest and passes beneath it when scrolled.
- **Height and layout** do not change, at rest or condensed. The pane and the fade follow the bar's height.
- **Why the fade.** Without it the page's words stood behind the title and the safe area as they scrolled under, and the owner found the bar too transparent. With it the page shows at the bar's bottom edge and thins out above.
- **Stands in.** Glass is drawn only where the page is declared behind the bar, transparency is on and more contrast is not asked for. Otherwise the bar is drawn as above, hairline and shadow included.
- Estimated: every number here. No reference picture has been measured for the top nav.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `title` | `String` | required | Fixed single-line workspace title |
| `initials` | `String?` | null | Up to two initials for the default account disc. Supply exactly one of `initials` / `accountAvatar` |
| `accountAvatar` | `Widget?` | null | Caller-provided avatar |
| `accountSemanticsLabel` | `String` | required | Localized account action label |
| `onAccountTap` | `VoidCallback` | required | Account action |
| `actions` | `List<Widget>` | `[]` | Caller widgets after the title, before the page's tools |
| `tools` | `List<AuraTopNavTool>` | `[]` | The page's own tools, drawn as the built-in tools are, before them |
| `searchSemanticsLabel` / `onSearchTap` | `String?` / `VoidCallback?` | null | Must be supplied together to render Search |
| `todoSemanticsLabel` / `onTodoTap` | `String?` / `VoidCallback?` | null | Together, render To-do |
| `assistantSemanticsLabel` / `onAssistantTap` | `String?` / `VoidCallback?` | null | Together, render the trailing Assistant tool |
| `assistantIcon` | `AuraIconName` | `sparkle` | Glyph for Assistant |
| `showTodoBadge` | `bool` | false | Warning dot on To-do |
| `condensed` | `bool` | false | The page has scrolled: the bar hugs its content (Sizes: Condensed) |

`AuraTopNavTool`: `icon` (`AuraIconName`, required), `semanticsLabel` (`String`, required, localized), `onTap` (`VoidCallback`, required).

Pairs and the initials/avatar choice are asserted at construction. Icon names: any `AuraIconName` (see `../../foundations/iconography.md`).

## Content guidelines
- Title is a short workspace name (single line; it truncates).
- Labels are localized verbs/nouns naming the action ("Search", "To-dos", "Ask the assistant"). Do not include "button".
- Use the badge only as a quiet "something waiting" cue; no counts.

## Example
```dart
AuraTopNav(
  title: 'Time',
  initials: 'JD',
  accountSemanticsLabel: 'Account',
  onAccountTap: openAccount,
  searchSemanticsLabel: 'Search', onSearchTap: openSearch,
  todoSemanticsLabel: 'To-dos', onTodoTap: openTodos,
  assistantSemanticsLabel: 'Ask the assistant', onAssistantTap: openAssistant,
  showTodoBadge: true,
)
```
```
[ (JD) ]10  Time ............................  [search][todo•][sparkle]
band: paper, h = rowH+10 (+safe area), shadow L1, 1px line hairline at bottom
```

## Related
- [AuraTabs](tabs.md), [AuraNavPill](nav-pill.md)
- [Color](../../foundations/color.md), [Typography](../../foundations/typography.md), [Spacing](../../foundations/spacing-and-layout.md), [Interaction](../../foundations/interaction-and-accessibility.md), [Iconography](../../foundations/iconography.md)
