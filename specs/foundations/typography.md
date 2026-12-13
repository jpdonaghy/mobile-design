---
id: typography
kind: foundation
name: "Typography"
summary: "One font, eleven text styles, and the rule to pick a style, never a size."
status: spec
---
# Typography

> One font, eleven text styles, and the rule to pick a style, never a size.

Related: [color](color.md) for text inks, [interaction-and-accessibility](interaction-and-accessibility.md) for text scaling and contrast, [spacing-and-layout](spacing-and-layout.md).

## Family

| | |
|---|---|
| Family | `Figtree` by default, for both faces (`ui` and `display`) and the `mono` alias; a theme input |
| Token weights | regular 400 / medium 500 / semibold 600 / bold 700 / extrabold 800 |
| Weights used by roles | 400, 500, 700 only |
| Fallback stack (web export) | `'Figtree', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` |

- **The family is a theme input.** The default is Figtree, under the SIL Open Font License 1.1, shipped with the package: one variable file (`fonts/figtree/figtree.ttf`, weight axis 300 to 900, with its `OFL.txt`). A host may supply another family (and its fallback list); every role and slot keeps its size, weight, line height and tracking. One family serves both faces: there is no type pair or switch.
- Every token weight is on Figtree's weight axis, so 600 and 800 render as true semibold and extrabold; no role or slot uses them. A host family needs at least 400, 500 and 700, the weights the roles use.
- The default theme names no fallback list in Dart: the bundled face is always present. The stack above is the web fallback. A host family may pass its own fallback list.
- Units are logical pixels (px / dp / pt equivalents) and scale with the platform text scale (see Text scaling).

## Rules common to every role

