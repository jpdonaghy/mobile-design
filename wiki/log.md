[Aura wiki](index.md) · [Maintenance rules](schema.md)

# Wiki log

## [2026-12-19] decision | Component page layout

Recorded the [approved component page](decisions/component-page.md), including optional sections, deferred views and the ambient handoff between usage examples and Related.

## [2026-12-19] ingest | Project documentation

Consolidated setup, project workflow, builder instructions, site and package references, gallery chrome, design history and the studies in [the wiki](index.md). Kept the working specs in place and indexed them in the [source catalog](catalog.md). The catalog restores the missing Step Indicator entry.

## [2026-12-19] query | How much work does a new page require?

The shared layout reads a spec and a live specimen. Documented [optional component refinements](guides/components.md), [Foundation curation](guides/foundations.md), [feature development](guides/features.md) and [how to check a change](guides/verification.md).

## [2026-12-19] lint | Migration and workflow checks

Checked the [catalog](catalog.md) against all 96 specs, four feature definitions and one design. Verified that added sources are discoverable after sync and that stale listings, unindexed pages and broken links fail the check. The [layout gate](decisions/component-page.md) covered 85 component pages. The [gallery archive](guides/verification.md#gallery-archive) contains all wiki pages and excludes local configuration.

## [2026-12-19] ingest | Gallery quality

Documented the [live dashboard](guides/quality.md), how coverage follows the gallery catalog, when Chrome rechecks pages and how to interpret local performance comparisons.

## [2026-12-19] lint | Gallery authoring and generated files

Checked additions, edits and removals in an isolated static build and dev server. Connected [Foundation examples](guides/foundations.md#show-a-practice-rule) to impact checks, corrected the missing Iconography example and documented [source paths and stale previews](guides/quality.md). The Board, catalog, wiki and Markdown links now use the same YAML metadata rules. Verified that an added or removed golden refreshes both artwork styles.

## [2026-12-19] lint | Feature device transitions

Documented how [custom previews](guides/features.md#supply-device-layouts) keep Made of steady and restore the current view when a fold reverses. Added a [desktop regression test](../tools/gallery-desktop.test.mjs) for layout shifts, fallback badges and interrupted turns.

## [2026-12-19] ingest | Gallery selection and presentation controls

Added a [shared segmented control guide](chrome/overview.md#segmented-controls) with a working example, keyboard behavior, styling options and [Chrome checks](../tools/gallery-desktop.test.mjs) for interrupted slides and the presentation menu.

## [2026-12-19] ingest | In the wild

Documented how [registered feature screens](guides/features.md#connect-a-screen-to-its-components) populate the [component page](decisions/component-page.md), how conditional slots choose a sample state and how to [verify the links](guides/verification.md#diagnose-a-missing-section).

## [2026-12-19] ingest | Gallery choreography

Added the [gallery motion guide](chrome/overview.md#gallery-choreography) for shared labels, press feedback, focus, content changes and preview loading. Linked the [Motion foundation](../specs/foundations/motion.md), [implementation](../site/lib/choreography.ts) and [desktop checks](../tools/gallery-desktop.test.mjs) for interruption and reduced motion.

## [2026-12-19] ingest | Component section navigation

Documented [short scrolls and longer jumps](decisions/component-page.md#section-navigation), including how the [navigation code](../site/lib/preview/section-travel.js) and [view pool](../site/lib/aura-views.ts) keep skipped previews idle. Added [Chrome checks](../tools/gallery-desktop.test.mjs) for rapid navigation, manual interruption and reduced motion.
