---
id: color
kind: foundation
name: "Color"
summary: "Every color in the system, for both palettes, in light and dark."
status: spec
---
# Color

> Every color in the system, for both palettes, in light and dark.

## How to read this page

- A token is `group.field` (for example `brand.primary`). Components cite tokens, never hex.
- Four value columns: palette (`cool` default, `black`) x brightness (`light` default, `dark`). Components do not repeat per-palette values; they name the token.
- A value names a step of a ramp from "Primitive ramps": the ramp's name in camelCase, a dot and the step, such as `blue.500` or `coolNeutral.950`. Pure white and black are `white` and `black`. A `#RRGGBB` value is on no ramp yet.
- The chart data colours (`charts.emphasis`, `charts.categorical`, `charts.sequential`) are a palette of their own. They are not steps of a ramp: each holds its value and names no primitive.
- `#RRGGBB @ n%` or `blue.500 @ n%` is a color with alpha; alpha byte = round(n% x 255). Alpha colors composite over whatever sits beneath them.
- A palette sets the six `brand` fields and may override `surfaces`, `hairlines`, `ink`, `selection`, the five status groups, `priority`, `wayfinding` and chart paper/seam. Anything it leaves out comes from the shared substrate. `cool` and `black` override all of those; the chart data colors (`emphasis`, `categorical`, `sequential`), `rating`, `reaction` and `avatar` are the same in both palettes.
- Not palette-overridable (vary by brightness only): `rating`, `reaction`, `avatar`.
- Status colors stay status colors in every palette: a palette may retune them, never repurpose them as actions.
- Colors do not interpolate between palettes or brightnesses: on a theme change they snap at 50% of the transition (no muddy mid-blends).
- Gradient beds, paper cards and the contrast chip are derived sets, listed under "Derived sets".

Related: [theming](theming.md), [radii-elevation-surfaces](radii-elevation-surfaces.md), [interaction-and-accessibility](interaction-and-accessibility.md).

## Primitive ramps

These are the neutral ramps the palettes were cut from:

| Ramp step | cool neutral | black (true gray) | Where it lands |
|---|---|---|---|
| 50 | `#F8F9FB` | `#FAFAFA` | cool: `surfaces.paper` (light); black ramp start, not used as a token |
| 100 | `#F0F2F6` | - | cool: `brand.soft` (light), `brand.primary` (dark), `ink.primary` (dark) |
| 200 | `#DCDFE9` | - | cool: `hairlines.line` (light), `neutral.soft` (light), selected tint (light) |
| 300 | `#C1C5D0` | - | cool: `hairlines.lineStrong` (light), `neutral.color` (dark), `brand.press` (dark) |
| 700 | `#494F60` | - | cool: `neutral.color` (light), `ink.tertiary` (light) |
| 800 | `#393D50` | - | cool: `hairlines.line` (dark), `neutral.soft` (dark), selected tint (dark), `brand.press` (light) |
| 900 | `#26293D` | - | Cool light uses `brand.primary`, `ink.secondary`, `selection.indicator`, `selection.onContainer`, `selection.outline`, `selection.onRange`, `wayfinding.active` and `contrast.fill`. `selection.range` uses this step at 18.04%. Cool dark uses `brand.soft`, `surfaces.surface2` and `surfaces.inverse`. |
| 950 | `#121524` | `#000000` | Cool light uses `surfaces.inverse`, `surfaces.scrim`, `ink.primary` and `wayfinding.focus`. Cool dark uses `brand.ink`, `selection.onIndicator` and `wayfinding.onActive`. |

Other neutral values used by the palettes without a named step are listed in each group table below. Do not invent intermediate steps: use the semantic token.

The ramps in full, as the first token list gives them: the four hue ramps that the status, link and destructive colours were cut from, and the cool neutral with every step. They are the primitives: a colour token names a step of a ramp. The gallery's own dots may take their colours from here (decision `dot-colours`).