- **Line height** is stated per role as line over size, never rounded: 44/40, 36/32, 28/24, 24/20, 24/16, 20/14, 16/12. Leading is split evenly above and below the text (even leading distribution). A style must always state its line height; do not inherit the host's.
- **Letter spacing** is stated per role as a fraction of font size (em); 0 unless the role tracks. Do not inherit the host's tracking.
- **Casing:** all text is drawn as written; nothing uppercases, kickers and badge labels included. The string supplies its own case.
- **State emphasis** (selected, active) is carried by color and background, never by changing a role's weight. One exception: a chosen tab draws its label in its own bold slot, `tabSelected` (decision `tabs-selected-weight`).
- **Text inks** are `ink.primary`, `ink.secondary` and `negative.color`. Quiet text (second lines, captions, meta, help, kickers) draws `ink.secondary`; `ink.tertiary` and `ink.quaternary` carry no text (see [color](color.md#contrast-rules)).
- **Face:** roles marked `display` draw in the display face, the others in `ui`; both draw in the theme's one family, so the distinction is structural only.

## Tracking tokens

| Token | em | Used by |
|---|---:|---|
| `snug` | -0.02 | `display`, `headline`, `heroFigure` (titles and lead headings) |
| `subtle` | -0.01 | `headlineSmall`, `sheetTitle`, `figure` (emphasized body text and controls) |
| `badge` | 0.06 | The comment-list time. No label tracks: the `badge` slot has none, and nothing is uppercased |

## Size ladder and line-height primitives

Role sizes come from this ladder: 12, 14, 16, 20, 24, 32, 40. Further steps exist only for component-specific typography and are used by no role: 11, 13, 15, 18, 26, 34, 44. Line-height multiples (`tight` 1.05, `snug` 1.2, `base` 1.4) exist as primitives; roles use explicit line/size ratios.

## The eleven roles

| Role | Face | Size | Weight | Line height px (multiple) | Tracking | Figures | Use |
|---|---|---:|---:|---|---|---|---|
| `display` | display | 40 | 700 | 44 (x1.1) | -0.02 em (-0.8 px) | proportional | The one figure a screen is about. |
| `headline` | display | 32 | 700 | 36 (x1.125) | -0.02 em (-0.64 px) | proportional | The title of a screen. The question in a flow. |
| `headlineSmall` | display | 24 | 700 | 28 (x1.1667) | -0.01 em (-0.24 px) | proportional | The title of a sheet or a dialog. The one figure of a card. |
| `title` | display | 20 | 500 | 24 (x1.2) | 0 | proportional | The title of a section. The day on a date tile. |
| `body` | ui | 16 | 400 | 24 (x1.5) | 0 | proportional | Text you read. |
| `bodyStrong` | ui | 16 | 500 | 24 (x1.5) | 0 | proportional | A name or a value: a row title, a card title, a button label. |
| `bodySmall` | ui | 14 | 400 | 20 (x1.4286) | 0 | proportional | The second line of a row. The line under a figure or a field. |
| `label` | ui | 16 | 500 | 24 (x1.5) | 0 | proportional | A button label, a row title, a trailing value. |
| `labelSmall` | ui | 14 | 500 | 20 (x1.4286) | 0 | proportional | Field labels, options in a control, tabs. |
| `metadata` | ui | 12 | 400 (strong 500) | 16 (x1.3333) | 0 | tabular | The smallest supporting text: weekday letters, a legal line. |
| `kicker` | ui | 14 | 500 | 20 (x1.4286) | 0 | proportional | A label over a figure, a date over a group of rows. |

- `bodyStrong` and `label` are the same style (16/24, 500). `bodyStrong` is text emphasis; controls (buttons, menus, choice rows) and values sharing a tight lane with another value use `label`, so a later change to one does not move the other.
- `title` names a container (cards on one page hold unrelated content). `kicker` labels a section of related data within one page. `headlineSmall` is the lead heading in body content (greeting, empty state, survey step), not a card title.
- `kicker` is not tabular (in a face whose tabular figures also widen the space, it would gap the words of a heading).
- `metadata` is the one role tabular by default; its `strong` modifier gives weight 500 (emphasis by weight, not size: the total row against its line items, the selected cell against its neighbours).

## Component slots

A slot is a fixed spec for a place where one role serves styles the design draws apart. A component that owns a slot draws with it; there is no fallback role.

| Slot | Face | Size | Weight | Line height px | Tracking | Figures | Drawn by / use |
|---|---|---:|---:|---:|---|---|---|
| `barTitle` | ui | 16 | 500 | 24 | 0 | proportional | Top nav, route and side-panel title |
| `sheetTitle` | display | 24 | 700 | 28 | -0.01 em (-0.24 px) | proportional | Sheet header; date-picker and multi-select sheets |
| `tab` | ui | 14 | 500 | 20 | 0 | proportional | Tab label at rest |
| `tabSelected` | ui | 14 | 700 | 20 | 0 | proportional | Tab label when chosen; tabs are measured at this weight |
| `chip` | ui | 14 | 500 | 20 | 0 | proportional | Chip label |
| `badge` | ui | 12 | 500 | 16 | 0 | tabular | Badge labels and counts; as written, never uppercased |
| `heading2` | display | 20 | 500 | 24 | 0 | proportional | Section heading (H2) |
| `heading3` | ui | 16 | 500 | 24 | 0 | proportional | Subsection heading (H3) |
| `fieldValue` | ui | 16 | 400 | 24 | 0 | proportional | Value and placeholder/hint in text inputs and fields |
| `legal` | ui | 12 | 400 | 16 | 0 | proportional | Legal line, disclosure (proportional digits) |
| `weekday` | ui | 12 | 400 | 16 | 0 | proportional | Weekday letters in week and date pickers (proportional) |
| `figure` | display | 24 | 700 | 28 | -0.01 em (-0.24 px) | tabular | The one figure of a card (stat, donut and gauge centres); set tabular on digits only |
| `heroFigure` | display | 40 | 700 | 44 | -0.02 em (-0.8 px) | proportional | Figure of a hero (big number, big currency) |
| `heroUnit` | display | 20 | 500 | 24 | 0 | proportional | Symbol, cents or percent sign beside a hero figure |
| `pairLabel` | ui | 16 | 400 | 24 | 0 | proportional | Term of a label and value pair |
| `emphasis` | ui | 16 | 500 | 24 | 0 | proportional | Name or value set apart from its neighbours (current guide step) |
| `note` | ui | 14 | 400 | 20 | 0 | proportional | Short line beside or under a figure |
| `buttonSmall` | ui | 14 | 500 | 20 | 0 | proportional | Label of a small button |
| `requiredMark` | ui | 15 | 700 | 24 | 0 | proportional | The asterisk after a required field's label or question, and in a form's legend |
| `quickLink` | ui | 13 | 500 | 16 | 0 | proportional | Label of a quick link |
| `quickLinkCount` | ui | 11 | 700 | 16 | 0 | tabular | Count on a quick link |

## Modifiers

Modifiers apply to a role; they are not roles.

| Modifier | Effect | Roles that accept it |
|---|---|---|
| `tabular` | OpenType `tnum` + `lnum` (tabular, lining figures) | `headline`, `headlineSmall`, `label`, `labelSmall`, `metadata` (default on); default on for the `badge`, `figure` and `quickLinkCount` slots |
| `strong` | Swaps in the role's strong weight | `metadata` only (400 to 500) |

### Tabular figures apply to digits only

Some faces' `tnum` also gives the comma, period, colon, space and percent sign the digit width, so "$125,000.00" set wholly tabular reads as a monospace face and "4 actions" gaps its words. Figtree's `tnum` changes the digits only, but the family is a theme input, so Aura applies the feature to **runs of digits 0-9 only** whatever the face:

1. The text's root run carries the role style **without** `tnum` (lining figures kept).
2. Each maximal run of `0-9` is a child run carrying the style's tabular features.
3. Punctuation and spaces keep their proportional widths; digit columns still align ("$1,111.11" and "$8,888.88" have equal width).
4. A run consisting only of bidi control marks (isolates, LRM, RLM) sets letter spacing 0, because a zero-width run carrying negative tracking clips the neighbouring digit.
5. Text measured for layout must use the same split runs so measured width equals painted width.

Exception: editable text fields cannot take mixed runs, so inputs (fixed-percent picker, time-picker segments) apply tabular features to the whole string.

## Text scaling

- All sizes are scalable and follow the platform text scale; the role specs define no scale cap, maximum lines, or platform mapping.
- Layout, not type, adapts: at text scale >= 1.5 (measured on the `body` role) a card rail switches to its large-text layout (one whole card visible; a wide card stacks logo above text) and list and definition rows stack (value, trailing content or control moves under the label). At text scale >= 2.0 an action-row card moves its trailing lane into a footer. Donut diameter grows by 56 for each 1.0 of text scale above 1.0.
- Requirement: at 200% text and the largest platform scale nothing is clipped, overlapped, lost or hidden and every action stays reachable.
- See [spacing-and-layout](spacing-and-layout.md) for the named constants.

## Choosing a role: worked example (an assistant's landing page)

| On screen | Role |
|---|---|
| "Ask anything" above the heading | `kicker` |
| Greeting / drill-in heading | `headlineSmall` |
| Intro line and search text | `body` |
| Row titles, featured card title | `title` |
| Row descriptions | `bodySmall` |
| "5 actions" | `metadata` |
| Tab labels | `labelSmall` |

## Reconciliation notes
- The family is the owner's pick (decision `typeface`).
