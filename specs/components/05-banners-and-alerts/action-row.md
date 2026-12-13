---
id: action-row
kind: component
family: banners-and-alerts
name: "AuraActionRow"
summary: "A strip or card that offers an action, then stays as a record once done."
status: built
size: L
logic: true
deps: [button, text-button, icon, pressable, focus-and-keyboard, paper]
---
# AuraActionRow

> A strip or card that offers an action, then stays as a record once done.

| | |
|---|---|
| Category | Banners and alerts (lifecycle action) |
| Tier | Composite · Full-bleed (`fullBleed` strip) or Inset (`card`, `compact`) |

## Purpose
A row that offers an action and stays in place while the action runs and finishes. It starts as a suggestion, can show work in progress or an error, and ends as a receipt.

Three presentations (`AuraActionRowVariant`):
- `fullBleed` (default): an edge-to-edge strip, the lifecycle band slot.
- `card`: the "Ribbon card": a rounded contained launcher with paper-cut art, a kicker and a side action lane. For mixed surfaces (dashboard, home) where the kicker says which area the card is from.
- `compact`: the same card in one row with no drawn kicker (still read aloud). For single-subject pages and action sheets. Text rows only.

Two content types: the default constructor carries a text headline; `AuraActionRow.value` carries a tracked amount whose middle column opens authoritative detail.

**Use when**
- An action is recommended below a briefing.
- A balance or tracked amount comes with an action.
- The suggestion has to stay visible as a receipt after it runs.
- It gets a full-width band of its own, pinned in a sheet or between sections.
- A form or detail opens from a card. Use the card kind on mixed pages and the compact kind on single-subject pages.

**Don't use when**
- It is a numbered list of steps.
- It is a plain navigation row. Use [List row](../08-lists-and-data/list-row.md).
- It would sit inside another band or an ordinary sheet body.
- The card or compact kind would sit in a parent that sizes itself to its content.

## Anatomy
Which layout is used:

| Variant | Content | Layout |
|---|---|---|
| `fullBleed` | text or value | Strip (below) |
| `card` | text, or value without `condensed` | Ribbon card (below) |
| `card` | value with `condensed: true` | Strip layout with card chrome (rounded, bordered, shadowed) |
| `compact` | text only | Ribbon card, one row |

Part ids, back to front: `surface`, `leading-icon-disc`, `icon`, `face`, `artwork`, `content-column`, `press-layer`, `focus-ring`, `kicker`, `kicker-detail`, `title`, `value`, `chevron`.

**Strip** (`fullBleed`, condensed card), logical start to end:
1. **Leading icon disc** - 40 circle with a 20 glyph.
2. **Content column** (flexible): kicker (optional), title or value block, support line.
3. **Action slot** - a solid button or a text button; absent when there is no `cta` or no `onPressed`. For a condensed value row this slot holds the value + chevron instead.

**Ribbon card** (`card`, `compact`):
1. **Face** (information side): artwork (40), kicker (card only), title or value, support.
2. **Action lane** - a full-height, tinted side panel with an arrow or spinner glyph over the `cta` label; becomes a **footer** under the face at large text or when the label does not fit.
3. **Surface** - one rounded, clipped, bordered, shadowed card holding both.

## Variants

### Tones (`AuraActionRowTone`: `brand`, `settled`, `neutral`)
The surface answers what the row is doing; status color is reserved for the settled check.

Strip layout:

| Part | `brand` (proposition) | `settled` (receipt) | `neutral` (nothing available) |
|---|---|---|---|
| Fill | horizontal gradient (logical start to end) from `brand.soft` (light `#F0F2F6` / dark `#26293D`) to `brand.soft` @ 50% over `surfaces.paper` (light `#F5F6F7` / dark ~`#1D1F2D`) | flat `brand.soft` @ 18% over `surfaces.paper` (light ~`#F7F8FA` / dark ~`#161925`) | flat `surfaces.paper` (light `#F8F9FB` / dark `#13151D`) |
| Border (strip: top + bottom, 1) | `brand.primary` @ 22% (light `#121524` / dark `#F0F2F6`) | `hairlines.line` (`#DCDFE9` / `#393D50`) | `hairlines.line` |
| Icon disc fill | `brand.primary` (`#121524` / `#F0F2F6`) | `positive.color` (`#026035` / `#8BD5AD`) | `surfaces.surface2` (`#F0F2F6` / `#26293D`) |
| Icon glyph | `brand.ink` (`#F0F2F6` / `#121524`) | `surfaces.paper` (`#F8F9FB` / `#13151D`; not white: dark green is too bright for white) | `ink.tertiary` (`#494F60` / `#C1C5D0`) |
| Kicker color | `brand.primary` | `ink.secondary` (`#26293D` / `#DCDFE9`) | `ink.secondary` |
| Default glyph | text row `spark`; value row `doc` | always `check` | text `spark`; value `calendar` |