| Ramp | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Blue | `#F5F6FE` | `#EBEEFE` | `#CBD7FF` | `#A8BFFF` | `#5E7AEC` | `#334DC7` | `#2735AF` | `#20219E` | `#18098E` | `#0E0A68` | `#010035` |
| Red | `#FFF5F6` | `#FFE5E7` | `#FFC9CE` | `#FFABA6` | `#F2635D` | `#E24840` | `#D0271D` | `#AB0100` | `#820500` | `#5A0300` | `#340000` |
| Amber | `#FCF5EE` | `#FCECDB` | `#FEDDB7` | `#FFC17B` | `#E9A147` | `#D9851E` | `#B65700` | `#983F00` | `#772900` | `#601B00` | `#332319` |
| Green | `#F0F9F5` | `#DFF6EB` | `#B9E8D4` | `#8BD5AD` | `#4AB77F` | `#11995A` | `#007844` | `#026035` | `#004B29` | `#102A22` | `#001D0A` |
| Cool neutral | `#F8F9FB` | `#F0F2F6` | `#DCDFE9` | `#C1C5D0` | `#9AA1AD` | `#7B8290` | `#646A79` | `#494F60` | `#393D50` | `#26293D` | `#121524` |

Pure white and pure black belong to no ramp. A token names them `white` and `black`.

| Base | Value |
|---|---|
| White | `#FFFFFF` |
| Black | `#000000` |

## Contrast rules

- Text 4.5:1 (3:1 for large text); meaningful UI boundaries, controls, states and graphics 3:1, in every state and both palettes and both brightnesses (`BASE-contrast`, WCAG 1.4.3 / 1.4.11).
- Three inks draw text: `ink.primary`, `ink.secondary` and `negative.color`. Quiet text (second lines, captions, meta, help, kickers) draws `ink.secondary`; there is no quieter text ink. `ink.tertiary` and `ink.quaternary` carry icons and shapes, not text.
- The ink steps stay ordered strongest to weakest, and every step clears 4.5:1 on every opaque surface, soft bed and selection container, except `ink.quaternary` on cool dark `selection.container` (4.13:1); content on a selected container uses `selection.onContainer`.
- `ink.quaternary` is the lowest ink: chevrons, the unrated star, muted icons. For now it also draws placeholders and disabled content, which wait on their own decision; its 4.5:1 keeps them legible meanwhile. Disabled controls pair it with a state treatment (`surfaces.surface2` fill, `hairlines.line` border, no press feedback), not a fainter ink.
- `hairlines.lineControl` is the contrast-safe boundary for transparent interactive controls (3:1 on every surface).
- Text on `neutral.soft` uses `neutral.color` or a text ink; icons and shapes on it are no weaker than `ink.tertiary`.
- Color never carries status, selection, error, trend or urgency alone (`A11Y-color-not-only`): add text, icon, shape or an announcement.
- Every chart mark clears 3:1 against `charts.seam`; composition and donut segments paint that seam explicitly.

## Brand

Action colors. In `cool`, the action is a dark neutral by day. It uses neutral 900, one step lighter than primary text and keyboard focus at neutral 950. At night the action flips to neutral 100. Accent blue is reserved for `brand.accent` and wayfinding links. In `black` the action is black (white at night).

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `brand.primary` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Primary action fill (filled button, FAB). Never a routine accent; brand moments only |
| `brand.press` | `coolNeutral.800` | `coolNeutral.300` | `#3D3D3D` | `#D1D1D1` | Pressed state of `brand.primary` fills. In cool light, neutral 800 is one step lighter than the resting action. |
| `brand.soft` | `coolNeutral.100` | `coolNeutral.900` | `#E5E5E5` | `#262626` | Soft fill / chip and control background; keeps `hairlines.lineControl` at 3:1 on it |
| `brand.ink` | `coolNeutral.100` | `coolNeutral.950` | `white` | `black` | Foreground (label, glyph) drawn on `brand.primary` |
| `brand.accent` | `blue.500` | `blue.300` | `blue.500` | `blue.300` | Secondary brand: accent badges, paper-cut art accent, accent blue in both palettes; never a routine action |
| `brand.accentSoft` | `blue.100` | `#1C2440` | `blue.100` | `#1C2440` | Soft fill paired with `brand.accent` |

