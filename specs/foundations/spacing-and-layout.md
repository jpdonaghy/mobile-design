---
id: spacing-and-layout
kind: foundation
name: "Spacing and layout"
summary: "The spacing steps, the sizes that change with density, and every named gap in the system."
status: spec
---
# Spacing and layout

> The spacing steps, the sizes that change with density, and every named gap in the system.

Related: [composition-and-containment](composition-and-containment.md) (how these combine: nesting, insets, rhythm), [radii-elevation-surfaces](radii-elevation-surfaces.md), [typography](typography.md), [interaction-and-accessibility](interaction-and-accessibility.md) (tap targets).

Units are logical pixels (px / dp / pt equivalents). Defaults used by component specs: density `comfortable`.

## Static ladder

Constant across densities. Components that read the ladder are density-agnostic; only the density metrics below flex.

| Token | Value | Notes (where code names the step) |
|---|---:|---|
| `s1` | 4 | General-purpose step; also the focus-ring half-width base (ring = s1 / 2 = 2) and compact section-footer inset |
| `s2` | 8 | General-purpose step; section-footer gap after rule |
| `s3` | 12 | General-purpose step; action-row body top, lane inline padding |
| `s4` | 16 | General-purpose step; Assistant panel travel distance |
| `s5` | 20 | General-purpose step; action-row header top |
| `s6` | 24 | General-purpose step; dialog screen margin (dialog width = min(dialogMaxWidth, screen - 2 x s6)); action-row lane glyph |
| `s7` | 32 | General-purpose step; logo height |
| `s8` | 40 | General-purpose step; action-row art size |
| `s9` | 56 | Largest step; donut diameter = 4 x s9 |

Rule: never approximate a named metric with the nearest ladder step. Several constants intentionally sit between stops (3, 5, 7, 9, 10, 14, 18, 22 ...) and must be used as named.

## Density metrics

Five metrics vary with the `density` axis (default `comfortable`). Read as `spacing.<name>`.

| Token | compact | comfortable (default) | spacious | Meaning |
|---|---:|---:|---:|---|
| `padCard` | 14 | 20 | 24 | Inner padding of cards |
| `padScreen` | 16 | 20 | 24 | Horizontal inset of a screen / page content from the screen edge |
| `gapList` | 8 | 12 | 16 | Gap between items in a list or stack of cards |
| `rowH` | 48 | 56 | 64 | Minimum outer height of a row (a row may grow for wrapped text) |
| `controlH` | 40 | 48 | 52 | Height of a control (button, input, select) |

The meaning column summarises the metric; each component spec states exactly where it applies. Density-fixed components (switch, segmented control, action menu, guide progress, composition bar, list-row geometry, page indicator, dot scale) keep their geometry in every density.

## Named component constants

Fixed across densities. `Definition` shows the formula when the value is derived from other tokens.

### BinaryChoice

> BinaryChoice follows the reference's 3px sliding-thumb inset.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `binaryChoiceInset` | 3 |  | Sliding thumb inset inside `AuraBinaryChoice` |

### SegmentedControl

> SegmentedControl geometry is immutable across density axes.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `segmentedControlTrackHeight` | 44 |  | SegmentedControl visual track height |
| `segmentedControlInset` | 3 |  | Equal inset around the SegmentedControl thumb |
| `segmentedControlThumbBorder` | 1 |  | SegmentedControl thumb hairline width |

### Tabs

> Tabs geometry is fixed across density modes; only the screen gutter follows density.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `tabsBarThickness` | 3 |  | Height of the line under the chosen tab, and the radius of its top corners |

### Switch

> Switch geometry follows the reference.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `switchTrackWidth` | 42 |  | Immediate-setting switch track width |
| `switchTrackHeight` | 25 |  | Immediate-setting switch track height |
| `switchThumb` | 19 |  | Immediate-setting switch thumb extent |
| `switchInset` | 2 |  | Switch thumb inset inside the outlined track |

### ActionMenu

> ActionMenu geometry is immutable across density axes.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `actionMenuWidth` | 248 |  |  |
| `actionMenuRowInset` | 7 |  |  |

### Confirm dialog

> AuraConfirmDialog's widest container: min(dialogMaxWidth, screen − 2·s6).

| Token | Value | Definition | Use |
|---|---:|---|---|
| `dialogMaxWidth` | 312 |  |  |

### Badge

> Badge component metrics. These intentionally sit between the general spacing stops and must not be approximated at call sites.

> Dot metrics for `AuraBadgeSize.md`, used where a dot has to carry across a busy surface rather than annotate a label it already sits beside.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `badgePadSmY` | 3 |  |  |
| `badgePadMdY` | 5 |  |  |
| `badgeDot` | 6 |  |  |
| `badgeGap` | 5 |  |  |
| `badgePadMdX` | 10 |  |  |
| `badgePadLgX` | 12 |  |  |
| `badgePadLgY` | 7 |  |  |
| `badgePulseExtent` | 12 |  |  |
| `badgeDotLarge` | 8 |  |  |
| `badgePulseExtentLarge` | 16 |  |  |

### Guide progress and rail