An `icon` replaces the default glyph for brand and neutral (never for settled). In the Ribbon card tone does not change the face: the face is always `surfaces.surface`, the lane `surfaces.surface2`; tone only picks the settled behaviours (check art, level-1 shadow instead of level-2).

### Action style (`AuraActionRowActionStyle`: `solid`, `text`) - strip layout only
- `solid`: a `md` primary button (see [../01-buttons/button.md](../01-buttons/button.md)): height `controlH` (comfortable 48), 16 horizontal padding, `radius.md`, fill `brand.primary`, label `label` 16/24 · 500 in `brand.ink`.
- `text`: a brand-emphasis text button (see [../01-buttons/text-button.md](../01-buttons/text-button.md)): `wayfinding.link` (`#334DC7` / `#A8BFFF`), 48 minimum target.

Typical use: `solid` on the proposition, `text` ("Unapprove") on the receipt. In the Ribbon card the lane is always the same panel; `actionStyle` is ignored.

### Lifecycle states
| State | Strip | Ribbon card |
|---|---|---|
| Proposition (brand, `cta` + `onPressed`) | gradient surface, solid button | face + lane showing arrow + `cta` |
| `busy` | not drawn (ignored) | Artwork becomes the `working` scene; lane stays, shows a spinner instead of the arrow, ignores activation; `cta` can name the work ("Submitting"). Support spinner suppressed (one spinner only). Do not null `onPressed` to show busy |
| `error` | not drawn (ignored) | Artwork becomes the `error` scene; support text turns `negative.color` (`#820500` / `#FFABA6`); lane keeps the caller's `cta` ("Try again") and stays neutral |
| Settled (receipt) | check disc, flat surface, text button | Artwork becomes the `check` scene; shadow drops to level 1; the card keeps one object per drawing: the art is replaced by the check |
| Neutral | flat paper, muted icon | no special face |

Ribbon artwork precedence: `error` > `busy` > settled (`check`) > `art` > `icon` fallback disc.

