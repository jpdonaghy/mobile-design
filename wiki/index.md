# Aura wiki

[Run Aura](start.md) · [Find a component, Foundation or feature](catalog.md) · [Review and certification](workflow.md)

## What are you changing?

| Task | Start here | What Aura handles |
|---|---|---|
| Add a component, change a variant or improve a usage example | [Components](guides/components.md) | Pages, navigation, variants, usage cards and relationships |
| Edit guidance, change a token or make a new exhibit | [Foundations](guides/foundations.md) | Shared layout, full reference, search and section links |
| Connect screens, add device layouts or work out a flow | [Features](guides/features.md) | Device frames, controls, fallback and scene inspection |
| Rebuild an example or connect data and screens | [Playground](reference/gallery.md#playground-study) | Editable layers, [Schedule on Duo](reference/gallery.md#rebuild-schedule-on-duo) and [Clock actions](reference/gallery.md#rebuild-clock), [Pay forms and linked compositions](reference/gallery.md#rebuild-pay), [collections and record actions](reference/gallery.md#exercise-collections) |
| Find missing examples, incomplete anatomy or browser issues | [Gallery quality](guides/quality.md) | Live catalog checks, Chrome evidence and performance comparisons |
| Check a change, rename something or find a missing render | [Verification](guides/verification.md) | Impact reports, generated files, browser checks and release gates |

Run `npm run wiki -- "scene pick"` from the repository root to search this wiki. For a change that spans several areas, start with [what drives the gallery](sources.md).

**Playground workspaces** · [Run a local workspace](start.md#run-the-local-playground-workspace), [back up or restore](start.md#back-up-and-restore-a-local-workspace), [start a guided design](reference/gallery.md#guided-design), [save a design](reference/gallery.md#persistence-and-sharing), [combine concurrent edits](reference/gallery.md#combine-concurrent-edits), [revise wording and layout](reference/gallery.md#revise-wording-and-layout), [record a journey](reference/gallery.md#record-a-journey), [compare two journeys](reference/gallery.md#compare-two-journeys), [walk through a fixed decision](reference/gallery.md#walk-through-a-fixed-decision), [inspect Schedule’s domain](reference/gallery.md#review-a-domain-binding), [play a Cover request](reference/gallery.md#play-a-cover-request) or review the [conversion plan](decisions/playground-workspaces.md).

## Design and implementation

- [Shared Playground workspaces and external assistants](decisions/playground-collaboration.md) — local persistence, recovery, design review, [scoped reads](start.md#connect-a-local-reader) and [editable proposals](reference/gallery.md#review-a-design-proposal) through skills and MCP.
- [Approved component page](decisions/component-page.md) — section order, navigation, animation and lighting.
- [Domain provenance in Playground](decisions/design-provenance.md) — how designs should trace fields and actions to business schemas, workflow rules, evidence and gaps.
- [Reading and writing specs](reference/specs.md) — metadata, build order and project scope.
- [Shared primitives](reference/primitives.md) — the roles of the basic building blocks.
- [Component builder](reference/builder.md) — the handoff for implementing one widget, specimen and test.
- [Flutter package](reference/flutter.md) and [release notes](reference/releases.md) — theme setup, tests and package history.
- [Glass performance in custom Flutter components](guides/glass.md) — reuse panes and lenses, keep cached content current and pause capture on hidden pages.
- [Flutter gallery](reference/gallery.md) — the view contract, scenes, overlays and harness.
- [Site reference](reference/site.md) — Astro pages, artwork, theme switches and development tools.
- [Feature designs](reference/feature-designs.md) — requirements, rules, data gaps and the interactive design bench.
- [Typefaces](reference/fonts.md) and [third-party notices](../THIRD-PARTY-NOTICES.md) — local fonts and licensing.

## Gallery chrome and design studies

The [chrome overview](chrome/overview.md) covers the gallery's controls. The [contract](chrome/contract.md) describes integration. The [original brief](chrome/brief.md) and [decision history](chrome/decisions.md) preserve the rationale for earlier versions.

| Study | What to look for |
|---|---|
| [Afterlight](studies/afterlight.md) | Particle subjects and the Signature transition |
| [Search](studies/search.md) | Result illustrations in Draft and Afterlight |
| [Glass](studies/glass.md) | Prism lighting and performance checks |
| [Continuity](studies/continuity.md) | Travel between search art and the live component |
| [Phones](studies/phones.md) | Device framing and the variant reel |
| [Devices](studies/devices.md) | Fold, rotation and layout mapping |
| [Anatomy](studies/anatomy.md) | Inspecting the components in a feature scene |
| [Equipment reservations](studies/equipment-reservations.md) | Create a feature before its first live screen, build two flows from a brief and hand one to a fresh reviewer |
| [Facilities repairs](studies/facilities-repairs.md) | Start with a written brief and test dates, related notes, guarded forms and workflow revisions |
| [Shift handover](studies/shift-handover.md) | Two red teams build a feature from the same brief on blank Playground canvases |

## Maintaining this wiki

The [schema](schema.md) explains how to ingest a source, answer a question and check for drift. The [log](log.md) records what changed and why.