## Surfaces

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `surfaces.paper` | `coolNeutral.50` | `#13151D` | `#F7F7F7` | `#121212` | Primary app / screen background |
| `surfaces.canvas` | `coolNeutral.100` | `#191B24` | `#EDEDED` | `#171717` | One notch deeper than paper: the table's total row |
| `surfaces.surface` | `white` | `#1F222D` | `white` | `#1E1E1E` | Card surface |
| `surfaces.surface2` | `coolNeutral.100` | `coolNeutral.900` | `#F0F0F0` | `#262626` | Muted card, chip and neutral-control background; disabled control fill |
| `surfaces.inkFillPress` | `coolNeutral.800` | `coolNeutral.300` | `#3D3D3D` | `#D1D1D1` | Pressed fill for ink-filled surfaces (inverse button): the ink analogue of `brand.press`. A fill, never text |
| `surfaces.inverse` | `coolNeutral.950` | `coolNeutral.900` | `black` | `#262626` | Dark bed for surfaces that speak for the app rather than sit in its content plane (toast pill). Text and glyphs on it use `ink.onInverse` and the "on inverse" set below |
| `surfaces.scrim` | `coolNeutral.950` | `#0B0D14` | `black` | `black` | Dimming bed for modal barriers; always darker than `paper`. Applied at partial opacity (see overlay tokens) |

Reconciliation note: an earlier description says `surfaces.inverse` is "held constant across light and dark" and `surfaces.scrim` never inverts with brightness. The palette values do differ by brightness (see the table); the values win.

## Hairlines

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `hairlines.line` | `coolNeutral.200` | `coolNeutral.800` | `#D4D4D4` | `#404040` | Default 1px divider and card border |
| `hairlines.lineStrong` | `coolNeutral.300` | `coolNeutral.700` | `#A3A3A3` | `#525252` | Emphasized divider (heavier rules) |
| `hairlines.lineControl` | `coolNeutral.500` | `coolNeutral.400` | `#737373` | `#A3A3A3` | Solid, contrast-safe boundary of transparent interactive controls (3:1 on every surface) |
| `hairlines.grid` | `coolNeutral.950` @ 5.88% | `coolNeutral.100` @ 5.88% | `black` @ 5.88% | `white` @ 5.88% | Chart grid lines |

Reconciliation note: an earlier description has hairlines as translucent tints. In `cool` and `black` `line` and `lineStrong` are solid colors; only `grid` carries alpha. The values above win.

## Ink

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `ink.primary` | `coolNeutral.950` | `coolNeutral.100` | `black` | `white` | Primary text |
| `ink.secondary` | `coolNeutral.900` | `coolNeutral.200` | `#262626` | `#E5E5E5` | Quiet text, such as second lines, captions, meta, help and kickers. The one quiet text ink |
| `ink.tertiary` | `coolNeutral.700` | `coolNeutral.300` | `#404040` | `#D1D1D1` | Middle-weight icons and shapes; the slate card in paper art. Not text |
| `ink.quaternary` | `#54565A` | `coolNeutral.400` | `#525252` | `#A3A3A3` | Chevrons, the unrated star, muted icons; for now also placeholders and disabled content, which wait on their own decision. Lowest stop |
| `ink.onInverse` | `white` | `white` | `white` | `white` | Text and glyphs on `surfaces.inverse`; independent of the theme `ink.primary` because that inverts with brightness |

## Status

Each status group has `color` (vivid: text, icon, border) and `soft` (tint fill). Statuses are never action colors.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `positive.color` | `green.700` | `green.300` | `green.700` | `green.300` | Success, confirmed, completed |
| `positive.soft` | `green.100` | `green.900` | `green.100` | `green.900` | Tint bed for positive banners, badges, rows |
| `negative.color` | `red.800` | `red.300` | `red.800` | `red.300` | Error, danger text, failure |
| `negative.soft` | `red.100` | `#351B22` | `red.100` | `#351B22` | Tint bed for negative banners, badges, rows |
| `warning.color` | `amber.800` | `amber.300` | `amber.800` | `amber.300` | Caution, attention needed (text, icon, border) |
| `warning.soft` | `amber.100` | `amber.950` | `amber.100` | `amber.950` | Tint bed for warning banners, badges, rows |
| `info.color` | `blue.700` | `blue.300` | `blue.700` | `blue.300` | Informational, non-urgent messages |
| `info.soft` | `blue.100` | `#1C2440` | `blue.100` | `#1C2440` | Tint bed for info banners, badges, rows |
| `neutral.color` | `coolNeutral.700` | `coolNeutral.300` | `#404040` | `#D1D1D1` | Feedback with no judgment and page context (neutral banner, inline alert) |
| `neutral.soft` | `coolNeutral.200` | `coolNeutral.800` | `#E5E5E5` | `#404040` | Tint bed for neutral banners, badges |