> Guide progress geometry is immutable across density axes.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `guideProgressWidth` | 96 |  | Fixed Guide progress-track width beside the localized step label |
| `guideProgressHeight` | 6 |  | Guide progress-track thickness |
| `guideRailRowMinHeight` | 36 |  |  |
| `guideRailDot` | 7 |  |  |
| `guideRailLineWidth` | 1 |  |  |

### ProgressBar

> ProgressBar track geometry is immutable across density axes. Independent of guideProgressHeight (6px) by intent — a linear determinate/indeterminate progress bar owns its own semantic height tokens. Three heights: thin for rows and cards, the default for screens, thick for a headline read.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `progressBarTrackThin` | 4 |  | Thin track |
| `progressBarTrackHeight` | 8 |  | Default track |
| `progressBarTrackThick` | 12 |  | Thick track |
| `progressBarLabelGap` | 6 |  | Between the bar's words and its track |
| `progressBarTipGap` | 2 |  | Between the percent over the fill's end and the track |

### Spinner

> A spinner on its own comes in two sizes. Inside a control, the control's spec states the size and stroke.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `spinnerSm` | 20 |  | Beside a line of words |
| `spinnerMd` | 32 |  | For a region |
| `spinnerStrokeSm` | 2.5 |  | Stroke at `spinnerSm` |
| `spinnerStrokeMd` | 3 |  | Stroke at `spinnerMd` |

### CompositionBar

> CompositionBar geometry is immutable across density axes.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `compositionTrackHeight` | 10 |  | CompositionBar track thickness |
| `compositionSeam` | 2 |  | Paper seam between CompositionBar segments |
| `compositionTrackInset` | 2 |  | Air above the CompositionBar track |
| `compositionTrackToRows` | 14 |  | Gap from the track to its first value row |
| `compositionDot` | 7 |  | CompositionBar row-key dot |
| `compositionRowGap` | 10 |  | Gap from row-key dot to label |
| `compositionRowMinHeight` | 36 |  | Minimum value-row height |
| `compositionEmphasisGap` | 6 |  | Gap before the emphasized total rule |

### Action-row card (Ribbon)

> AuraActionRow card (Ribbon) geometry: a face plus a trailing action lane. The lane narrows when the card's own width is at or below the threshold, and becomes a footer at large text.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `actionRowLaneWidth` | 92 |  |  |
| `actionRowLaneWidthNarrow` | 80 |  |  |
| `actionRowNarrowCardWidth` | 340 |  |  |
| `actionRowInset` | 18 |  |  |
| `actionRowInsetNarrow` | 14 |  |  |
| `actionRowHeaderTop` | 20 | `s5` |  |
| `actionRowBodyTop` | 12 | `s3` |  |
| `actionRowBodyBottom` | 22 |  |  |
| `actionRowArt` | 40 | `s8` |  |
| `actionRowArtGap` | 10 |  |  |
| `actionRowSupportGap` | 6 |  |  |
| `actionRowLaneGlyph` | 24 | `s6` |  |
| `actionRowLaneGap` | 14 |  |  |
| `actionRowLanePadBlock` | 18 |  |  |
| `actionRowLanePadInline` | 12 | `s3` |  |
| `actionRowFooterMinHeight` | 64 |  |  |
| `actionRowFooterTextScale` | 2 |  |  |

### Large-text and card-rail limits

> At or past this text scale (measured on the body role) a card rail switches to its large-text layout: the tall rail shows one whole card, not two, and a wide card stacks its logo above its text. Between iOS's largest standard size (~135%) and its first accessibility size (~165%).

> At or past this text scale a list or definition row stacks: the value, trailing content or control moves under the label, as iOS rows do at accessibility sizes, so it never squeezes the label or overflows the row. Same threshold as the card rail's large-text layout.

> The widest a card gets before a card rail shows another card instead (tablets, landscape). Above every phone's natural card width.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `cardRailLargeTextScale` | 1.5 |  |  |
| `rowStackTextScale` | 1.5 |  |  |
| `cardRailTallMaxWidth` | 240 |  |  |
| `cardRailWideMaxWidth` | 480 |  |  |

### Logo slots

> AuraLogo slots: one height so marks align across cards; a top slot holds a wordmark up to 3:1, a leading slot a fixed width so the text beside it starts at the same x on every card.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `logoHeight` | 32 | `s7` |  |
| `logoTopMaxWidth` | 96 |  |  |
| `logoLeadingWidth` | 88 |  |  |

### Action-row focus ring

| Token | Value | Definition | Use |
|---|---:|---|---|
| `actionRowFocusRing` | 3 |  |  |
| `actionRowFocusInset` | 5 |  |  |

### Compact action-row card

> Compact card: art, text, and lane share one row.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `actionRowCompactBlock` | 16 | `s4` |  |
| `actionRowCompactArtGap` | 12 | `s3` |  |
| `actionRowCompactLaneGap` | 8 | `s2` |  |
| `actionRowCompactLanePadBlock` | 12 | `s3` |  |

### Donut

