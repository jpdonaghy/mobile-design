[Aura wiki](../index.md) · [Playground workspaces](playground-workspaces.md) · [Feature design bench](../reference/feature-designs.md)

# Domain provenance in Playground

## Decision from 2026-12-20

Domain provenance belongs in Design from the first saved document. A designer needs to know where a value comes from, who can see it, what makes an action possible and which parts of the experience still need business support. The existing [Swap and cover bench](../../site/pages/features/schedule/requests/index.astro) demonstrates this need. The first [editable screen](../reference/gallery.md#review-a-domain-binding) now uses these sources. The [Cover journey](../reference/gallery.md#play-a-cover-request) now exercises the same evidence from an empty inbox through the manager event. The broader review workflow below remains the target.

## What belongs where

| Owner | Record once | Example |
|---|---|---|
| Domain catalog | Schemas, relationships, operations, workflows and the evidence behind each claim | A request identifies a shift. Whether its times are embedded depends on the service version. |
| Feature | The domain records and operations its designs can use | Schedule exposes shifts, requests, invitations and responses. |
| Design | Stable references, bindings, calculations, conditions, requirements, design decisions and proposed changes | A coworker must know the shift times before accepting. |
| Scenario | Synthetic records, simulated role, service version, available capabilities and outcomes | Sam views an incoming request while a required read is unavailable. |

Use the repository as the durable source. Adapt Schedule’s [existing catalog](../../features/schedule/requests/catalog.ts), [rules](../../features/schedule/requests/rules.ts) and [model](../../features/schedule/requests/model.ts) first. Keep one definition per fact or operation and let more than one design reference it. A design copy retains those references and gets independent sample records. A reusable part takes its provenance from the inputs connected at each use.

Keep raw captures, customer records and original system names outside the shared tree and the built site. Existing private aliases stay local. A clean checkout must support the entire review using sanitized evidence and fictional data. Git records who changed a claim. The underlying evidence explains why the claim is credible.

## What a binding must tell us

- **Meaning.** Give a fact a stable ID, description, value type, units or time basis, optionality and relationship to its parent. Record which operation supplies it and under which role, service version and circumstances. Restrict internal keys to joins and actions. An unknown source must remain visible as a gap.
- **Origin.** A displayed property can reference a fact, derive a value from named inputs, depend on a gap with a fallback, or belong to the interface itself. A derivation records its transformation. A row can have different origins for its label, hours, badge and button.
- **Evidence.** Distinguish schema declarations, observations, product decisions and design assumptions. Preserve the catalog’s seen, unseen and unchecked distinctions by service version. Record a safe source reference and revision or observation date where known. Mark unknowns explicitly. Neither a synthetic value nor a passing simulation proves that a service supplies it.
- **Behavior.** An action names the operation, actor, required permission, offer on this particular record, required inputs and limits. Describe success, refusal, stale responses, resulting state and which reads must refresh. Track the applicable [requirements](../../features/schedule/requests/requirements.json), [decisions](../../features/schedule/requests/decisions.ts) and any deliberate departure. Check the conditions again when the action runs.

## How it fits the existing editor

1. **Data** offers the feature’s domain alongside sample tables. Choose a business object or workflow and bring in just the fields needed. Map a column once. All uses inherit that mapping. Allow a designer to propose a missing field or action and describe its fallback without editing the shared contract.
2. **Inspector** follows the selected property or action back through its bindings. Show a short source summary and expand it for the evidence, conditions and consumers. A hidden action remains inspectable in Layers with the reason it disappeared.
3. **Flow** shows which operation a control triggers, which participants see the result, and the routes for success and failure. Screen navigation and a business state change can happen independently.
4. **Preview** carries over **As designed** and **Buildable today** from the bench. Reuse the same authored layers for both. A named review moment includes the chosen conditions. When a required fact is missing, use its declared fallback or explain why the action is unavailable. Do not silently fill the gap from a sample row.
5. **Checks** lets a reviewer start with a changed fact, operation or rule and see affected designs, layouts, instances, actions and review moments. Compare by stable ID and reviewed definition. Report changed meaning, missing dependencies, unsupported assumptions and conflicts separately. Allow unfinished drafts to save. A design with an unresolved blocker must not be presented as buildable for the affected path.

## First proof in Schedule

Open the [incoming request screen](../../features/schedule/requests/screens.ts) for Sam. The action depends on `may.answer`, `request.offers.answer` and the shift information Sam can read. The catalog maps `request.mayAccept` and `request.mayDecline` but marks both unseen on both services. The model’s first acceptance and coworker visibility rules come from owner decisions. The behavior after everyone declines is an assumption.

The existing bench produced the following results for both incoming Swap and Cover frames on 2026-12-20. These are simulations of an existing request. They do not establish whether someone can create a new one.

| Conditions | Sam’s shift information | Actions drawn |
|---|---|---|
| New service, as designed | The design follows the shift link | Accept and Decline |
| New service, buildable today | The required read is missing, gap 9 | Decline only |
| Old service, buildable today | The request carries the times | Accept and Decline |
| Reply permission removed, as designed | Shift information remains available | Neither |

**Open conflict.** [FR-SWAP-40](../../features/schedule/requests/requirements.json) and [the reply rule](../../features/schedule/requests/rules.ts) pair the actions. The screen withholds only Accept when the times are missing. [D6](../../features/schedule/requests/decisions.ts) addresses lost eligibility, which has a different cause. Keep the missing-times case open for an explicit decision. A valid reference to a rule does not prove the screen follows it.

Reproduce this by evaluating the coworker frames “Asked to swap” and “Asked to cover” with `still`, using `envAsDesigned()`, then `builtToday()`, changing the service and permission independently. Inspect the visible actions and `withheld`. Add these cases to the first Playground comparison. The existing [design checks](../../tools/designs.mjs) validate references and render frames. The new checks also need assertions about behavior, including what stays hidden.

## Acceptance tests for provenance

These findings describe the original simulation before the fixes. The [regression tests](../../tools/playground-documents.test.mjs) now exercise these cases in memory. No live service was involved.

1. **Trace the value actually rendered.** The [catalog](../../features/schedule/requests/catalog.ts) defines `shift.hours` as a supplied total. The [screen](../../features/schedule/requests/screens.ts) labels an interval calculation with that ID. Adding a synthetic total of 7.5 to Maya’s eight-hour Friday shift changed no displayed totals. Moving the end by one hour changed totals in 17 in-scope frames. Use deliberately different totals in tests. Show the value from the selected source or identify the calculation and its inputs. Trace transformations transitively. In ten frames, the formatted deadline names only `request.replyByShown` even though changing the request deadline changes the display. An impact check for the underlying deadline must find those uses.
2. **Recheck the operation at confirmation.** Capture the coworker’s confirmation callback, then change the [world](../../features/schedule/requests/model.ts) before invoking it. For both Swap and Cover, cancellation prevented acceptance. Removing reply permission or losing access to the shift times still let the simulated acceptance succeed. Test the same conditions when showing and executing an action. If they change, leave the request unchanged, refresh the view and explain why. Keep the origin of each condition visible, including design safeguards such as requiring readable times.
3. **Separate a seeded screen from a reachable workflow.** The bench can display a prepared incoming Swap while the new service lacks the read needed to start one. Run both a prepared moment and a full attempt from the start. Include the actual `builtToday()` settings. Opening every gap also disables the documented exception for gap 14, changing 13 of 47 in-scope frames. Keep that stress test separate. Report support for the specific operation, role, service and path. A rendered frame alone cannot establish end-to-end support.

If the source trail is incomplete, display **Unverified** with the missing evidence. Use **Blocked** for a known unmet prerequisite and **Conflict** for contradictory claims. Preserve the designer’s ability to save and explore all three.