## Priority and destructive

Scoped roles for compact priority-count badges and the destructive button. The critical set is the same hue family in every palette and is a brighter red than `negative.color` (which is for danger text).

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `priority.warningInk` | `amber.800` | `amber.300` | `amber.800` | `amber.300` | Count text on `warning.soft`; pair with a `warning.color` border |
| `priority.criticalFill` | `red.600` | `red.300` | `red.600` | `red.300` | Critical count bed; destructive button fill (also the destructive control focus ring) |
| `priority.criticalInk` | `white` | `black` | `white` | `black` | Text and glyphs on `criticalFill` and `criticalPress` |
| `priority.criticalPress` | `red.800` | `#FE9FA4` | `red.800` | `#FE9FA4` | `criticalFill` while pressed |

## Selection

Answer-selection states. Neutral and distinct from brand actions, keyboard focus, navigation, status, ratings and chart emphasis. Components read `selection`, never `brand`, even where values coincide.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `selection.indicator` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Compact solid proof that an answer is selected: endpoint, check, radio, active chip |
| `selection.onIndicator` | `coolNeutral.100` | `coolNeutral.950` | `white` | `black` | Glyph or text inside `indicator` |
| `selection.container` | `coolNeutral.200` | `coolNeutral.800` | `#F0F0F0` | `#262626` | Low-emphasis background for a larger selected answer region |
| `selection.onContainer` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Content inside `container` |
| `selection.outline` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Selected boundary when a solid fill would be too heavy |
| `selection.range` | `coolNeutral.900` @ 18.04% | `coolNeutral.100` @ 14.90% | `black` @ 18.04% | `white` @ 14.90% | Connected interval between selected endpoints |
| `selection.onRange` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Content over `range` |

## Wayfinding

Where a person is and where they can go: links, the keyboard focus ring, the active navigation destination and an on switch. `cool` separates wayfinding from the action color (accent blue links beside neutral buttons); `black` leaves it unset, so it equals `brand` (`link`=`brand.primary`, `linkPress`=`brand.press`, `focus`=`active`=`brand.primary`, `onActive`=`brand.ink`).

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `wayfinding.link` | `blue.500` | `blue.300` | `black` | `white` | Link text and text-button brand emphasis |
| `wayfinding.linkPress` | `blue.500` | `blue.300` | `#3D3D3D` | `#D1D1D1` | Pressed link |
| `wayfinding.focus` | `coolNeutral.950` | `coolNeutral.100` | `black` | `white` | Keyboard focus ring (a destructive control rings in `priority.criticalFill` instead) |
| `wayfinding.active` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | Selected nav destination; an on switch track |
| `wayfinding.onActive` | `coolNeutral.100` | `coolNeutral.950` | `white` | `black` | Thumb or glyph drawn on `active` |

## Progress

Marks of how far along something is that are neither the action colour nor a status.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `progress.stepComplete` | `coolNeutral.400` | `coolNeutral.600` | `#A3A3A3` | `#525252` | A complete step's segment in a step indicator: between the current step (`brand.primary`) and a step not started |

## Charts

The chart colours are a palette of their own, not derived from the ramps. Grouped by the relationship the chart expresses. Every mark clears 3:1 against `charts.seam`. Single-series charts draw in `charts.emphasis.primary`; the brand itself stays out of charts. Chart data colors are identical in `cool` and `black`.

### Emphasis

One selected or important mark against consistent context.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `charts.emphasis.primary` | `#6487E3` | `#A8BFFF` | `#6487E3` | `#A8BFFF` | Selected or emphasized mark |
| `charts.emphasis.context` | `#7D8597` | `#7E8596` | `#7D8597` | `#7E8596` | Resting peer marks |
| `charts.emphasis.empty` | `#858B9E` | `#767D93` | `#858B9E` | `#767D93` | Visible zero / no-record marks |

### Categorical

