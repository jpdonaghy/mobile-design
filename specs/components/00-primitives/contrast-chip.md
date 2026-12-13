---
id: contrast-chip
kind: primitive
family: primitives
name: "AuraContrastChip"
summary: "Colours for small things that float over any page. Dark by day, light at night."
status: built
size: S
logic: false
deps: []
---
# AuraContrastChip

> Colours for small things that float over any page. Dark by day, light at night.

| | |
|---|---|
| Category | Primitives |
| Tier | Internal colour recipe |

## Purpose
Colours for anything that floats over changing content and has to stand out, like the floating button. The chip is dark on a light page and light on a dark page. Its status colours come from the opposite theme, so they stay visible on it.

**Use when**
- Something floats over changing content and has to stand out.

## Contract
`auraContrastChip(theme)` returns an `AuraContrastColors`, also named `AuraContrastChip`, with the fields `fill`, `ink`, `positive`, `warning`, `muted`. The theme carries the set (`theme.colors.contrast`) and the function returns it. The table gives each field as if composed from `opposite` = the same palette, density, radius and card style with the **opposite brightness** to the current theme; the results are equal for every palette and brightness. Density, radius and card style do not change it.

| Field | Current theme light | Current theme dark |
|---|---|---|
| `fill` | `surfaces.inverse` | `ink.primary` |
| `ink` | `ink.onInverse` | `surfaces.paper` |
| `positive` | `opposite.positive.color` (dark theme's) | `opposite.positive.color` (light theme's) |
| `warning` | `opposite.warning.color` | `opposite.warning.color` |
| `muted` | `opposite.ink.secondary` ("an idle status") | `opposite.ink.secondary` |

## Specimen
The chip in the specimen is 56 high, with 16 at each side, like the floating button.

## Resolved values

| Field | `cool` light | `cool` dark | `black` light | `black` dark |
|---|---|---|---|---|
| `fill` | `#121524` | `#F0F2F6` | `#000000` | `#FFFFFF` |
| `ink` | `#FFFFFF` | `#13151D` | `#FFFFFF` | `#121212` |
| `positive` | `#8BD5AD` | `#026035` | `#8BD5AD` | `#026035` |
| `warning` | `#FFC17B` | `#772900` | `#FFC17B` | `#772900` |
| `muted` | `#DCDFE9` | `#26293D` | `#E5E5E5` | `#262626` |

(Light column = chip on a light page: charcoal chip with light status colours. Dark column = chip on a dark page: light chip with dark status colours.)

## Usage notes
- The FAB draws a border in `ink` at a reduced opacity plus the floating shadow; see [fab.md](../01-buttons/fab.md). Its label/icon uses `ink` (label role with tabular figures).
- A status shown on the chip takes `positive` for an active state, `warning` for a paused one and `muted` for an idle one.

## Used by
`AuraFab` ([../01-buttons/fab.md](../01-buttons/fab.md); `AuraFab.foregroundOf` returns `ink`).

## Related
- [../../foundations/color.md](../../foundations/color.md)