### Artwork (`AuraActionRowArt`: `calendar`, `chart`, `clock`, `document`, `delivery`, `expense`)
The caller names what the card is about; the card draws that scene in its 40 art slot. Only used by the Ribbon card (`card` not condensed, `compact`); other presentations ignore `art` and draw `icon`. With no art and no override the slot is a 40 circle in `surfaces.surface2` holding the resolved icon (20, `ink.secondary`). Scenes are paper-cut drawings: see [Artwork reference](#artwork-reference).

## Sizes / Dimensions

Density `comfortable` shown; `controlH` is compact 40 / comfortable 48 / spacious 52; `padCard` compact 14 / comfortable 20 / spacious 24; `padScreen` compact 16 / comfortable 20 / spacious 24.

### Strip (`fullBleed`, condensed card)
| Part | Value |
|---|---|
| Padding | horizontal `padScreen` (20) for `fullBleed`, `padCard` (20) for card; vertical `s3` (12) |
| Container | `fullBleed`: no radius, top and bottom 1 borders only. Card: `radius.lg` (soft 20; sharp 8; pill 28) with the active card style border (1, `hairlines.line`) and shadow (default `soft`: level 1; `flat` none; `elevated`: level 2, no visible border) |
| Row alignment | vertically centered |
| Icon disc | 40 (`s8`) circle; glyph 20 (`s5`); glyph cross-fades on change |
| Gap disc to content | 20 (`s5`) |
| Kicker | `kicker` 14/20 · 500; gap below 4 (`s1`); the kicker is omitted when null/blank for text rows |
| Title | `bodyStrong` 16/24 · 500, `ink.primary` (`#121524` / `#F0F2F6`), max 2 lines, ellipsis |
| Support | gap above 4; `bodySmall` 14/20 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`); max lines `subMaxLines ?? 2`, ellipsis; optional inline spinner after it (8 gap, 12 box, stroke 2 = `s1`/2, `brand.primary`, 2 top inset) |
| Value block | min height `controlH`; lines are `s1` (4) apart; `kickerDetail` (optional, 4 below the kicker) in `bodySmall` `ink.secondary`; value in `headlineSmall` 24/28 · 700 `ink.primary` with tabular figures, max 2 lines; gap 8 (`s2`); chevron 20 (`s5`) in `ink.quaternary` (`#54565A` / `#9AA1AD`) |
| Value block tap | whole content column is one pressable (6% wash clipped to `radius.sm` 10); opens detail |
| Condensed value | value + chevron move into the trailing slot (start padding 8, min height `controlH`, 48 tap target, `radius.sm` wash); middle column keeps kicker + kickerDetail + support only. Requires no `cta` |
| Action slot | start padding 8 (`s2`); at most half the row wide, so the text keeps room at large text |

### Ribbon card (`card`, `compact`)
Narrow when the card width <= 340 (`actionRowNarrowCardWidth`).

| Part | Wide | Narrow |
|---|---|---|
| Face inset (start/end) | 18 | 14 |
| Lane width | 92 | 80 |

| Part | Value |
|---|---|
| Surface | `surfaces.surface` (`#FFFFFF` / `#1F222D`), `radius.lg` (20), content clipped to it; shadow `shadows.level2` (level 1 when settled): level 1 = 0 1 2 rgba(15,18,26,.039) + 0 1 3 rgba(15,18,26,.039); level 2 = 0 2 4 rgba(15,18,26,.051) + 0 6 18 rgba(15,18,26,.059); hairline border drawn over the content: 1 (`card.borderWidth`), `hairlines.line` (`#DCDFE9` / `#393D50`), same radius |
| Card face padding (`card`) | start/end = inset; top 20 (`s5`); bottom 22; header (art + kicker) then 12 (`s3`) then content |
| Header | Art 40 (`s8`); if a kicker is drawn: gap 10, kicker in `kicker` 14/20 · 500, `ink.secondary`; kicker fills the rest |
| Title (`card`) | `title` role 20/24 · 500 (display family) `ink.primary`, no line limit |
| Title (`compact`) | `bodyStrong` 16/24 · 500 `ink.primary` |
| Support | 6 above; `bodySmall` 14/20 · 400, `ink.secondary` (`#26293D` / `#DCDFE9`), or `negative.color` when `error`; max lines `subMaxLines` (null = unlimited), ellipsis only when limited; spinner (when `subLoading` and not busy): 8 gap, 12 box, stroke 2, `ink.tertiary`, 2 top inset; under reduced motion the spinner is drawn still at 75% |
| Value (ribbon) | `kickerDetail` (optional, `bodySmall` `ink.secondary`) then a pressable (min height 44, 6% wash, `radius.sm`) holding the value in `headlineSmall` 24/28 · 700 with tabular figures + gap 8 + chevron 20 `ink.quaternary`; then support |
| `compact` face padding | start/end = inset; top/bottom 16 (`s4`); row: art (40, excluded from accessibility, centred on the text column), gap 12 (`s3`), content. No kicker, no header row |
| Action lane (side) | width 92/80; min height 44 and min width 44; padding horizontal 12 (`s3`) (or 4 when only that fits a word) and vertical 18 (`compact`: 12); background `surfaces.surface2` (`#F0F2F6` / `#26293D`); logical-start border 1 `hairlines.line` (the seam); content centered column: glyph, then gap 14 (`compact`: 8), then label |
| Lane glyph | `arrowRight` 24 (`s6`) in `ink.primary`; when busy a spinner (20 stroke 2, `ink.primary`) in a 24 box |
| Lane label | `label` 16/24 · 500, `ink.primary`, centered, may wrap on spaces |
| Footer lane | full width under the face; top border 1 seam; min height 64; vertical padding 12; horizontal padding is the face inset (18, or 14 when narrow); row: label (flexible), gap 14 (`compact`: 8), glyph; centered |
| Lane layout | side lane when it fits; face and lane are in one row with the lane stretched to the face's full height |

Lane becomes a footer when: the text scale is >= 2.0, or the widest single word of `cta` (at `label` size and current text scale) is wider than `laneWidth - 2 x inset - 1` for both inset 12 and inset 4. Otherwise it is a side lane with inset 12 if the word fits, else 4.

Density: the face padding values above are fixed (they do not vary with density); only the `padCard`/`padScreen`/`controlH` uses in the strip do.

## States

Strip:

| State | Change |
|---|---|
| Default | Tone styles above. |
| Value block pressed | 6% `ink.primary` wash over the block (clipped `radius.sm`), instant in, 120 ms ease-out out; selection haptic. |
| Action pressed / focused / disabled | As the button or text button. No `onPressed` or no `cta`: slot absent (no disabled control rendered). |
| `subLoading` | spinner after support. |

Ribbon card lane:

| State | Change |
|---|---|
| Default | `surfaces.surface2`. |
| Hover (pointer) | Pointer only: the pressable's tint, the control's content colour at `affordance.hoverMix` (4%) over its surface; a press replaces it. Cursor: pointer. |
| Pressed | blend by 8% (`pressMix`). No haptic, no scale. |
| Focused (keyboard) | 3 ring (`actionRowFocusRing`) in `ink.primary`, radius `radius.sm` (10), inset 5 from every lane edge (inside the lane). Activates on Enter/Space. |
| Busy | spinner glyph; no hover/press tint; not activatable; announced as disabled |
| No `cta` or (no `onPressed` and not busy) | no lane; the face fills the card |
| Error | support in `negative.color`, warning art, lane unchanged |

## Layout & behaviour
- `AuraActionRow.value` requires `kicker`, `value`, `detailSemanticLabel`, `onOpen`; `cta` is null by default (no action). `variant: compact` is not allowed for value rows (asserted). `condensed` requires `cta == null`.
- Text rows: `cta` defaults to `Run`; a blank/whitespace `kicker` is omitted with its gap.
- The action is shown only when `cta != null` and `onPressed != null` (or busy in the Ribbon card). Null `cta` removes the slot; it never renders a disabled button.
- Surfaces size to content; widths fill the parent. The Ribbon card layout depends on its width (narrow breakpoint 340, footer rule); don't place it in an intrinsic-size parent.
- Text wraps; title max 2 lines in the strip, unlimited in the card.
- RTL: all start/end paddings, borders (lane seam), the gradient direction and the support/spinner flip. Artwork is not mirrored.
- The whole row is not one tap target: the value block / lane / action are the controls.
- Lifecycle driving is the caller's: change `tone`, `title`/`sub`, `cta`, `actionStyle`, `busy`, `error` on the same widget (same identity) so it animates.

## Motion
| What | Duration | Curve |
|---|---|---|
| Surface fill / border / decoration changes (tone morph) | `durMedium` 220 ms | `decelerate` cubic-bezier(0, 0, 0.2, 1) |
| Icon disc color change | 220 ms | decelerate |
| Glyph, kicker, title, support text swap | cross-fade 220 ms in place (start-aligned stack) | default fade |
| Action slot appear/disappear/change | size 220 ms (aligned to the end, decelerate) + cross-fade 220 ms | |
| Ribbon art swap | cross-fade 220 ms | |
| Lane hover and press tint | as the shared pressable: hover eases in and out over `durFast` 120 ms, a press shows at once and eases out over 120 ms | `easeOut` |
| Press wash release (value block) | `durFast` 120 ms | `easeOut` cubic-bezier(0.2, 0.7, 0.2, 1) |

Reduced motion: all of the above are instant (duration 0); the support spinner in the Ribbon card is drawn still at 75%.

## Accessibility
- Strip text row: the content is one container labeled `kicker, title, sub` (blank parts skipped; joined with ", "); the action is a separate button with `actionSemanticLabel`, default `"<cta>, <title>"` (value rows: `"<cta>, <kicker>"`), and the `cta` alone when the second part is blank.
- Strip value row: the value block is a single button labeled `detailSemanticLabel` (required; say what opens, e.g. "Period total, 38 hours, view details"). Condensed: the middle column reads `kicker, sub` and the trailing value slot is the button.
- Ribbon text row: content is a container labeled `kicker, title, sub` (a `compact` row's undrawn kicker is still spoken). It is a live region while `busy` or `error`, so the transition is announced. The header (art + kicker) is excluded to avoid double reading. Ribbon value row: the value is a button labeled `detailSemanticLabel`, the header (with kicker) stays readable.
- Lane: a button, enabled only when not busy and `onPressed` set; label `actionSemanticLabel`, default as above (the `cta` alone when the second part is blank).
- Artwork is decorative and excluded from the accessibility tree.
- Tap targets: lane >= 44 x 44 (usually far larger); strip action 48; value block pressable has no minimum enforcement but is at least `controlH` / 44 tall.
- Keyboard: the lane is focusable with a visible 3 ring; the strip action follows the button/text button spec.
- Status color is never the only signal: error support text is negative color plus the warning art plus a live-region announcement.

## API

### `AuraActionRow(...)` (text headline)
| Name | Type | Default | Purpose |
|---|---|---|---|
| `title` | `String` | required | Headline. |
| `kicker` | `String?` | null | Lifecycle eyebrow; null/blank omits it. |
| `sub` | `String?` | null | Support line. |
| `subMaxLines` | `int?` | null | Visual line limit for `sub` (> 0). Null = natural wrapping in cards, 2 in strips. Semantics keep the full text. |
| `subLoading` | `bool` | `false` | Inline progress after `sub`. |
| `cta` | `String?` | `Run` | Action label; null removes the action. |
| `icon` | `AuraIconName?` | per tone | Leading glyph (settled always `check`). Also the card's fallback when `art` is null. |
| `art` | `AuraActionRowArt?` | null | Card artwork (Ribbon card/compact only). |
| `tone` | `AuraActionRowTone` | `brand` | `brand`, `settled`, `neutral`. |
| `actionStyle` | `AuraActionRowActionStyle` | `solid` | `solid`, `text` (strip only). |
| `variant` | `AuraActionRowVariant` | `fullBleed` | `fullBleed`, `card`, `compact`. |
| `actionSemanticLabel` | `String?` | `"<cta>, <title>"` | Spoken action label. |
| `onPressed` | `VoidCallback?` | null | Action callback; null hides the action. |
| `busy` | `bool` | `false` | Task in flight (card/compact): spinner lane, ignores taps. |
| `error` | `bool` | `false` | Last attempt failed (card/compact): negative support + warning art. |

### `AuraActionRow.value(...)`
Differences: `kicker`, `value`, `detailSemanticLabel`, `onOpen` are required; no `title`; `cta` defaults to null; adds `kickerDetail` (`String?`, second line under the kicker) and `condensed` (`bool`, default false: move the value into the trailing slot; needs no `cta`). `variant` may be `fullBleed` or `card` (not `compact`).

### Enums
`AuraActionRowTone { brand, settled, neutral }`, `AuraActionRowActionStyle { solid, text }`, `AuraActionRowVariant { fullBleed, card, compact }`, `AuraActionRowArt { calendar, chart, clock, document, delivery, expense }`.

## Content guidelines
- Kicker names the area or lifecycle ("Recommended", "Period total · Oct 27 - Nov 9"). Title states the proposition ("Increase your 401(k) by 1%"); on settling, rewrite it as the receipt ("Timecard approved"). Support is one sentence of consequence or detail.
- `cta` is a verb ("Run", "Review", "Open", "Approve"); busy `cta` is the present participle ("Approving"); error `cta` is "Try again".
- `card` where the kicker says which area the card is from (dashboard, home); `compact` where the page already names the subject (Time Off, Timecard, action sheets).
- Settled keeps the row visible as a receipt; offer the reverse as a text action ("Unapprove").

## Example
```dart
AuraActionRow.value(
  kicker: 'Period total',
  kickerDetail: 'Aug 10 – 23',
  value: '38:00',
  sub: 'Approved · You · today',
  cta: 'Unapprove',
  tone: AuraActionRowTone.settled,
  actionStyle: AuraActionRowActionStyle.text,
  detailSemanticLabel: 'Period total, 38 hours, view details',
  onOpen: openPeriod,
  onPressed: unapprove,
)

AuraActionRow(
  title: '79:00 Hours', kicker: 'Period total · Oct 27 – Nov 9', sub: 'Closed',
  cta: 'Review', icon: AuraIconName.chart, art: AuraActionRowArt.chart,
  variant: AuraActionRowVariant.card, onPressed: review,
)
```

## Artwork reference
Each scene is a stack of "paper" sheets drawn in order (first = back). Every sheet is a filled path (or a round-capped stroke where "Strip width" is given) with a lift `k` that drives its shadow (see below). Paths are in a 40 x 40 design box (SVG path syntax; y down). The whole scene is then placed in the 40 art slot by the listed `transform` (it centers the scene and scales it up until the farthest shadow/rim reach touches the box edge). Apply the transform to the paths and stroke widths; draw shadows in box units after the transform (not scaled by it). Scenes do not mirror in RTL and are decorative.

Paper shadow for a sheet of lift `k` (constants: 3 copies, copy offset per step (0.45, 0.75), spread 0.9, rim (-0.5, -0.6)): for i = 1..3 draw an unblurred copy of the sheet's outline shifted by `(0.45 k i, 0.75 k i)` in `charts.paper.shadow` (light `#121524` @ 7.06%; dark `#05070B` @ 16.08%), each copy grown by stroke `0.9 k i` and shown only outside the sheet's own outline (a strip's copy is the same stroke widened by `0.9 k i`); in dark mode also a rim copy of the sheet shifted `(-0.5, -0.6)` in `#FFFFFF` @ 16.08%, then the face on top. Sheets are the same drawing in both themes except `tile` (below).

Card roles (same in light and dark, cool palette): `paper` `#F8F9FB`; `pale` `#F0F2F6`; `ink` `#121524`; `slate` `#494F60`; `accent` `#334DC7`; `kraft` `#92A0E0`; `positive` `#026035`; `positiveSoft` `#DFF6EB`; `negative` `#820500`; `series3` `#006E7C`; `series4` `#A18558`; `series5` `#6848A8`; `tile` follows the theme (`surfaces.surface2`: `#F0F2F6` / `#26293D`). Scenes: `calendar`, `chart`, `check` (settled), `clock`, `delivery`, `document`, `error`, `expense`, `working` (busy).

**calendar** - transform: `translate(-2.89 -1.888) scale(1.1445)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `pale` | 0.5 | filled | `M8.8 9L32.2 9Q34 9 34 10.8L34 32.2Q34 34 32.2 34L8.8 34Q7 34 7 32.2L7 10.8Q7 9 8.8 9Z` |
| 2 | `pale` | 0.4 | filled | `M7.8 8L31.2 8Q33 8 33 9.8L33 31.2Q33 33 31.2 33L7.8 33Q6 33 6 31.2L6 9.8Q6 8 7.8 8Z` |
| 3 | `accent` | 0.25 | filled | `M10.2 25.5L28.3 25.5Q29 25.5 29 26.2L29 29.8Q29 30.5 28.3 30.5L10.2 30.5Q9.5 30.5 9.5 29.8L9.5 26.2Q9.5 25.5 10.2 25.5Z` |
| 4 | `paper` | 1 | filled | `M7.8 8L31.2 8Q33 8 33 9.8L33 31.2Q33 33 31.2 33L7.8 33Q6 33 6 31.2L6 9.8Q6 8 7.8 8ZM10.6 19L13.9 19Q14.5 19 14.5 19.6L14.5 22.2Q14.5 22.8 13.9 22.8L10.6 22.8Q10 22.8 10 22.2L10 19.6Q10 19 10.6 19ZM17.6 19L20.9 19Q21.5 19 21.5 19.6L21.5 22.2Q21.5 22.8 20.9 22.8L17.6 22.8Q17 22.8 17 22.2L17 19.6Q17 19 17.6 19ZM24.6 19L27.9 19Q28.5 19 28.5 19.6L28.5 22.2Q28.5 22.8 27.9 22.8L24.6 22.8Q24 22.8 24 22.2L24 19.6Q24 19 24.6 19ZM10.6 26L13.9 26Q14.5 26 14.5 26.6L14.5 29.2Q14.5 29.8 13.9 29.8L10.6 29.8Q10 29.8 10 29.2L10 26.6Q10 26 10.6 26ZM17.6 26L20.9 26Q21.5 26 21.5 26.6L21.5 29.2Q21.5 29.8 20.9 29.8L17.6 29.8Q17 29.8 17 29.2L17 26.6Q17 26 17.6 26ZM24.6 26L27.9 26Q28.5 26 28.5 26.6L28.5 29.2Q28.5 29.8 27.9 29.8L24.6 29.8Q24 29.8 24 29.2L24 26.6Q24 26 24.6 26Z` |
| 5 | `accent` | 0.6 | filled | `M7.5 8L31.5 8Q33 8 33 9.5L33 13.5Q33 15 31.5 15L7.5 15Q6 15 6 13.5L6 9.5Q6 8 7.5 8Z` |
| 6 | `pale` | 0.4 | 2.5 | `M12 5.5L12 10.5M27 5.5L27 10.5` |

**chart** - transform: `translate(-2.727 -2.727) scale(1.1364)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `tile` | 1 | filled | `M6 8.5Q6 6 8.5 6L31.5 6Q34 6 34 8.5L34 31.5Q34 34 31.5 34L8.5 34Q6 34 6 31.5Z` |
| 2 | `series3` | 0.45 | filled | `M9.25 16.2Q9.25 15 10.45 15L13.55 15Q14.75 15 14.75 16.2L14.75 29L9.25 29Z` |
| 3 | `series4` | 0.45 | filled | `M17.25 21.7Q17.25 20.5 18.45 20.5L21.55 20.5Q22.75 20.5 22.75 21.7L22.75 29L17.25 29Z` |
| 4 | `series5` | 0.45 | filled | `M25.25 11.7Q25.25 10.5 26.45 10.5L29.55 10.5Q30.75 10.5 30.75 11.7L30.75 29L25.25 29Z` |

**check** - transform: `translate(-4.096 -3.494) scale(1.2048)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `paper` | 1 | filled | `M7 19.5A13 13 0 1 0 33 19.5A13 13 0 1 0 7 19.5Z` |
| 2 | `positive` | 0.25 | filled | `M9 19.5A11 11 0 1 0 31 19.5A11 11 0 1 0 9 19.5ZM12.869 20.957Q12.59 20.67 12.873 20.387L14.413 18.847Q14.696 18.564 14.979 18.847L17.767 21.635Q18.05 21.918 18.326 21.629L24.482 15.187Q24.758 14.898 25.046 15.176L26.654 16.726Q26.942 17.004 26.665 17.293L18.327 25.997Q18.05 26.286 17.771 25.999Z` |

**clock** - transform: `translate(-3.392 -1.053) scale(1.1696)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `ink` | 1 | filled | `M6.5 18A13.5 13.5 0 1 0 33.5 18A13.5 13.5 0 1 0 6.5 18Z` |
| 2 | `paper` | 0.6 | filled | `M9.2 18A10.8 10.8 0 1 0 30.8 18A10.8 10.8 0 1 0 9.2 18Z` |
| 3 | `ink` | 0.3 | 2.3 | `M20 10.8L20 18L23.464 20` |

**delivery** - transform: `translate(-1.547 -1.547) scale(1.1050)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `pale` | 0.5 | filled | `M5 18L18 6Q20 4 22 6L34 18L34 33L5 33Z` |
| 2 | `pale` | 0.3 | filled | `M13.3 7L24.7 7Q26 7 26 8.3L26 24.7Q26 26 24.7 26L13.3 26Q12 26 12 24.7L12 8.3Q12 7 13.3 7Z` |
| 3 | `paper` | 0.8 | filled | `M13.3 7L24.7 7Q26 7 26 8.3L26 24.7Q26 26 24.7 26L13.3 26Q12 26 12 24.7L12 8.3Q12 7 13.3 7ZM15.5 11L22.5 11Q23 11 23 11.5L23 13.1Q23 13.6 22.5 13.6L15.5 13.6Q15 13.6 15 13.1L15 11.5Q15 11 15.5 11ZM15.5 16L22.5 16Q23 16 23 16.5L23 18.1Q23 18.6 22.5 18.6L15.5 18.6Q15 18.6 15 18.1L15 16.5Q15 16 15.5 16ZM15.5 21L19.5 21Q20 21 20 21.5L20 23.1Q20 23.6 19.5 23.6L15.5 23.6Q15 23.6 15 23.1L15 21.5Q15 21 15.5 21Z` |
| 4 | `paper` | 1 | filled | `M5 18L19 27Q20 27.7 21 27L34 18L34 32Q34 34 32 34L7 34Q5 34 5 32Z` |
| 5 | `paper` | 0.4 | filled | `M6 33L18 24Q20 22.5 22 24L33 33Z` |

**document** - transform: `translate(-1.253 -1.253) scale(1.1186)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `paper` | 0.4 | filled | `M17.7 4L30.3 4Q33 4 33 6.7L33 29.3Q33 32 30.3 32L17.7 32Q15 32 15 29.3L15 6.7Q15 4 17.7 4Z` |
| 2 | `slate` | 1 | filled | `M17.7 4L30.3 4Q33 4 33 6.7L33 29.3Q33 32 30.3 32L17.7 32Q15 32 15 29.3L15 6.7Q15 4 17.7 4ZM18.8 8.5L29.2 8.5Q30.3 8.5 30.3 9.6L30.3 27.4Q30.3 28.5 29.2 28.5L18.8 28.5Q17.7 28.5 17.7 27.4L17.7 9.6Q17.7 8.5 18.8 8.5Z` |
| 3 | `ink` | 0.06 | filled | `M21.8 5.6L26.2 5.6Q27 5.6 27 6.4L27 6.6Q27 7.4 26.2 7.4L21.8 7.4Q21 7.4 21 6.6L21 6.4Q21 5.6 21.8 5.6Z` |
| 4 | `pale` | 0.06 | filled | `M20.5 13L27.5 13Q28 13 28 13.5L28 15.3Q28 15.8 27.5 15.8L20.5 15.8Q20 15.8 20 15.3L20 13.5Q20 13 20.5 13ZM20.5 18L24.5 18Q25 18 25 18.5L25 20.3Q25 20.8 24.5 20.8L20.5 20.8Q20 20.8 20 20.3L20 18.5Q20 18 20.5 18Z` |
| 5 | `accent` | 0.25 | filled | `M20.6 24L27.4 24Q28 24 28 24.6L28 26.2Q28 26.8 27.4 26.8L20.6 26.8Q20 26.8 20 26.2L20 24.6Q20 24 20.6 24Z` |
| 6 | `pale` | 0.3 | filled | `M6.3 15L17.7 15Q19 15 19 16.3L19 32.7Q19 34 17.7 34L6.3 34Q5 34 5 32.7L5 16.3Q5 15 6.3 15Z` |
| 7 | `paper` | 0.8 | filled | `M6.3 15L17.7 15Q19 15 19 16.3L19 32.7Q19 34 17.7 34L6.3 34Q5 34 5 32.7L5 16.3Q5 15 6.3 15ZM8.5 19L15.5 19Q16 19 16 19.5L16 21.1Q16 21.6 15.5 21.6L8.5 21.6Q8 21.6 8 21.1L8 19.5Q8 19 8.5 19ZM8.5 24L15.5 24Q16 24 16 24.5L16 26.1Q16 26.6 15.5 26.6L8.5 26.6Q8 26.6 8 26.1L8 24.5Q8 24 8.5 24ZM8.5 29L12.5 29Q13 29 13 29.5L13 31.1Q13 31.6 12.5 31.6L8.5 31.6Q8 31.6 8 31.1L8 29.5Q8 29 8.5 29Z` |

**error** - transform: `translate(-3.273 -1.208) scale(1.1637)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `paper` | 0.4 | filled | `M19.1 5.7Q20 4.2 20.9 5.7L34.1 29.3Q35.3 31.5 32.8 31.5L7.2 31.5Q4.7 31.5 5.9 29.3Z` |
| 2 | `negative` | 1 | filled | `M19.1 5.7Q20 4.2 20.9 5.7L34.1 29.3Q35.3 31.5 32.8 31.5L7.2 31.5Q4.7 31.5 5.9 29.3ZM19.3 13L20.7 13Q21.5 13 21.5 13.8L21.5 20.2Q21.5 21 20.7 21L19.3 21Q18.5 21 18.5 20.2L18.5 13.8Q18.5 13 19.3 13ZM18.2 26A1.8 1.8 0 1 0 21.8 26A1.8 1.8 0 1 0 18.2 26Z` |

**expense** - transform: `translate(-2.674 -3.256) scale(1.1628)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `accent` | 0.6 | filled | `M5 14Q5 12 7 12L16 12L19 15L32 15Q34 15 34 17L34 31L5 31Z` |
| 2 | `pale` | 0.3 | filled | `M9 7L21 7Q22 7 22 8L22 26L18.5 24L15 26L11.5 24L8 26L8 8Q8 7 9 7Z` |
| 3 | `paper` | 0.8 | filled | `M9 7L21 7Q22 7 22 8L22 26L18.5 24L15 26L11.5 24L8 26L8 8Q8 7 9 7ZM11.5 11L18.5 11Q19 11 19 11.5L19 13.1Q19 13.6 18.5 13.6L11.5 13.6Q11 13.6 11 13.1L11 11.5Q11 11 11.5 11ZM11.5 16L18.5 16Q19 16 19 16.5L19 18.1Q19 18.6 18.5 18.6L11.5 18.6Q11 18.6 11 18.1L11 16.5Q11 16 11.5 16ZM11.5 21L15.5 21Q16 21 16 21.5L16 23.1Q16 23.6 15.5 23.6L11.5 23.6Q11 23.6 11 23.1L11 21.5Q11 21 11.5 21Z` |
| 4 | `pale` | 0.3 | filled | `M19 10L31 10Q32 10 32 11L32 29L28.5 27L25 29L21.5 27L18 29L18 11Q18 10 19 10Z` |
| 5 | `paper` | 0.8 | filled | `M19 10L31 10Q32 10 32 11L32 29L28.5 27L25 29L21.5 27L18 29L18 11Q18 10 19 10ZM21.5 14L28.5 14Q29 14 29 14.5L29 16.1Q29 16.6 28.5 16.6L21.5 16.6Q21 16.6 21 16.1L21 14.5Q21 14 21.5 14ZM21.5 19L28.5 19Q29 19 29 19.5L29 21.1Q29 21.6 28.5 21.6L21.5 21.6Q21 21.6 21 21.1L21 19.5Q21 19 21.5 19ZM21.5 24L25.5 24Q26 24 26 24.5L26 26.1Q26 26.6 25.5 26.6L21.5 26.6Q21 26.6 21 26.1L21 24.5Q21 24 21.5 24Z` |
| 6 | `kraft` | 1 | filled | `M5 22Q5 20 7 20L15 20L18 23L32 23Q34 23 34 25L34 33L7 33Q5 33 5 31Z` |

**working** - transform: `translate(-1.429 -1.429) scale(1.0989)`

| # | Card role | k | Strip width | Path (40 box) |
|---|---|---|---|---|
| 1 | `ink` | 0.4 | filled | `M8 19L31 19L35 28L4 28Z` |
| 2 | `pale` | 0.3 | filled | `M14.3 5L25.7 5Q27 5 27 6.3L27 22.7Q27 24 25.7 24L14.3 24Q13 24 13 22.7L13 6.3Q13 5 14.3 5Z` |
| 3 | `paper` | 0.8 | filled | `M14.3 5L25.7 5Q27 5 27 6.3L27 22.7Q27 24 25.7 24L14.3 24Q13 24 13 22.7L13 6.3Q13 5 14.3 5ZM16.5 9L23.5 9Q24 9 24 9.5L24 11.1Q24 11.6 23.5 11.6L16.5 11.6Q16 11.6 16 11.1L16 9.5Q16 9 16.5 9ZM16.5 14L23.5 14Q24 14 24 14.5L24 16.1Q24 16.6 23.5 16.6L16.5 16.6Q16 16.6 16 16.1L16 14.5Q16 14 16.5 14ZM16.5 19L20.5 19Q21 19 21 19.5L21 21.1Q21 21.6 20.5 21.6L16.5 21.6Q16 21.6 16 21.1L16 19.5Q16 19 16.5 19Z` |
| 4 | `slate` | 1 | filled | `M4 26L13 26L15 30L24 30L26 26L35 26L35 32Q35 34 33 34L6 34Q4 34 4 32Z` |

## Reconciliation notes
- An earlier description calls the strip's title a headline; it is `bodyStrong` 16/24 in the strip and `title` 20/24 in the card.
- The `busy`, `error`, `art` parameters only take effect in the Ribbon card/compact; strips ignore them.

## Related
- [banner.md](banner.md), [toast.md](toast.md)
- [../01-buttons/button.md](../01-buttons/button.md), [../01-buttons/text-button.md](../01-buttons/text-button.md)
- [../../foundations/color.md](../../foundations/color.md), [../../foundations/motion.md](../../foundations/motion.md), [../../foundations/radii-elevation-surfaces.md](../../foundations/radii-elevation-surfaces.md)