True peer categories: seven series (`.values` in order; charts with more items cycle). Series 1 is a lighter tint of the brand blue. Others: crimson, teal, sand, violet, vermilion, orchid. All pairs stay distinct (OKLab dE 15 typical vision, 8 under each color-vision deficiency) and each is at least dE 8 from the status colors.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `charts.categorical.series1` | `#6487E3` | `#A8BFFF` | `#6487E3` | `#A8BFFF` | Series 1 (also `emphasis.primary`) |
| `charts.categorical.series2` | `#98003D` | `#CB275F` | `#98003D` | `#CB275F` | Series 2 |
| `charts.categorical.series3` | `#006E7C` | `#007F8E` | `#006E7C` | `#007F8E` | Series 3 |
| `charts.categorical.series4` | `#A18558` | `#EFC78D` | `#A18558` | `#EFC78D` | Series 4 |
| `charts.categorical.series5` | `#6848A8` | `#997DEE` | `#6848A8` | `#997DEE` | Series 5 |
| `charts.categorical.series6` | `#FB4C15` | `#FD7400` | `#FB4C15` | `#FD7400` | Series 6 |
| `charts.categorical.series7` | `#CA6AA9` | `#ED81C7` | `#CA6AA9` | `#ED81C7` | Series 7 |

### Sequential

Ordered low-to-high magnitude within one indigo family.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `charts.sequential.low` | `#858B9E` | `#5B72BD` | `#858B9E` | `#5B72BD` | Step 1 of 5, low to high |
| `charts.sequential.lowMid` | `#74819F` | `#6B82CC` | `#74819F` | `#6B82CC` | Step 2 of 5, low to high |
| `charts.sequential.mid` | `#6072A0` | `#7E97E2` | `#6072A0` | `#7E97E2` | Step 3 of 5, low to high |
| `charts.sequential.highMid` | `#4A62A3` | `#96A9E5` | `#4A62A3` | `#96A9E5` | Step 4 of 5, low to high |
| `charts.sequential.high` | `#324FA5` | `#B0BEE8` | `#324FA5` | `#B0BEE8` | Step 5 of 5, low to high |

### Seam and paper