| Token | Value | Definition | Use |
|---|---:|---|---|
| `donutDiameter` | 224 | `s9 * 4` | Default `AuraDonut` diameter |
| `donutThickness` | 28 | `s6 + s1` | Default `AuraDonut` ring thickness |
| `donutSelectionLift` | 4 | `s1` | Outward selected-slice travel |
| `donutTextScaleGrowth` | 56 | `s9` | Extra donut diameter per text-scale step above 1.0 |

### Section footer

| Token | Value | Definition | Use |
|---|---:|---|---|
| `sectionFooterBeforeRule` | 6 | `compositionEmphasisGap` | Gap from module body to its footer rule; matches the emphasized-total rule rhythm |
| `sectionFooterAfterRule` | 8 | `s2` | Gap from the footer rule to its action target |
| `sectionFooterBottomInset` | 4 | `s1` | Compact breathing room below the footer action target |

### ListRow

> ListRow geometry is fixed across density modes; rowH remains the minimum outer target while the content may grow for wrapped text.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `listRowVerticalInset` | 10 |  | Vertical content inset inside `AuraListRow`'s density-aware minimum row height |
| `listRowWell` | 40 |  | ListRow leading icon/SVG tile or image extent |
| `listRowIcon` | 18 |  | Glyph size inside a ListRow tile |
| `listRowLineGap` | 1 |  | Gap between ListRow text lines |
| `listRowAccentWidth` | 3 |  | Current-row leading accent |

### Page indicator

> Paging controls share the standard 48dp affordance target but keep their visual geometry fixed across density modes.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `pageIndicatorMarkExtent` | 9 |  | Inactive page mark width/height and active page mark height |
| `pageIndicatorActiveMarkWidth` | 27 |  | Current-page pill width |
| `pageIndicatorVisualMargin` | 5 |  | Directional visual margin on each side of a page mark |

### DotScale

> DotScale geometry follows the reference.

| Token | Value | Definition | Use |
|---|---:|---|---|
| `dotScaleLabelWidth` | 78 |  | DotScale leading-label column |
| `dotScaleValueWidth` | 62 |  | DotScale exact-value column |
| `dotScaleRowMinHeight` | 40 |  | DotScale row minimum height |
| `dotScaleAxisHeight` | 14 |  | DotScale axis-label region |
| `dotScaleDot` | 9 |  | DotScale data mark diameter |
| `dotScaleLineWidth` | 1 |  | DotScale grid and zero-line width |

## Layout ratios

| Token | Value | Meaning |
|---|---:|---|
| `definitionRowValueMaxWidthFraction` | 0.7 | Share of a definition row a value may occupy before it is capped; the term keeps majority weight |
| Side-panel reveal width | 0.84 | See [radii-elevation-surfaces](radii-elevation-surfaces.md#overlay-and-scrim-tokens) |

Text-scale thresholds (`cardRailLargeTextScale`, `rowStackTextScale`, `actionRowFooterTextScale`) are in the groups above; behaviour is in [typography](typography.md#text-scaling).

## Appendix: CSS custom properties (gallery export)

`aura-tokens.css` exports these spacing tokens (all equal to the values above; the density metrics and the other component constants are not exported):

| CSS property | Token | Value |
|---|---|---:|
| `--aura-space-s1` | `s1` | 4px |
| `--aura-space-s2` | `s2` | 8px |
| `--aura-space-s3` | `s3` | 12px |
| `--aura-space-s4` | `s4` | 16px |
| `--aura-space-s5` | `s5` | 20px |
| `--aura-space-s6` | `s6` | 24px |
| `--aura-space-s7` | `s7` | 32px |
| `--aura-space-s8` | `s8` | 40px |
| `--aura-space-s9` | `s9` | 56px |
| `--aura-space-binary-choice-inset` | `binaryChoiceInset` | 3px |
| `--aura-space-switch-track-width` | `switchTrackWidth` | 42px |
| `--aura-space-switch-track-height` | `switchTrackHeight` | 25px |
| `--aura-space-switch-thumb` | `switchThumb` | 19px |
| `--aura-space-switch-inset` | `switchInset` | 2px |
| `--aura-space-action-menu-width` | `actionMenuWidth` | 248px |
| `--aura-space-action-menu-row-inset` | `actionMenuRowInset` | 7px |
| `--aura-space-dialog-max-width` | `dialogMaxWidth` | 312px |
| `--aura-space-page-indicator-mark-extent` | `pageIndicatorMarkExtent` | 9px |
| `--aura-space-page-indicator-active-mark-width` | `pageIndicatorActiveMarkWidth` | 27px |
| `--aura-space-page-indicator-visual-margin` | `pageIndicatorVisualMargin` | 5px |
| `--aura-space-donut-diameter` | `donutDiameter` | 224px |
| `--aura-space-donut-thickness` | `donutThickness` | 28px |
| `--aura-space-donut-selection-lift` | `donutSelectionLift` | 4px |
| `--aura-space-donut-text-scale-growth` | `donutTextScaleGrowth` | 56px |

## Reconciliation notes
- This page lists all current spacing constants.
- The same constants are read as `spacing.<name>`.
- Nav pill geometry is owned by the nav pill component, not by this token surface.
