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

## [2026-12-19] ingest | Playground composition study

Documented how to [edit the Time off example](reference/gallery.md#playground-study), reuse nested layouts and compare the reconstructed request with the [registered screens](../features/time-off/feature.json).

## [2026-12-19] ingest | Opening a request in Playground

Added the [Start and editing controls](reference/gallery.md#playground-study) and a [Chrome regression check](../tools/playground.test.mjs) for opening and closing the form.

## [2026-12-19] ingest | Playground data and component states

Documented [building with records](reference/gallery.md#build-with-your-own-records), including typed tables, shared bindings, timeline entries, temporary request writes and state inspection. The [Chrome test](../tools/playground.test.mjs) now recreates the input data as well as the layers.

## [2026-12-19] ingest | Schedule and Timecard in Playground

Added [screen assembly and data binding steps](reference/gallery.md#rebuild-schedule-or-timecard) for both features. The [Chrome checks](../tools/playground.test.mjs) rebuild each example from an empty screen and compare all seven phone scenes, including period changes, punch correction and approval.

## [2026-12-19] ingest | Playground on iPhone Duo

Documented [building the Schedule split screen](reference/gallery.md#rebuild-schedule-on-duo), sharing records with iPhone and checking cover navigation. Added [Chrome checks](../tools/playground.test.mjs) for the three weeks, both poses, reversible folds and [select spacing](../site/styles/gallery-select.css).

## [2026-12-19] ingest | Clock in Playground

Documented [building a shift and Today](reference/gallery.md#rebuild-clock) from editable states, actions, display layers and shared fields. The [Chrome checks](../tools/playground.test.mjs) cover the full shift, shortcuts, scrolling, live seconds and changing the transition graph.

## [2026-12-19] ingest | Pay forms and responsive Playground previews

Added [Pay](reference/gallery.md#rebuild-pay) as a fictional study. Documented editable questions, conditional steps, validation, linked compositions, local answer lifetimes and changing device sizes during a preview. The [Chrome checks](../tools/playground.test.mjs) cover rebuilding both forms from an empty document.

## [2026-12-19] ingest | Playground collections and record actions

Documented [five disposable exercises](reference/gallery.md#exercise-collections), how to build them from blank and how to check local changes, linked screens, simulated failures and undo. The [documents](../site/lib/playground/exercises.ts) remain separate from the feature registry.

## [2026-12-20] ingest | Playground controls and adversarial checks

Updated the [Playground guide](reference/gallery.md#playground-study) for control sizing, density, navigation links, conditional actions and protected table edits. Added a [stress test](reference/gallery.md#stress-test-a-playground-design) for duplicate names, long labels, interrupted actions, large lists and authoring without a recipe.

## [2026-12-20] ingest | Playground design checks

Documented [design checks and connection review](reference/gallery.md#check-a-playground-design), navigation to affected controls and cells, optional single-match relationships and undoing a table change in one step.

## [2026-12-20] ingest | Reusable Playground compositions

Added a [composition walkthrough](reference/gallery.md#reuse-a-composition) covering linked originals, independent copies, row and form bindings, optional matches and undo. Updated the [Pay rebuild](reference/gallery.md#rebuild-pay) to configure all three review rows together.

## [2026-12-20] ingest | Playground workspace

Updated the [Playground guide](reference/gallery.md#playground-study) for the shared device controls, keyboard search in Add, Inspector sections and wide tables. Documented how the workspace groups new catalog entries.

## [2026-12-20] ingest | Playground connection review

Documented [locked inputs and restoring defaults](reference/gallery.md#reuse-a-composition) and how to [review pending connections](reference/gallery.md#check-a-playground-design) by screen and layer.

## [2026-12-20] ingest | Playground authoring

Added [canvas editing](reference/gallery.md#edit-on-the-canvas), [feature flows](reference/gallery.md#map-a-feature), [screen states](reference/gallery.md#try-screen-states) and contextual guidance. Pinned [projects and portability](reference/gallery.md#persistence-and-sharing) for the broader persistence and sharing strategy.

## [2026-12-20] ingest | Playground drag feedback and Duo folding

Updated [canvas editing](reference/gallery.md#edit-on-the-canvas) with the source outline, drop positions and cross-panel moves. Documented how the [shared turn animation](../site/lib/preview/device-motion.js) captures the resized Flutter view for the incoming face.

## [2026-12-20] ingest | Feature Flow interactions

Expanded [the map guide](reference/gallery.md#map-a-feature) with tracing, dragging connections, panning, cancellation and staged edits.

## [2026-12-20] ingest | Playground drag regression checks

Added [stress checks](reference/gallery.md#stress-test-a-playground-design) for isolated groups and scrolling during a connection drag. The [browser tests](../tools/playground.test.mjs) also exercise lost pointer capture and keyboard activation during a drag.

## [2026-12-20] ingest | State studio comparison

Updated [Try screen states](reference/gallery.md#try-screen-states) with temporary comparison, long labels in bound and linked content, and empty-state previews that preserve the selected day on Duo.

## [2026-12-20] ingest | Inspector binding previews

Documented [how to check a suggested binding](reference/gallery.md#edit-on-the-canvas) using a field sample or destination details before applying it.

## [2026-12-20] ingest | Playground state and binding review

Updated [Try screen states](reference/gallery.md#try-screen-states) with visible controls, comparison scroll recovery and incompatible scenarios. Added [Inspector guidance](reference/gallery.md#edit-on-the-canvas) on choosing numeric or plain text bindings.

## [2026-12-20] ingest | Playground and Schedule tutorial

Documented both [Gallery entry points](reference/gallery.md#playground-study), the two-tab walkthrough and how to update a lesson without breaking its link.

## [2026-12-20] decision | Gallery navigation

The [title menu](chrome/contract.md) opens Home, Playground and Tutorials. [Build Schedule](reference/gallery.md#playground-study) is the first course. Lessons open separately from Playground to preserve the current design. Removed the sandbox controls and kept the [frame gauge](chrome/overview.md) available by URL.

## [2026-12-20] ingest | Exploded views

Updated the [exploded model guide](reference/site.md#a-component-page) and [desktop checks](guides/verification.md#desktop-checks) for adaptive state labels, assembly controls, pinned measurements and fitting dimensions on short screens.

## [2026-12-20] decision | Playground workspaces

Recorded [feature ownership, repository persistence and Git attribution](decisions/playground-workspaces.md). Outlined the proposed curation and review experience and how to compare the first conversion with Schedule’s Swap and cover bench.

## [2026-12-20] query | Playground workspace red team

Recorded [persistence probes and a revised first Schedule exercise](decisions/playground-workspaces.md#what-the-current-editor-exposes). The proposal now tests stable record identity, isolation, recoverable drafts, both layouts and a shared request before expanding the collection and review tools.

## [2026-12-20] decision | Domain provenance in Design

Made [business schemas, workflow rules and evidence](decisions/design-provenance.md) part of the proposed first Playground document. Compared Sam’s incoming Swap and Cover actions across service versions, missing shift times and reply permissions. Recorded the unresolved difference between the paired reply rule and the current fallback.

## [2026-12-20] query | Provenance red team

Added [acceptance tests for provenance](decisions/design-provenance.md#acceptance-tests-for-provenance) covering calculated values, stale confirmations and the difference between an isolated screen and a reachable workflow.

## [2026-12-20] ingest | Feature designs in Playground

Added [local saves and static review](reference/gallery.md#persistence-and-sharing), [Schedule domain bindings](reference/gallery.md#review-a-domain-binding) and [document regression tests](../tools/playground-documents.test.mjs). The editable incoming request shares evidence and simulation with the bench. The missing-times reply conflict stays open.

## [2026-12-20] query | Scaling Playground to Swap and cover

Recorded [screen and scene probes](decisions/playground-workspaces.md#red-team-of-screens-and-scenes) for shared requests, stale cancellation, linked cards, broken review points, layout limits and requirement coverage. Proposed testing a complete handoff before expanding the storyboard.

## [2026-12-20] ingest | Playground foundation checkpoint

Added [shared Preview visits and regression evidence](decisions/playground-workspaces.md#foundation-checkpoint), [screen search, Duo assignments and scenario repair](reference/gallery.md#work-with-several-screens). The [design report](reference/feature-designs.md#checks) now distinguishes citations on each path. The complete requester flow remains ahead.

## [2026-12-20] ingest | Cover handoff in Playground

Added the [Cover exercise and authoring steps](reference/gallery.md#play-a-cover-request) and the [comparison with the bench](decisions/playground-workspaces.md#cover-checkpoint). One Preview now carries the selected shift through both coworkers’ visits, cancellation and the manager decision. The named handoff remains the next checkpoint.

## [2026-12-20] ingest | Cover schedule timeline

Updated [My schedule](reference/gallery.md#play-a-cover-request) to use the shared Timeline. The [Cover provider](../features/schedule/cover-flow.ts) gives each shift a schedule date only for its assigned employee. Approval moves that date to the accepting coworker.

## [2026-12-20] ingest | Swap and Cover fidelity checks

Added [scene acceptance criteria and evidence](decisions/playground-workspaces.md#acceptance-criteria-for-every-converted-scene) and updated [the Cover walkthrough](reference/gallery.md#play-a-cover-request). Schedule now distinguishes an invitation awaiting a reply from a request already in progress. The browser exercise rebuilds each screen, including designs above the canvas render limit.

## [2026-12-20] ingest | Choosing coworkers and reviewing Cover

Expanded the [Cover walkthrough](reference/gallery.md#play-a-cover-request) with team search, selection limits, retry and the requester’s projected week. Recorded [comparison evidence and remaining differences](decisions/playground-workspaces.md#comparison-with-the-bench) for the picker and review.

## [2026-12-20] ingest | Cover red team

Recorded [identity, time and confirmation checks](decisions/playground-workspaces.md#comparison-with-the-bench). The [regressions](../tools/playground-documents.test.mjs) include duplicate people, stale mappings, reversed incoming hours and changes to a linked shift card.

## [2026-12-20] ingest | Swap through approval

Added the [Swap walkthrough](reference/gallery.md#play-a-swap-request) and [comparison evidence](decisions/playground-workspaces.md#swap-checkpoint). The shared Schedule document now exercises return shifts, cross-week selection, both calendars and the empty Cover route. The eligible-shift service gap remains visible.

## [2026-12-20] ingest | Full-screen feature flow

Documented [expanding the flow map](reference/gallery.md#map-a-feature), fitting it to the tab and returning to the dialog without losing pending connections.

## [2026-12-20] ingest | Playground review points

Added [capture, replay and repair instructions](reference/gallery.md#review-points) for named handoffs and [recorded the checks](decisions/playground-workspaces.md#review-point-checkpoint) behind Sam’s Cover and Swap links.

## [2026-12-20] ingest | Swap and Cover responses

Added [review exercises](reference/gallery.md#review-a-changed-request) for eligibility changes, competing replies, receipts, expiry and asking again. Documented [the comparison with the original screens](decisions/playground-workspaces.md#response-and-recovery-checkpoint), including the conditional layers, two domain views and reviewer tips.

## [2026-12-20] ingest | Optional Playground content

Documented [how empty collections and bound text affect spacing](reference/gallery.md#exercise-collections) and where to edit hidden layers. The [Chrome comparisons](../tools/playground.test.mjs) check the Schedule controls with and without the outcome collections and verify that an explicit message restores the content.

## [2026-12-20] ingest | Design samples

Added [screen sample instructions](reference/gallery.md#design-samples), shared guidance for empty lists and the [decision to reuse recorded workflow steps](decisions/playground-workspaces.md#screen-samples) for designer views.

## [2026-12-28] ingest | Swap and Cover fidelity

Added [review exercises for simultaneous invitations, history and refusals](reference/gallery.md#review-concurrent-requests-and-history), documented [the mobile history scope and privacy rules](decisions/playground-workspaces.md#concurrent-requests-and-receipts) and linked the [47-scene Chrome comparison](reference/gallery.md#compare-swap-and-cover-with-the-bench). The shared [Step Indicator](../specs/components/05-banners-and-alerts/step-indicator.md) can show a plan before it starts or a stopped task with its position still available to screen readers.

Updated [Text Input](../specs/components/02-inputs-and-forms/text-input.md) to reserve editable lines in an empty multiline field. The [widget test](../packages/aura/test/text_input_test.dart) checks the last line and the [browser exercise](../tools/playground.test.mjs) checks a fresh reply on the same shift.

## [2026-12-28] decision | Feature design in Playground

Recorded the [owner’s scope for Playground](decisions/playground-workspaces.md#feature-design-in-playground) and updated the [Swap and Cover comparison](reference/gallery.md#compare-swap-and-cover-with-the-bench). Reviewers check whether designers can express the feature within Aura and whether people can use it. Exact row geometry and alignment with the original bench are no longer open items on their own.

## [2026-12-28] ingest | Feature review and designer experience

Recorded the [Swap and Cover red-team findings](decisions/playground-workspaces.md#feature-review-on-2026-12-28) and how to [inspect a generated receipt](reference/gallery.md#design-samples) or [exercise the approval deadline](reference/gallery.md#review-a-changed-request). Updated the [Playground guide](reference/gallery.md#playground-study) for first components, section summaries and [search across screens and layers](reference/gallery.md#work-with-several-screens).

The twelve-screen journey outgrew the minimum zoom in the [Flow dialog](reference/gallery.md#map-a-feature). Fit now measures the rendered map, including after a connection changes. [Chrome tests](../tools/playground.test.mjs) check the scroll dimensions and preservation of manual zoom, pan and pending edits.

## [2026-12-28] ingest | Shift handover from a blank canvas

Recorded the [written brief and independent red-team runs](studies/shift-handover.md) and added [Shift handover](../features/schedule/shift-handover/design.json) to the Schedule designs. The [Playground guide](reference/gallery.md#stress-test-a-playground-design) covers row defaults, finding controls and duplicating a bound answer. Updated the [Search Field contract](../specs/components/02-inputs-and-forms/search-field.md#accessibility) and [live canvas](../packages/aura_gallery/lib/src/playground.dart) so keyboard users can search, clear and undo a change.

## [2026-12-28] ingest | Guided design in Playground

Documented [the guided path from an empty canvas](reference/gallery.md#guided-design), table setup and Compose links. Recorded the [Team visits and Training days reviews](decisions/playground-workspaces.md#guided-design-review) and the resulting fixes to the shared editor, rail and [screen layout](../specs/components/00-primitives/screen.md).

## [2026-12-28] query | Playground readiness after Compose

Recorded the [feature design assessment](guides/features.md#assess-feature-design-readiness), the registration constraint and the scope of the empty-canvas exercises. Corrected [Checks guidance](reference/gallery.md#check-a-playground-design) to reflect the review of both authored layouts.

## [2026-12-28] ingest | Feature workspaces and guided flows

Recorded the [workspace decision](decisions/playground-workspaces.md#features-before-the-first-live-screen), the [Equipment reservations brief and independent reviews](studies/equipment-reservations.md) and two editor-authored designs in the [catalog](catalog.md#features). Updated the [feature guide](guides/features.md#explore-a-flow-before-implementation) and [Playground reference](reference/gallery.md#build-a-flow) for creating a feature before its first scene, building a flow, checking scoped intervals, editing the selected record and reviewing requests.

## [2026-12-28] ingest | Repeating an accessible search

Extended the [Search Field contract](../specs/components/02-inputs-and-forms/search-field.md#accessibility) after the [Equipment reservations review](studies/equipment-reservations.md#results). Clearing an active web search now restores its editing connection. The [widget test](../packages/aura/test/search_field_test.dart) exercises typing immediately after clearing. The [iPad browser regression](../tools/playground.test.mjs) checks the next search against the displayed conflict status.

## [2026-12-28] ingest | Gallery navigation and type

Documented [browsing and review](reference/site.md#find-a-page), [gallery type roles](reference/fonts.md), the [shared foundation frame](guides/foundations.md), independent [pagers](chrome/contract.md) and [keyboard review](guides/quality.md). Updated the Board and Lab instructions to match the live catalog.

## [2026-12-28] decision | Cool light actions and selection

Updated the [spec example](reference/specs.md) to match the [Cool light palette](../specs/foundations/color.md#brand). Actions, selection and active states use neutral 900. Primary text and keyboard focus stay at neutral 950.

## [2026-12-28] query | Schedule Requests page size

Traced the local warning to a bench and an editable design sharing one catalog ID. Added a [comparison procedure](guides/quality.md#check-which-page-a-design-opens) and linked it from the [feature guide](guides/features.md#explore-a-flow-before-implementation). The shared Playground HTML accounted for 50.7 KiB and the Requests document for 1.4 KiB compressed.

## [2026-12-28] ingest | Playground inspector and design measurements

Separated the [bench, editor and document baselines](guides/quality.md#check-which-page-a-design-opens) and added a [repeatable interaction check](guides/quality.md#measure-playground-interaction). The [Inspector](reference/gallery.md#playground-study) builds controls for the selected component type and shares state choices with State studio. Keyboard review also covered slider names, bench callouts and scrolling in stills.

## [2026-12-28] query | Feature design readiness after Equipment reservations

Recorded [three red team exercises](guides/features.md#test-a-change-and-a-handoff) and linked them from [Equipment reservations](studies/equipment-reservations.md#scope). They cover editing a resolved ticket, changing a status or interval and replaying a pending decision.

## [2026-12-28] ingest | Facilities repairs and dependable workflow edits

Two teams built [Facilities repairs](studies/facilities-repairs.md) in the editor. Updated [Build a flow](reference/gallery.md#build-a-flow) and the [feature guide](guides/features.md#test-a-change-and-a-handoff) for named states, conditional access, linked records, atomic parent updates and date and time entry. The [Equipment revisions](studies/equipment-reservations.md#revise-the-flow) exercise shared time ranges and the approval queue after a rename. The [in-place overlay setting](../specs/foundations/overlays.md#auraoverlayinplace-shown-open-for-galleries) keeps focus in the editor when a designer selects a full-screen modal.

## [2026-12-28] ingest | Reproducible Playground handoffs

[Preview roles](reference/gallery.md#preview-roles) share committed changes and keep separate visits. [Review points](reference/gallery.md#review-points) now preserve the [camera decision and projector retry](studies/equipment-reservations.md#review-a-handoff) and the [repair resolution](studies/facilities-repairs.md#replay-the-exercise). Version 4 stores checked examples separately from authored data. The [feature guide](guides/features.md#test-a-change-and-a-handoff) preserves the original failure cases.

## [2026-12-28] ingest | Playground red-team review

Recorded the [vehicle pool exercise](guides/features.md#challenge-an-approval-flow) and follow-up edits to queues, occupied intervals, automatic links and handoffs. Added [verification steps](guides/verification.md#playground-checks) that cover Schedule restart and scenario changes alongside local roles. Recaptured the [saved points](reference/gallery.md#review-points) in the editor under the stronger checks with the same links.

## [2026-12-28] query | Feature design in Playground and Figma

Compared the [feature design tasks](guides/features.md#compare-feature-design-with-figma) within the [Playground scope](decisions/playground-workspaces.md#feature-design-in-playground). Replaying the two Facilities repairs designs exposed a decision about triage. Proposed exercises cover comparing alternatives, reviewing the decision and revising a feature across screens.

## [2026-12-28] decision | Boundaries for external Playground assistants

Recorded the [owner’s boundaries and proposed delivery plan](decisions/playground-collaboration.md). Design and review remain usable without AI. External hosts can use skills and MCP within the same Aura constraints. The designer, enterprise and framework reviews moved publication controls and fixed human review ahead of external proposals. The [repository-only decision](decisions/playground-workspaces.md#decisions-from-2026-12-20) still governs current work.

## [2026-12-28] query | Playground persistence and hosting

Compared [storage and hosting options](decisions/playground-collaboration.md#local-workspace-recommendation) against the current static build, saved document sizes and designer recovery needs. Separating the private workspace from Gallery publication is a proposal. No provider or change of storage policy was approved.

## [2026-12-28] decision | Keep Playground local and provider independent

The owner deferred [hosting and deployment](decisions/playground-collaboration.md#when-to-revisit-hosting) until the complete Playground experience is satisfactory locally. Recorded the [recommended architecture](decisions/playground-collaboration.md#local-workspace-recommendation) and [Phase 1 milestones](decisions/playground-collaboration.md#phase-1-milestones). Local backup, restore and independent browser sessions replace the proposed hosted pilot. The existing library and Gallery build remain unchanged.

## [2026-12-28] ingest | Local Playground workspaces and shared edits

Implemented [1A and 1B](decisions/playground-collaboration.md#phase-1-milestones). Guided and manual edits share placement, data and connection checks. The [local workspace](start.md#run-the-local-playground-workspace) stores feature briefs and full design revisions in PostgreSQL. [Feature designs](reference/gallery.md#persistence-and-sharing) separates working copies from Gallery examples. [Verification](guides/verification.md#playground-checks) covers matching names across stores, lost save replies, competing edits and a clean browser reopening a saved review after both restarts.

The [local Chrome comparison](../tools/playground-performance.mjs) alternated five loads per build for Schedule requests, Cover and Equipment reservations against `dfd6527`. Median canvas readiness was 5–15 ms slower. Median time from layer selection to the next frame stayed within 0.1 ms of the earlier build. These measurements cover static examples on one machine. The [workspace exercise](../tools/workspace/browser.mjs) separately verified that an empty collection became a single saved feature with a playable review point after restart.

## [2026-12-28] ingest | Playground draft recovery and local access

Implemented [1C](decisions/playground-collaboration.md#phase-1-milestones). [Local author and reviewer keys](start.md#run-the-local-playground-workspace) replace anonymous workspace access. [Recovery](reference/gallery.md#persistence-and-sharing) keeps pending designs in the author’s browser and preserves the base revision and request ID. [Red team checks](guides/verification.md#playground-checks) recovered unnamed work, retried interrupted saves once, kept both sides of a stale edit, verified upgrade and revocation, and found no private markers in a static Gallery built alongside a populated workspace.

## [2026-12-28] ingest | Playground revision history and restore

Implemented [1D](decisions/playground-collaboration.md#phase-1-milestones). [Version history](reference/gallery.md#persistence-and-sharing) compares saved revisions and unsaved edits, with phone and Duo previews and a list of changes. A confirmed restore appends a revision. [Local checks](guides/verification.md#playground-checks) exercised a stale edit saved as a copy, cancelled and competing restores, lost replies, reviewer access, migration and private data exclusion. The [history migration](../tools/workspace/003.sql) preserves earlier saves and records brief versions and renderer fingerprints for new ones.

## [2026-12-28] ingest | Local Playground backup and recovery

Implemented [1E](decisions/playground-collaboration.md#phase-1-milestones). [Local commands](start.md#back-up-and-restore-a-local-workspace) export a consistent snapshot of confirmed work, then apply migrations and restore it to a separate empty database. Named recovery copies have separate keys and a visible label. [Red team checks](guides/verification.md#playground-checks) exercised damaged files, concurrent writes, revoked access, clean-profile replay, independent editing and byte-identical re-export after restore.

## [2026-12-28] ingest | Independent Playground feature design

Ran [1F](decisions/playground-collaboration.md#independent-design-exercise) from an unseen food rescue brief and empty local workspaces. Improved guided decisions, role and condition checks, row identification, [point saving and replay](reference/gallery.md#review-points) and history descriptions. Added a [browser exercise](guides/verification.md#playground-checks) that hands a copied link to a fresh reviewer after restarting the service and database.

## [2026-12-28] ingest | Fixed Playground decision reviews

Added [paired previews](reference/gallery.md#compare-a-decision), revision-specific feedback and reversible result adoption. The [workspace](start.md#back-up-and-restore-a-local-workspace) retains trusted local players separately from versioned data backups. [Regression checks](guides/verification.md#playground-checks) cover independent Facilities repairs examples, a controlled rule change, keyboard actions, access and historical replay.

## [2026-12-29] ingest | Scoped Playground reads

Added [local reader setup](start.md#connect-a-local-reader), portable skills and read-only discovery, saved-action inspection and checks. Authors [preview and approve](reference/gallery.md#share-an-action) a time-limited disclosure. Recorded [red team results](decisions/playground-collaboration.md#3-give-an-external-assistant-scoped-read-access) and [verification](guides/verification.md#playground-checks) for public sources, membership changes, fresh clients and revocation.

## [2026-12-29] ingest | Human review of external design proposals

Added [proposal setup](start.md#connect-a-local-proposal-client), [comparison, adoption and Undo](reference/gallery.md#review-a-design-proposal) and [archive version 3](start.md#back-up-and-restore-a-local-workspace). Recorded the [reading-room exercise](decisions/playground-collaboration.md#local-proposal-exercise--2026-12-29) and [verification steps](guides/verification.md#playground-checks) for isolated edits, approval, competing changes and revocation.

## [2026-12-29] ingest | Concurrent feature editing and engineering handoff

Documented [a second local author](start.md#enable-a-second-local-author), [combining simultaneous edits](reference/gallery.md#combine-concurrent-edits), [cross-screen wording and adaptive layout](reference/gallery.md#revise-wording-and-layout) and [fixed review walkthroughs](reference/gallery.md#walk-through-a-fixed-decision). Recorded [local red-team evidence](decisions/playground-collaboration.md#local-collaboration-exercise--2026-12-29) and [repeatable checks](guides/verification.md#playground-checks).

## [2026-12-29] query | Feature design readiness after Phase 5

Recorded the [post-merge red-team findings](guides/features.md#after-phase-5-test-the-whole-journey) and a proposed Visitor passes exercise. Check new records as well as samples, follow each role through decisions, and test whether a fresh reviewer can reproduce a complete journey.

## [2026-12-29] ingest | Visitor passes and pinned journey reviews

Documented [required decisions](reference/gallery.md#decisions-with-a-required-reason), [Flow actions](reference/gallery.md#map-a-feature), [journey replay](reference/gallery.md#record-a-journey), [local retention](decisions/playground-collaboration.md#local-journey-reviews--2026-12-29) and [archive version 4](start.md#back-up-and-restore-a-local-workspace). Added [the Visitor passes results](guides/features.md#visitor-passes-from-an-empty-workspace) and [repeatable checks](guides/verification.md#playground-checks).

## [2026-12-29] query | Feature design readiness after Visitor passes

Recorded the [post-merge assessment](guides/features.md#feature-readiness-after-visitor-passes) of validation, blocked steps, staged approvals, scoped rules and visual comparison. Proposed Expense claims as the next blank-workspace test.

## [2026-12-29] ingest | Expense claims and journey diagnostics

Recorded the [blank-workspace exercise](guides/features.md#expense-claims-from-an-empty-workspace), [conditional questions and staged approvals](reference/gallery.md#conditional-answers-and-a-second-review), [failed step links](reference/gallery.md#record-a-journey) and [local verification](guides/verification.md#playground-checks). The two review stages use shared record history and the replay checks failed fields without saving drafts.

## [2026-12-29] ingest | Whole-journey comparison and handoff

Added [comparing two saved journeys](reference/gallery.md#compare-two-journeys), the [Expense claims comparison](guides/features.md#compare-expense-claims) and [repeatable checks](guides/verification.md#playground-checks). Recorded why [feedback follows the original step and view](decisions/playground-collaboration.md#compare-complete-tasks--2026-12-29) and how [version 5 backups](start.md#back-up-and-restore-a-local-workspace) preserve the decision.

## [2026-12-29] query | Feature design readiness after journey comparison

Recorded the [red teams' findings](guides/features.md#feature-readiness-after-journey-comparison) on decision context, engineering handoff, related totals, dates, ownership and revisiting earlier work. Proposed a two-trip exercise to test the shared authoring and preview rules.

## [2026-12-29] query | Whole Playground review

Recorded the [independent product, implementation and usability review](guides/features.md#whole-playground-review), with reproduction steps for interrupted work, inconsistent field rules, first use and keyboard navigation. Prioritized these over new capabilities.

## [2026-12-29] ingest | Design a feature video course

Added the [Playground course](reference/gallery.md#playground-study) with 30 local screen recordings, posters, timed instructions and MP4 chapters. Both courses use one player and keep separate completion marks. Preserved Schedule lesson links and the separate editor tab.

## [2026-12-29] ingest | Playground flow preview and recording quality

Updated [Build a flow](reference/gallery.md#build-a-flow) with a live path and grouped fields. Shortened setup and review guidance. Replaced the [Design a feature recordings](reference/gallery.md#playground-study) and documented the capture sizes and checks for empty states.

## [2026-12-29] ingest | Playground editing and decision review

Recorded [Inspector shortcuts](reference/gallery.md#playground-study), [aligned journey steps](reference/gallery.md#compare-two-journeys), [decision handoff](reference/gallery.md#walk-through-a-fixed-decision) and [discussion concurrency checks](decisions/playground-collaboration.md#review-the-latest-discussion--2026-12-29). Documented [flow task drafts](reference/gallery.md#build-a-flow) and direct entry to the [local workspace](start.md#run-the-local-playground-workspace). Added checks for responsive editing, draft retention, pinned identity, stale feedback and decision retries.

## [2026-12-29] ingest | Gallery controls

Documented the [shared control styles](chrome/overview.md#gallery-controls), compact field sizing, native input behavior and browser checks for the Gallery and Playground. Added [pattern guidance](chrome/overview.md#choose-the-pattern-by-intent) for filters, linked steps, feedback, field warnings and page notices. Recorded the [pill track and glass handle](chrome/overview.md#segmented-controls) and spacing for grouped checkboxes.

## [2026-12-30] query | Feature design readiness after the Gallery update

Recorded [the three red teams’ findings and proposed travel exercise](guides/features.md#readiness-after-the-gallery-update). Recheck enrollment capacity, which rows a rule reads, field validation and untested paths in a recorded decision.

## [2026-12-30] ingest | Related records and recorded expectations

Documented [field rules, selected totals and capacity](reference/gallery.md#calculate-with-related-records) and [expected outcomes in review](reference/gallery.md#record-a-journey). Added the [travel and enrollment exercises](guides/features.md#travel-requests-from-an-empty-workspace) and the [fast Playground checks](guides/verification.md#playground-checks).

## [2026-12-30] query | Feature design readiness after Travel requests

Recorded the [loaner desk, training waitlist and Expense claims reviews](guides/features.md#readiness-after-travel-requests). The next checks cover linked writes, evidence for repeated attempts and the distinction between a role and an individual.

## [2026-12-30] ingest | Preview controls and responsive dialogs

Documented [device actions and dialog sizing](chrome/overview.md#preview-toolbars-and-editor-dialogs) and how [Build a flow](reference/gallery.md#build-a-flow) preserves a separate draft for each task and table.

## [2026-12-30] query | Perceived speed on component pages

Added [interaction checks](guides/quality.md#measure-component-interactions) for scene readiness, material and theme changes and first entry to a section. Count mounted views alongside frame gaps and verify the release build's time units.

## [2026-12-30] ingest | Component rendering and motion

Documented the [two renderer paths and scene lifecycle](reference/gallery.md) and [repeatable timing checks](guides/quality.md#measure-component-interactions) for taps, appearance changes and section entry. Retained reviews keep the files and identity of the build they use.

## [2026-12-30] ingest | Glass in downstream Flutter components

Added [a guide for custom controls and retained pages](guides/glass.md). It separates automatic backdrop recording and rail reuse from host-controlled capture, with examples of painter inputs, visibility changes and checks for stale pixels.

## [2026-12-30] decision | Downstream adoption in framework reviews

Made [consumer guidance](workflow.md#downstream-adoption) part of implementation, builder handoff and verification so app teams can distinguish automatic benefits from migration work. The [glass guide](guides/glass.md) is the worked example. Its public examples passed a Flutter widget test for stable filter keys, hidden pages and resumed capture.

## [2026-12-30] ingest | First use and frame pacing

Added [first-interaction guidance for custom controls](reference/flutter.md#first-interaction-in-custom-controls), [glass startup and resume checks](guides/glass.md#first-use) and [release measurements](guides/quality.md#measure-component-interactions). The timing probe follows the animation after release and checks the actual selection. Keep the existing glass drawing geometry. Changing how the shader covered a pressed label shifted pixels in both Chrome and WebKit.

## [2026-12-30] decision | Protect input and the first frame of a returning row

The [Gallery host](reference/gallery.md) waits for release before preparing a neighbouring screen. Chrome traces showed a missing rounded clip tile on return to Variants. The [framed phone styles](../site/styles/phones.css) prepare the tilted neighbours during travel only. In a paired Chrome run at 2× scale the median Switch return gap fell from 36 to 24 ms. Continue checking the first material change separately as [part of performance review](guides/quality.md#measure-component-interactions).

## [2026-12-30] query | First tap and frame pacing

In three alternating runs of the [component benchmark](guides/quality.md#measure-component-interactions) on local Chrome 159 at 1440 × 900 and 2× scale, all 22 medians met the 50 ms task and 33 ms frame limits. These limits do not measure end-to-end input latency. Glass Date picker first-tap Event Timing varied from 48 to 80 ms, and an extra 200 ms wait before the first tap showed no median latency gain for either control. At 4× CPU slowdown, first material changes still produced tasks over 120 ms. Keep glass loading on demand and check actual target devices before making a speed claim for downstream apps.

## [2026-12-30] decision | Load the first live Stage alongside page setup

Direct entry to a live component now starts [the Gallery engine](reference/gallery.md#boot-and-views) after the head has finished parsing. This keeps the departing page's styles out of the engine's retained nodes. With that earlier start, an initial Glass Stage can request the lens during font registration without holding the view for it. Flat starts skip the shader. The [shared painter](guides/glass.md#first-use) drops an unused transparent foreground sampler and shares distance and colour calculations. Existing callers can rebuild without changing their APIs.

The [segmented control](chrome/overview.md#segmented-controls) sets the first glass handle in place before enabling label transitions. The [Related section](../site/lib/related.ts) animates chip colours only while visible. Both changes avoid repainting controls during the first tap. The [browser tests](../tools/gallery-desktop.test.mjs) also check hover, keyboard motion and slow loading.

In three alternating [shader probe](guides/quality.md#measure-the-first-glass-frame) runs against the prior build on local Chrome 159 with Skwasm at 1440 × 900 and 2× scale, the first bitmap transfer after the lens draw moved from a median 386 to 309 ms on Switch and 446 to 369 ms on Date picker. It preceded Stage readiness in all six new Glass samples. The first Flat to Glass change took 91 and 94 ms respectively, within 4 ms of the previous build. Synchronous shader checks capture only part of compilation. These numbers include browser work and do not establish native app performance.

In a separate [interaction comparison](guides/quality.md#measure-component-interactions), all 66 new samples met the 50 ms task and 33 ms frame-gap limits. Switch first taps held at a median 48 ms in both materials. Date picker first taps moved from 48 to 40 ms in both. One diagnostic pass at 4× CPU slowdown still showed 122 ms and 111 ms renderer tasks on the first material change, and a 111 ms gap during the Date picker theme wipe. Check slower devices before treating those transitions as resolved.

## [2026-12-30] decision | Material changes and GPU compilation

The [Gallery loader](reference/gallery.md#rendering-on-a-worker) lets Skwasm rasterize on a worker when the host supplies cross-origin isolation and shared memory. The local development server sends the embedding policy even on cached worker responses. Plain static preview keeps the single-threaded path. The Gallery locates floating controls within their keyed branches. The original page layout stays in place because an experimental shared layer sampled the previous Flat page for one frame under a Glass header.

[Gallery WebGL programs](../site/lib/gl-programs.ts) share shader stages within a surface. Edge and Afterlight can prepare the scene while the driver links. The [adoption guide](guides/glass.md#web-hosts-and-custom-effects) covers hosts and custom renderers. Existing Aura widgets, shader math, native Flutter builds and theme values are unchanged.

An isolated view now checks its own canvas before announcing readiness. A browser animation frame could arrive while the worker was compiling. In a 4× CPU slowdown check of direct Flat and Glass entries to Switch and Date picker, Stage announced readiness 1–13 ms after the first bitmap transfer. [View tests](../tools/view-pool.test.mjs) verify the bitmap and the cached artwork worker response in Chrome and WebKit.

In three alternating [material runs](guides/quality.md#measure-component-interactions) against the merged build on Chrome 159 at 1440 × 900, 2× scale and 4× CPU slowdown, both releases had isolation headers. On the first change to Glass, median longest main-thread tasks fell from 127 to 36 ms on Switch and 115 to 49 ms on Date picker. The first compositor gap peaked at a median 33 ms for each. Date picker still had 51 and 46 ms gaps returning to Flat and Glass. The first Flat tap on Switch took 48 ms by Event Timing, up from 40 ms. The [shader probe](guides/quality.md#measure-the-first-glass-frame) now follows the actual Stage bitmap and records additional lens variants. Fresh browser processes still share the operating system's GPU cache.

The final normal-speed check met the 50 ms task and 33 ms gap limits on all 22 interactions with each host configuration. In one additional 4× CPU run without isolation, the first Glass change still produced 132 ms and 113 ms main-thread tasks on Switch and Date picker. The worker benefit depends on host support. All 32 settled Chrome and WebKit scene captures matched the merged release. On WebKit with reduced motion, the picker can close before the new bitmap arrives. In the separate transfer check, the first returning Switch frame already had the correct material.

## [2026-12-31] ingest | Gallery publishing path

Documented [building under a host's sub-path](reference/site.md#gallery-publishing). The default and custom builds produced the same 220 pages. Chrome loaded the Switch page, its spec, Schedule and Playground under `/sites/example/aura/` with working links, fonts, artwork and live views.

## [2026-12-31] ingest | Optional gallery sections

Documented [publishing a product team gallery](reference/site.md#gallery-publishing) with `SITE_HIDE`. The default build kept the same routes. Omitting Review and Lab removed 19 pages and both Quality endpoints. Chrome verified the menu and search on Home, Switch and Playground at both the default and custom base paths.

## [2026-12-31] decision | Draft as the default gallery theme

The [gallery presentation](reference/site.md#presentation-themes) starts in Draft on a first visit. Saved preferences and direct preview links still take precedence. The live components keep their own light and dark settings.

## [2026-12-31] ingest | Gallery contrast

The [glass controls](chrome/contract.md) follow the surface under the masthead as it crosses the white Exploded drawing. In Chrome the selected section went from 1.18:1 to 13.73:1. Checked all 220 gallery routes and the 57 component pages with Exploded views. Added [rendered contrast checks](guides/quality.md#check-contrast-on-glass) for the section labels, icons and mobile search filters.

## [2026-12-31] ingest | Gallery navigation and select menus

Documented [section links and select menus](reference/site.md#section-links-and-select-menus). The component header reserves room for Back after a search and keeps the links still as the active section changes. Playground and Quality now open the gallery glass panel for single choices. Added browser checks for edge clicks, keyboard cancellation, dialog focus and applying a choice.

## [2026-12-31] ingest | Gallery search and return

Updated [finding a page](reference/site.md#find-a-page), the [search contract](chrome/contract.md) and [transition timing](reference/site.md#continuity). Search links directly to references and individual tutorials, preserves the selected design through history and uses the gallery's route timings. Verified unique browser titles across 220 routes and tested a 201-page product build under a custom base path.

## [2026-12-31] decision | Material feedback and visible Glass

The [Gallery dock](reference/gallery.md#rendering-on-a-worker) starts its fold before the Flutter material update. [Retained buttons](reference/flutter.md#first-interaction-in-custom-controls) subscribe to their interaction tokens. A fully frosted, unlit [lens field](guides/glass.md#first-use) on a flat rail can skip capturing the background until a thumb begins to open. Keep the existing shader and motion. Preparing the shader as the picker opened combined work into a longer first task in a single-threaded trial, so loading stays on demand.

Three paired [material runs](guides/quality.md#measure-component-interactions) per build on local Chrome 159 at 1440 × 900, 2× scale and 4× CPU slowdown showed median first Glass feedback changing from 80 to 40 ms on Switch and 88 to 40 ms on Date picker in plain preview. The respective longest main-thread tasks were still 122 and 121 ms. With worker support the longest tasks changed from 36 to 25 ms and 51 to 32 ms. Chrome and WebKit comparisons covered 64 settled captures and six frames of dock motion.

Two separate paired runs with the [bitmap probe](guides/quality.md#measure-the-first-glass-frame) showed similar first Glass delivery times before and after the change, around 230–245 ms. Letting the fold start first delayed the return to Flat by 9–14 ms and repeat Glass by 2–9 ms. The median peak frame gap on repeat Glass fell from 45 to 24 ms on Switch and 59 to 30 ms on Date picker in the regular runs. These measurements cannot establish a cold driver time or the speed of a physical low-end device.