Charts are cut from paper: each mark is a sheet lifted over what is behind it (geometry and the k ladder in [radii-elevation-surfaces](radii-elevation-surfaces.md#paper-tokens)).

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `charts.seam` | `white` | `#1F222D` | `white` | `#1E1E1E` | Paper-colored gap between touching segments (composition bar, donut); the surface marks are checked against |
| `charts.paper.shadow` | `coolNeutral.950` @ 7.06% | `#05070B` @ 16.08% | `black` @ 7.06% | `black` @ 16.08% | One shadow copy: tinted ink with the copy opacity as alpha (three unblurred copies) |
| `charts.paper.rim` | `white` @ 0.00% | `white` @ 16.08% | `white` @ 0.00% | `white` @ 16.08% | Lit top-start edge of each sheet at night; transparent by day |
| `charts.paper.emptyShade` | `0.22` | `0.35` | `0.22` | `0.35` | Fraction a no-value record is shaded from its series toward the card (a printed stub) |

## Rating, reaction, avatar

Fixed colors: not palette-overridable, vary by brightness only.

| Token | cool light | cool dark | black light | black dark | Use |
|---|---|---|---|---|---|
| `rating.star` | `#CC730D` | `#E6B25D` | `#CC730D` | `#E6B25D` | Filled / rated star (3.49:1 on white light, passes 1.4.11). The unrated star uses `ink.quaternary` |
| `reaction.heart` | `#D21F4A` | `#FF6B8A` | `#D21F4A` | `#FF6B8A` | Social-reaction heart (impressions badge); never borrows `negative`. At least 4.56:1 light / 5.26:1 dark in both palettes, lowest on the badge bed (`surfaces.surface2`); 5.20:1 / 5.82:1 or more on the card (`surfaces.surface`) |

### Avatar hues

Seven soft tints of the chart hues, one per person so people stay distinguishable in lists. `fill` is the circle, `ink` the initials (at least 4.5:1 on the fill at every size; in dark the fill reaches about 2:1 against the surface). They carry no status meaning; initials are the identity cue. Hue for a key = hash of its UTF-16 code units (`h = (h*31 + unit) & 0xFFFFFFFF`, starting at 0) mod 7, indexed in the order below.

| Index hue | light fill / ink | dark fill / ink |
|---|---|---|
| 0 `avatar.indigo` | `#DCE0EB` / `#273E82` | `#3F4B6E` / `#B0BDE4` |
| 1 `avatar.violet` | `#EFECF8` / `#6F6297` | `#4C4D5D` / `#D8C9FF` |
| 2 `avatar.blueTeal` | `#DBE2E3` / `#1F4851` | `#325159` / `#A3C4C8` |
| 3 `avatar.berry` | `#F7EAEF` / `#935771` | `#534A56` / `#FCBEDC` |
| 4 `avatar.rose` | `#E8DDE2` / `#6E2A4B` | `#634453` / `#D7B6C3` |
| 5 `avatar.gold` | `#F3EDDB` / `#806618` | `#525043` / `#F3D86B` |
| 6 `avatar.slate` | `#DFE1E4` / `#394355` | `#474C58` / `#B9BDC7` |

Avatar values are identical in `cool` and `black`.

## Derived sets

### On inverse (toast content)

Content colors on the always-dark `surfaces.inverse` bed. Identical in light and dark: text is `ink.onInverse`; tone glyphs come from the **dark** composition of the same palette because light-mode tone values are near-invisible on the bed.

| Role | cool | black | Source |
|---|---|---|---|
| `onInverse.inkPrimary` | `white` | `white` | `ink.onInverse` |
| `onInverse.inkSecondary` | `coolNeutral.200` | `#E5E5E5` | dark `ink.secondary` |
| `onInverse.info` | `blue.300` | `blue.300` | dark `info.color` |
| `onInverse.positive` | `green.300` | `green.300` | dark `positive.color` |
| `onInverse.warning` | `amber.300` | `amber.300` | dark `warning.color` |
| `onInverse.negative` | `red.300` | `red.300` | dark `negative.color` |
| `onInverse.brand` | `coolNeutral.100` | `white` | dark `brand.primary` |

### Contrast chip

A chip that contrasts with its page (the FAB): charcoal fill by day, light at night. Status colors come from the opposite brightness composition of the same palette so they stay visible on it.

| Role | cool light | cool dark | black light | black dark | Source |
|---|---|---|---|---|---|
| `contrast.fill` | `coolNeutral.900` | `coolNeutral.100` | `black` | `white` | `brand.primary` by day, `ink.primary` at night |
| `contrast.ink` | `white` | `#13151D` | `white` | `#121212` | light: `ink.onInverse`; dark: `surfaces.paper` |
| `contrast.positive` | `green.300` | `green.700` | `green.300` | `green.700` | `positive.color` of the opposite brightness |
| `contrast.warning` | `amber.300` | `amber.800` | `amber.300` | `amber.800` | `warning.color` of the opposite brightness |
| `contrast.muted` | `coolNeutral.200` | `coolNeutral.900` | `#E5E5E5` | `#262626` | idle status: `ink.secondary` of the opposite brightness |

### Paper cards

The cards a paper-cut drawing is cut from: the palette's **light** tokens, identical in both brightnesses (a card keeps its color at night; only the ground, shadow and rim change). Only drawings of charts use `series*` cards.

| Card | cool | black | Source |
|---|---|---|---|
| `paperCards.white` | `coolNeutral.50` | `#F7F7F7` | `surfaces.paper`: the main white card |
| `paperCards.pale` | `coolNeutral.100` | `#F0F0F0` | `surfaces.surface2`: sheet behind, inner pages, light fields |
| `paperCards.ink` | `coolNeutral.950` | `black` | `ink.primary`: clock frame, darkest marks |
| `paperCards.slate` | `coolNeutral.700` | `#404040` | `ink.tertiary`: clips, frames, bars |
| `paperCards.accent` | `blue.500` | `blue.500` | `brand.accent`: accent in place of primary (calendar header) |
| `paperCards.kraft` | `#92A0E0` | `#919FDE` | `brand.accent` 52% mixed over `surfaces.paper`: card stock, folders |
| `paperCards.positive` | `green.700` | `green.700` | `positive.color`: the check disc |
| `paperCards.positiveSoft` | `green.100` | `green.100` | `positive.soft`: soft green field |
| `paperCards.negative` | `red.800` | `red.800` | `negative.color`: a warning stamp |
| `paperCards.series3` | `#006E7C` | `#006E7C` | `charts.categorical.series3` (light), chart drawings only |
| `paperCards.series4` | `#A18558` | `#A18558` | `charts.categorical.series4` (light) |
| `paperCards.series5` | `#6848A8` | `#6848A8` | `charts.categorical.series5` (light) |

### Ambient gradient

The ambient insight bed (slim marquee): a gradient mixed from the **light** composition of the palette, so it is the same in light and dark. Angle 155.0 degrees in CSS terms (clockwise from "to top"), from `tone` to `fade`; `deep` is the chip on the bed.

| Stop | cool | black | Recipe |
|---|---|---|---|
| `ambient.tone` | `#016977` | `#006775` | 94% of the way from `surfaces.inverse` to `charts.categorical.series3` (light values) |
| `ambient.fade` | `#09404F` | `#00363D` | `tone` mixed 1/2.08 of the way toward `surfaces.inverse` (the gradient reaches the inverse at 208% of the line, so only the first half of the blend shows) |
| `ambient.deep` | `#094351` | `#003940` | 55% of the way from `surfaces.inverse` to `tone` |

Linear interpolation per channel in sRGB, rounded to 8 bits.

## Computed contrast (reference)

WCAG 2.x ratios computed from the values above (alpha colors excluded). Foreground / background.

| Palette | ink.primary / surface | ink.secondary / surface | ink.tertiary / surface | ink.quaternary / surface | ink.quaternary / canvas | lineControl / surface | brand.ink / brand.primary | criticalInk / criticalFill | positive / soft | negative / soft | warning / soft | info / soft |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cool light | 18.13 | 14.32 | 8.17 | 7.35 | 6.56 | 3.86 | 12.77 | 5.26 | 6.79 | 8.94 | 8.64 | 10.26 |
| cool dark | 14.14 | 11.91 | 9.18 | 6.09 | 6.60 | 6.09 | 16.17 | 11.63 | 8.88 | 8.73 | 9.44 | 8.40 |
| black light | 21.00 | 15.13 | 10.37 | 7.81 | 6.67 | 4.74 | 21.00 | 5.26 | 6.79 | 8.94 | 8.64 | 10.26 |
| black dark | 16.67 | 13.23 | 10.92 | 6.61 | 7.11 | 6.61 | 21.00 | 11.63 | 8.88 | 8.73 | 9.44 | 8.40 |

## Appendix: CSS custom properties (gallery export)

`site/styles/aura-tokens.css` is generated by `tools/tokens.mjs` from these tables, so its values equal them. It carries every colour token in both palettes and both brightnesses, `wayfinding` and the derived sets included (the ambient gradient as its three stops). Each axis is an attribute that works on `:root` or on any element (`data-palette`, `data-theme`, `data-density`, `data-radius`, `data-card`) and follows the nearest element that sets it, independently of the others: a `data-theme='dark'` section inside a `data-palette='black'` page is black dark. A property is `--aura-` plus the token path in kebab case; the table lists the main groups, and the generator checks each row against that rule.

| CSS property | Token |
|---|---|
| `--aura-brand-primary` | `brand.primary` |
| `--aura-brand-press` | `brand.press` |
| `--aura-brand-soft` | `brand.soft` |
| `--aura-brand-ink` | `brand.ink` |
| `--aura-brand-accent` | `brand.accent` |
| `--aura-brand-accent-soft` | `brand.accentSoft` |
| `--aura-surfaces-paper` | `surfaces.paper` |
| `--aura-surfaces-canvas` | `surfaces.canvas` |
| `--aura-surfaces-surface` | `surfaces.surface` |
| `--aura-surfaces-surface2` | `surfaces.surface2` |
| `--aura-surfaces-ink-fill-press` | `surfaces.inkFillPress` |
| `--aura-surfaces-inverse` | `surfaces.inverse` |
| `--aura-surfaces-scrim` | `surfaces.scrim` |
| `--aura-hairlines-line` | `hairlines.line` |
| `--aura-hairlines-line-strong` | `hairlines.lineStrong` |
| `--aura-hairlines-line-control` | `hairlines.lineControl` |
| `--aura-hairlines-grid` | `hairlines.grid` |
| `--aura-ink-primary` | `ink.primary` |
| `--aura-ink-secondary` | `ink.secondary` |
| `--aura-ink-tertiary` | `ink.tertiary` |
| `--aura-ink-quaternary` | `ink.quaternary` |
| `--aura-ink-on-inverse` | `ink.onInverse` |
| `--aura-positive-color` | `positive.color` |
| `--aura-positive-soft` | `positive.soft` |
| `--aura-negative-color` | `negative.color` |
| `--aura-negative-soft` | `negative.soft` |
| `--aura-warning-color` | `warning.color` |
| `--aura-warning-soft` | `warning.soft` |
| `--aura-info-color` | `info.color` |
| `--aura-info-soft` | `info.soft` |
| `--aura-neutral-color` | `neutral.color` |
| `--aura-neutral-soft` | `neutral.soft` |
| `--aura-priority-warning-ink` | `priority.warningInk` |
| `--aura-priority-critical-fill` | `priority.criticalFill` |
| `--aura-priority-critical-ink` | `priority.criticalInk` |
| `--aura-priority-critical-press` | `priority.criticalPress` |
| `--aura-selection-indicator` | `selection.indicator` |
| `--aura-selection-on-indicator` | `selection.onIndicator` |
| `--aura-selection-container` | `selection.container` |
| `--aura-selection-on-container` | `selection.onContainer` |
| `--aura-selection-outline` | `selection.outline` |
| `--aura-selection-range` | `selection.range` |
| `--aura-selection-on-range` | `selection.onRange` |
| `--aura-charts-emphasis-primary` | `charts.emphasis.primary` |
| `--aura-charts-emphasis-context` | `charts.emphasis.context` |
| `--aura-charts-emphasis-empty` | `charts.emphasis.empty` |
| `--aura-charts-categorical-series1` | `charts.categorical.series1` |
| `--aura-charts-categorical-series2` | `charts.categorical.series2` |
| `--aura-charts-categorical-series3` | `charts.categorical.series3` |
| `--aura-charts-categorical-series4` | `charts.categorical.series4` |
| `--aura-charts-categorical-series5` | `charts.categorical.series5` |
| `--aura-charts-categorical-series6` | `charts.categorical.series6` |
| `--aura-charts-categorical-series7` | `charts.categorical.series7` |
| `--aura-charts-sequential-low` | `charts.sequential.low` |
| `--aura-charts-sequential-low-mid` | `charts.sequential.lowMid` |
| `--aura-charts-sequential-mid` | `charts.sequential.mid` |
| `--aura-charts-sequential-high-mid` | `charts.sequential.highMid` |
| `--aura-charts-sequential-high` | `charts.sequential.high` |
| `--aura-charts-seam` | `charts.seam` |
| `--aura-charts-paper-shadow` | `charts.paper.shadow` |
| `--aura-charts-paper-rim` | `charts.paper.rim` |
| `--aura-rating-star` | `rating.star` |
| `--aura-reaction-heart` | `reaction.heart` |
| `--aura-avatar-indigo-fill` | `avatar.indigo.fill` |
| `--aura-avatar-indigo-ink` | `avatar.indigo.ink` |
| `--aura-avatar-violet-fill` | `avatar.violet.fill` |
| `--aura-avatar-violet-ink` | `avatar.violet.ink` |
| `--aura-avatar-blue-teal-fill` | `avatar.blueTeal.fill` |
| `--aura-avatar-blue-teal-ink` | `avatar.blueTeal.ink` |
| `--aura-avatar-berry-fill` | `avatar.berry.fill` |
| `--aura-avatar-berry-ink` | `avatar.berry.ink` |
| `--aura-avatar-rose-fill` | `avatar.rose.fill` |
| `--aura-avatar-rose-ink` | `avatar.rose.ink` |
| `--aura-avatar-gold-fill` | `avatar.gold.fill` |
| `--aura-avatar-gold-ink` | `avatar.gold.ink` |
| `--aura-avatar-slate-fill` | `avatar.slate.fill` |
| `--aura-avatar-slate-ink` | `avatar.slate.ink` |

The other tokens follow the same rule, for example `--aura-wayfinding-focus`, `--aura-on-inverse-brand`, `--aura-paper-cards-pale`, `--aura-ambient-tone`. There are no flat `--aura-charts-series*` aliases: use the categorical properties.

## Reconciliation notes
- The owner set cool neutral 100 to `#F0F2F6` (decision `neutral-100`). Cool light uses neutral 900 for the primary action, selection, active states and the contrast chip fill. Primary text and keyboard focus stay at neutral 950.
- `wayfinding` values: cool explicit; black derives from `brand`.
- Derived sets (`onInverse`, `contrast`, `paperCards`, `ambientGradient`) are computed from the composed palette, per the rules in their tables.
