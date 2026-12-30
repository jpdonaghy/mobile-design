[Aura wiki](../index.md) · [Feature catalog](../catalog.md#features) · [Scene contract](../reference/gallery.md#scenes)

# Develop a feature

For a feature built from existing screens, the only new file is `features/<id>/feature.json`. A scene is a Flutter screen with named places for its components. Aura reads the definition to build the route, search entry, screen selector and device controls.

## Reuse screens

Start with [Schedule](../../features/schedule/feature.json). A new feature folder named `my-week` could contain this complete definition.

```json
{
  "name": "My week",
  "summary": "See the week ahead and open a day.",
  "screens": [
    { "scene": "schedule", "label": "The week" },
    { "scene": "schedule-day", "label": "A day" }
  ]
}
```

1. Pick a lowercase hyphenated folder ID. Use a different ID from existing search entries. Find scene names in the [scene list](../../site/lib/scenes.g.json). Use a unique base scene per screen, a short label and the order readers should see.
2. Run `npm run gallery:sync` and `npm run dev`. With a current Flutter bundle, a definition-only change needs no Flutter rebuild. The [shared validator](../../site/lib/authoring.ts) checks required fields, repeated scenes and device layout names.
3. Find the feature in search. Switch between screens. Check that inspection recognizes the visible components. Open [Schedule](http://localhost:4321/sub/path/features/schedule/index.html) as a worked example.

To update a feature, edit its existing definition. Keep the folder ID stable to preserve links. The [loader](../../site/lib/features.ts) reads all feature folders. `features/index.ts` is for separate design flows. In [Gallery quality](quality.md), select the feature and expand **Source files** to find the definition, preview and scene implementations.

## Create a real scene

Start from [the Schedule scene](../../packages/aura_gallery/lib/scenes/schedule.dart). Put the new Dart file in `packages/aura_gallery/lib/scenes/`. The hyphenated scene ID maps to an underscore filename. Declare a named `Scene`, list its slots and wrap the matching rendered components. Follow the [scene and overlay contract](../reference/gallery.md#scenes) for live controls and anchors.

Run `npm run gallery:refresh`, then add the scene ID to the feature and run the catalog check again. Verify the slots in [the scene lab](http://localhost:4321/sub/path/lab/scenes/index.html). A [component page](components.md) can also point at one of those slots.

## Connect a screen to its components

The [feature loader](../../site/lib/features.ts) reads the component IDs in registered scene slots. Every matching live component gains an **In the wild** link for this screen. Repeated slots count once. The preview uses the first matching slot, preferring the iPhone scene and then the first matching registered device layout. Illustrated `previewParts` alone supply no scene coordinates and do not create links.

Try [Step indicator](http://localhost:4321/sub/path/components/step-indicator/index.html#in-the-wild). Hover or focus **Schedule · A day**, open the link and check that **Made of** highlights the same component. Press Escape or Back to return. Check a second screen in Draft as well.

For a control that only appears after an interaction, use `Scene.targetOf(context)` to show an appropriate sample state during inspection. [Clock](../../packages/aura_gallery/lib/scenes/clock_shift.dart) shows a recorded punch for its punch list and next actions. Opening the live feature normally still starts with an empty shift.

## Supply device layouts

Map only the screens with a purpose-built layout. Use registered scene IDs in the screen’s `layouts` object. For instance, `"layouts": { "ipad": "week-wide" }` requires a registered `week-wide` scene.

| Key | Presentation |
|---|---|
| `scene` on the screen | iPhone and the default layout |
| `layouts.duo` and `layouts.cover` | Open and folded Duo |
| `layouts.ipad` and `layouts.portrait` | Landscape and portrait iPad |

[Device controls](../../site/lib/preview/devices.js) handle the frame, transitions and fallback. With no mapping or dedicated preview, the gallery identifies the iPhone fallback. Schedule also has a [custom preview](../../features/schedule/preview.js). An explicit scene wins. Confirm selection, fold, rotation, inspection and return navigation with the [desktop checks](verification.md#desktop-checks).

For a custom preview, list the slots available across both poses of each device. The [Made of inspector](../../site/lib/preview/anatomy.js) reserves room for those rows on desktop and shows the ones visible on the current screen. Include the current subview in `save()` and `restore()` so reversing a fold returns to the same content. To check this on [Schedule](http://localhost:4321/sub/path/features/schedule/index.html?device=cover), choose Live, go back to the week, start unfolding and immediately fold again. The week and its component list should stay together throughout.

## Explore a flow before implementation

Start working designs in a [local workspace](../start.md#run-the-local-playground-workspace). In [Feature designs](../reference/gallery.md#persistence-and-sharing) choose **New feature**, record the brief and save the design separately. Workspace saves stay outside the checkout, search and wiki catalog.

To maintain examples in the development Gallery, run `npm run dev`. **New feature** asks for a name, purpose and description. It creates a [workspace](../../features/equipment-reservations/workspace.json) marked **In design** and opens an empty guided design. You can also select an existing feature and save a blank design, an example or a copy. Run `npm run wiki:sync` after adding, removing or renaming one. The [library](../../tools/design-store.mjs) discovers saved designs for search, checks, the wiki catalog and any live feature page. It requires no custom page, domain adapter or registry entry for an ordinary design.

Use [Build a flow](../reference/gallery.md#build-a-flow) to connect real layers and records. Try the [Facilities repairs brief](../studies/facilities-repairs.md#written-brief) for [state and time bindings](../reference/gallery.md#edit-states-and-time-ranges) or the [Equipment reservations brief](../studies/equipment-reservations.md) from a new workspace before reading the two solutions. To release a live feature later, use the same folder and follow the normal screen requirements above. The [workspace decision](../decisions/playground-workspaces.md#features-before-the-first-live-screen) explains how links survive.

For business bindings, start with [Schedule’s adapter](../../features/schedule/domain.ts) and the [editor contract](../../site/lib/playground/provenance.ts). Put an optional `domain.ts` beside the feature definition. Reuse sanitized definitions and the actual simulation. Give each operation and fact a stable ID and a revision that includes its inputs. Use [Sam’s request](../reference/gallery.md#review-a-domain-binding) to verify the result. Run `node --test tools/playground-documents.test.mjs` and `node tools/designs.mjs --check`.

Use [Playground](../reference/gallery.md#rebuild-schedule-or-timecard) to assemble phone screens from Aura components, bind local records and compare the result with a registered feature. Follow [Schedule on Duo](../reference/gallery.md#rebuild-schedule-on-duo) to build a two-pane layout over the same records and check both cover views. Follow [Clock](../reference/gallery.md#rebuild-clock) to author states, timed actions and a running total. Follow [Pay](../reference/gallery.md#rebuild-pay) for multi-step forms, conditional steps, linked compositions and responsive previews. Use the [five collection exercises](../reference/gallery.md#exercise-collections) for editable records, calculated totals, linked details and batch actions.

Use the [feature design bench](../reference/feature-designs.md) for requirements, permissions, state transitions and missing data. Follow [Swap and cover](../../features/schedule/requests/screens.ts), register the design in [the design index](../../features/index.ts) and wire the [bench page](../../site/pages/features/schedule/requests/index.astro). Run `npm run designs` and `node tools/designs.mjs --check`. Keep external source names and private material out of the repository.

If a bench gains an editable version, [check which page Gallery quality measures](quality.md#check-which-page-a-design-opens) before interpreting a size warning.

### Assess feature design readiness

The [readiness review after Visitor passes](#feature-readiness-after-visitor-passes) led to [the Expense claims exercise](#expense-claims-from-an-empty-workspace). See [readiness after the Gallery update](#readiness-after-the-gallery-update) for the current limits and proposed next exercise.

At the 2026-12-28 review after Compose, the [catalog](../catalog.md#features) listed four registered features. All three saved Playground designs and the only [domain provider](../../features/schedule/domain.ts) belonged to Schedule. A [live feature definition](../../site/lib/authoring.ts) still requires at least one screen. The subsequent [Equipment reservations exercise](../studies/equipment-reservations.md) introduced design workspaces that can precede that screen.

The [guided exercises](../decisions/playground-workspaces.md#guided-design-review) tested adding components to a responsive screen. [Shift handover](../studies/shift-handover.md) tested creating, finding and changing records across screens. For a new brief, check whether someone can connect a list, detail and form from empty, recover from a failed action, save, and let another person reopen and exercise the result. Record where the designer needed outside instructions, sample data or a new business capability.

Keep the evidence separate. [Editor checks](../reference/gallery.md#check-a-playground-design) can be clear on an empty screen. The [repository checker](../../tools/designs.mjs) tests document integrity and reports references for the hand-written bench. A reviewer still needs to exercise the intended outcomes in Preview. Use [review points](../reference/gallery.md#review-points) where they can reproduce the starting conditions, and describe any remaining manual steps.

#### After Phase 5, test the whole journey

On 2026-12-29 three red teams assessed `b22ee5d`. One designed from a written brief and an empty workspace, one revised existing features and one reviewed the engineering handoff. The [local collaboration exercise](../decisions/playground-collaboration.md#local-collaboration-exercise--2026-12-29) supports a pilot with designers working on queues, forms and approvals. Before treating a feature as ready for engineering, test a new record from creation through the next person's decision. Use fictional data in a disposable local workspace.

| Exercise | Evidence at this revision |
|---|---|
| Require a reason for declining a visitor pass | A designer built five screens in Guided design. The [related form](../../site/lib/playground/journey.ts) saved a reason, changed the pass to Declined and kept the reason after resubmission. [New related table](../../site/lib/playground/journey-panel.ts) skipped the role picker. The simulated employee could decline their own pass. Reception could use the original **Decline** without a reason. Checks reported no issues. The Inspector can restrict the form, but the [approval check](../../site/lib/playground/checks.ts) only counts direct record actions toward the two required outcomes. |
| Compare a sample with a new record | In the [order approval example](../../tools/playground-proposal-operations.test.mjs), Checks returned no issues. In Chrome the sample Cart offered **Ask**. A new order for nine Boxes had no status and no **Ask**. In **Data**, setting [New row default](../../site/lib/playground/tables.ts) for Status to Draft before creating Boxes restored **Ask**. After the buyer requested approval, the lead could approve or decline Boxes. The [proposal commands](../../site/lib/playground/proposal-operations.ts) can supply sample cells but lack a field default setting. |
| Change a rule and check its effect | In [Repair desk](../../features/facilities-repairs/repair-desk/design.json), change **Reopen repair** to write Resolved when already Resolved. **Loose handle** displayed “Repair reopened” and still offered the action. Writing Working instead changed the state. [Checks](../../site/lib/playground/checks.ts) reported a stale point in both cases. The [guided builder](../../site/lib/playground/journey.ts) already guards against writing the same state when creating a change. |
| Follow a decision through screens | Search located **Reopen repair**. [Flow](../../site/lib/playground/flow.ts) showed routes to forms and omitted the local action that changes status in place. [Saved screen states](../../site/lib/playground/studio.ts) let the designer inspect Offline and long labels on a tablet. Entering Preview started a fresh session. |
| Give a reviewer the actual task | Across the [seven saved designs](../catalog.md#features), the [fixed review picker](../../site/lib/playground/decision.ts) offered none of the ten record create or edit forms as starting actions. Repair desk offered **Start work** and **Reopen repair**. [Fixed reviews](../../tools/workspace/reviews.ts) require two alternatives. Ordinary [review points](../reference/gallery.md#review-points) follow the receiving design and require finishing the current form. |
| Check the engineering summary | Changing **Offer Undo** or switching from Immediate to Offline once on **Reopen repair** left the [change summary](../../site/lib/playground/review-handoff.ts) empty. Retry instructions changed in the second example. In [Preview](../../packages/aura_gallery/lib/src/playground_actions.dart), verify what happens to the record and the available actions after a failure, retry or Undo. |
| Combine separate edits to one list | Changing just the heading in one copy and the empty message in another triggered one [whole-layer conflict](../../site/lib/playground/collaboration.ts). Choosing either side lost the other wording change. Keep explicit choices for competing action rules while investigating independent copy edits. |

**Acceptance brief for Visitor passes**

Give a designer an empty workspace and a brief. An employee enters a visitor, host and date. Reception approves or gives a required reason for declining. The employee corrects the pass and resubmits it. Keep every earlier reason attached to the right pass. Use a second pass for the same host to catch accidental changes.

1. Let the designer require input for a decision and choose who can make it. Ensure only Reception can decline, no path accepts an empty reason, and approval needs no reason. Declining twice with a correction between decisions should create exactly two entries. Save the status and reason together.
2. In Flow, show each role, condition, write and next action. Flag changes that always write the existing value and missing initial states that prevent the first action. Link to the setting. Apply the same checks to optional external proposals.
3. Have a fresh reviewer replay a single pinned journey, including invalid input, decline, correction, resubmission, approval and retry. Check the expected state, history and next actions after each step. Confirm the second pass stayed unchanged. Repeat on phone and tablet at 150% text.
4. Change one rule. Replay the original unchanged, rerun against the new revision and show the engineer which expectation changed. Keep the [paired comparison](../reference/gallery.md#compare-a-decision) available when there is a real alternative.

#### Visitor passes from an empty workspace

The [browser exercise](../../tools/workspace/visitors.mjs) starts with the written brief above, a new local database and an empty canvas. Build the list, details, [approval with history](../reference/gallery.md#decisions-with-a-required-reason), correction and creation forms through Guided. Use a sample pass and a newly submitted pass for the same host. Clear the initial status, follow the warning back to Data, restore Draft and trace the request through [Flow](../reference/gallery.md#map-a-feature).

In the local exercise, two fresh reviewer profiles reproduced [the recorded journey](../reference/gallery.md#record-a-journey) on phone and tablet at 150% text. Both matched 13 steps including invalid submission, Offline once, retry, a blank reason, two declines with distinct reasons, two corrected dates, resubmission and final approval. Switching roles while entering a reason abandoned that answer. The two reasons appeared once each on the intended pass. The other pass kept its original status and date. After changing the response to Immediate, the pinned revision still matched. The latest revision first differed at step 3, which now entered Pending instead of offering Retry.

For a negative test, try another action that writes approval as the requester or an ordinary form that writes directly into history. The [shared write checks](../../site/lib/playground/checks.ts) flag those routes and prevent them in Preview. [Proposal tests](../../tools/playground-proposal-operations.test.mjs) cover secondary writes and history removal. These prototype constraints help designers test the brief. An implementation still needs service-side authorization. A scripted reproduction also leaves discoverability for uncoached designers to test.

#### Feature readiness after Visitor passes

At `abd213a` on 2026-12-29, [Visitor passes](#visitor-passes-from-an-empty-workspace) demonstrated that a designer can build, save and hand off a local, role-based task with corrections and a decision history. Use this for a pilot with bounded workflows. A successful replay verifies the observations in the [journey contract](../../site/lib/playground/journey-contract.ts). It does not yet establish that every rule or layout survived an edit.

| Task | Evidence from the merged version |
|---|---|
| Check a rejected submission | In Chrome on phone at 150% text, submit the empty **Report a problem** form in [Repair desk](../../features/facilities-repairs/repair-desk/design.json). Making Room optional reduced the visible errors from four to three. The revision diff showed the change. Both [form attempts](../../packages/aura_gallery/lib/src/playground_forms.dart) produced identical checkpoints that passed storage validation and matched. Changing **Reopen repair** from Resolved to Working hid the action on **Loose handle**. The player emitted no step for the missing action, so the [comparison](../../site/lib/playground/journey-panel-review.ts) had nothing to evaluate. |
| Route an expense claim | In a blank Chrome workspace the designer configured Distance as required for Mileage via **Show when** in the Inspector. [Flow](../../site/lib/playground/flow-actions.ts) listed the field as required without its condition. With numeric Amount and `>500` in **Also matches**, Checks reported “No issues found” across four screens. The browser exercise stopped there. In a separate model test, 499, 500 and 501 all failed the [literal match](../../site/lib/playground/checks.ts). [Preview](../../packages/aura_gallery/lib/src/playground_records.dart) uses the same equality rule. A [maximum total](../../packages/aura_gallery/lib/src/playground_actions.dart) can block a write but cannot route it to a different queue. |
| Return a claim from two stages | With separate roles, queues, waiting states and histories, giving both decline actions the result Returned caused [decision protection](../../site/lib/playground/checks.ts) to block both. Giving Finance a distinct return status cleared the conflicts. The [engineering handoff](../../site/lib/playground/review-handoff.ts) identified the required reason and history write. The [scoped assistant rule](../../tools/workspace/action-context.ts) reported the status write, guards and confirmation but omitted the answer requirement and history write. |
| Compare a task across layouts | In memory, one wording change on Repair desk revised four fields across two screens. Switching the queue layout changed one other setting and kept records intact. [History](../../site/lib/playground/revision-panel.ts) displayed a phone-sized preview below the [700 px layout threshold](../../packages/aura_gallery/lib/src/playground_screens.dart). The [paired picker](../../site/lib/playground/decision.ts) offered Start work and Reopen repair and none of the four forms. [Long labels](../../site/lib/playground/studio.ts) turned one button into “Resolve repair for this pay period”. |

**Recommended exercise — Expense claims**

Start with an empty workspace. An employee enters a date, category and amount. Mileage requires distance. A manager reviews every claim. Only amounts above 500 go to Finance for a second review. Either reviewer can return a claim with a reason. The employee corrects and resubmits it. Preserve every decision on the right claim.

1. Make a replay name the failed field and rule, or the unavailable action and affected record. Keep unsubmitted answers private. Remove one required field while another still fails and change a guard so the first action disappears. A fresh reviewer should see each difference and still be able to replay the original.
2. Give Guided, Inspector, Flow, Preview and proposals the same typed comparisons and staged decisions. Check 499.99, 500 and 500.01. Return the same claim from each stage, correct the amount across the threshold and verify the second claim stays unchanged. Keep self-approval blocked. A scoped rule can describe required input and a history write without revealing any answers.
3. Compare two pinned versions of the whole task on phone and tablet at 150% text. Use realistic short and long content. A teammate should be able to share a specific step, its two revisions and the decision with engineering. Reuse [fixed review feedback](../../site/lib/playground/review-panel.ts) and the existing Aura layouts.

#### Expense claims from an empty workspace

The [browser exercise](../../tools/workspace/expenses.mjs) starts with the brief above, a new local workspace, a blank design and no rows. Use [Guided](../reference/gallery.md#conditional-answers-and-a-second-review) to create Claims, its list, detail, add and correction forms, then one staged request. Use Employee, Manager and Finance as preview roles. The exercise uses Mileage, Meal and Lodging as sample categories. In both forms, set Amount to Dollars with a minimum of 0.01. Dates use the [Gallery calendar](../../packages/aura_gallery/lib/src/persona.dart). **Flow → Actions** should explain when Distance is required and show where a manager can send a claim. No Expense claims example or imported design is needed.

| Try in Preview | Expected result |
|---|---|
| Select Meal, then Mileage. Submit without the required answers. | Only Mileage asks for Distance. Each missing field is listed on the rejected step. |
| Submit a Mileage claim for 499.99. | The manager can approve or return it. Keep this claim for the record identity check. |
| Submit another Mileage claim for 500.01. Return it as Manager, correct it to 502.01, forward it and return it as Finance. | Each return requires a reason. Both stages share one history on the second claim. The employee cannot act for either reviewer. |
| Change the second claim to Lodging and 500.00, then resubmit. | Distance clears. The manager can approve exactly 500 without Finance. The first Mileage claim retains its original distance and history. |
| Approve a 500.01 Meal. Try a separate employee action that writes the approved state. | Only Finance can finish after the manager forwards it. Checks flags the shortcut and Preview blocks it. |

In independent local reviewer sessions the original phone and tablet recordings each matched all 20 steps at 150% text. Making Distance optional caused step 1 to report a validation difference while Amount and Date still failed. Restricting Submit to Returned made step 3 unavailable because the selected record was in Draft. A [failed step link](../reference/gallery.md#record-a-journey) still opened the first two revisions after the third save. The [separate removal exercise](../../tools/workspace/journey-failures.mjs) covers a missing form, a manual blockage and rejected draft privacy. See [repeatable checks](verification.md#playground-checks).

The [side-by-side exercise](#compare-expense-claims) covers the third recommendation.

#### Compare Expense claims

The [second exercise](../../tools/workspace/expense-comparison.mjs) starts from the same written brief with an empty local workspace and no authored records. The question for review is how to help employees correct a returned mileage claim. Use [Compare journeys](../reference/gallery.md#compare-two-journeys) after recording both revisions on phone at 150% text.

- **A · Compact** uses a short manager note and keeps the list beside the details on tablet.
- **B · Guided** adds guidance to Distance, explains why the manager returned the claim and uses the full screen for details on tablet. An extra rejected submission before entering the category makes this a ten-step recording alongside A’s nine steps. The approval threshold and reviewer roles stay the same.

**Recorded evidence.** Check that the extra rejection appears only in B. A’s step 5 and B’s step 6 are the manager returning the claim. Expand both to read the different reasons. The correction and Finance approval should still line up. The [model tests](../../tools/playground-journey-comparison.test.mjs) also cover inserted retries, changed thresholds and subsequent claims.

**Live replay.** Both runs matched the original phone recordings. At tablet size and 150% text, the split view in A also offered **Add claim** at steps 3, 6 and 7. All nine steps were checked. The underlying writes and selected records agreed. B matched all ten steps. This is a visible difference between the layouts that the reviewer can weigh against the convenience of the list.

**Handoff.** Open B’s step 6 as a fresh reviewer, comment on the space available for the return reason and have the author choose B with a rationale. In this exercise the guidance and room for the correction were more useful than keeping the list visible. This choice applies only to the disposable exercise. After a third save, check that an engineer can still open the two original revisions, the decision and the tablet view. The [verification instructions](verification.md#playground-checks) cover a repeat run.

#### Feature readiness after journey comparison

At `69d914b` on 2026-12-29, the red teams found enough support to pilot list, detail, form and staged approval designs locally. In Chrome, a designer started [Expense claims](#compare-expense-claims) from empty. A reviewer could reopen the correct manager return on A5 and B6 at tablet size and 150% text after a later save. Treat a choice as a design preference. Check the rules and paths separately before estimating or building the feature.

**First, protect the decision and the handoff.** Repeat these checks in [Compare two journeys](../reference/gallery.md#compare-two-journeys).

- Follow a tablet comment while the phone preview is active. The [selector](../../site/lib/playground/journey-comparison-panel.ts) showed Tablet with an **Apply preview** prompt. Chrome still allowed **Choose B**, and the decision and handoff recorded Phone. Require the author to apply or revert pending changes before copying a step link or deciding.
- Open the discussion as an author, then add a Finance concern as a reviewer. In a disposable local PostgreSQL workspace, the [decision service](../../tools/workspace/journey-comparisons.ts) accepted the choice before the author saw the new comment. If feedback changes, show the new discussion and preserve the draft rationale for confirmation. Keep later comments distinct from feedback available at the decision.
- Change only the Amount minimum to $75 and record two successful submissions above it. The comparison showed the rule change. The [copied checklist](../../site/lib/playground/journey-comparison.ts) said “Save the form” and omitted both the minimum and the requirement for Distance on Mileage. Include the brief revision, chosen rules and untested cases. An engineer should know to try $74.99, $75 and Mileage without Distance, and which outcomes the recordings actually demonstrated.

**Next, test related records and rules from empty.** Give a designer this brief. An employee enters two trips to London. Each has departure and return dates and its own editable list of legs. A manager can return a trip for corrections. Finance must review trips costing more than $500. Lock the legs during review.

The design team built Trips and Legs with the supported authoring model. Running the [Dart list and total calculations](../../packages/aura_gallery/lib/src/playground_records.dart) against the design kept the lists separate. Trip A's $200 and $300 legs initially totaled $500. Adding a $900 leg to B made both totals $1,400. The [total controls](../../site/lib/playground/catalog.ts) offer literal filters, and [approval routing](../../site/lib/playground/journey.ts) needs a field on Trips. The [date validator](../../packages/aura_gallery/lib/src/playground_forms.dart) checks individual answers. Two required dates could pass Checks with the return before departure.

- Offer a total for the selected parent's related records and use that same value for display and routing. Keep whole-table totals available. Verify $500 for A and $900 for B. Return A, change $300 to $300.01 and resubmit. Only A's route should change. Preserve its review history and prevent editing a leg while its parent is pending.
- Compare two answers on create and edit. Reject a February 12 return for a February 17 departure, retain the draft and leave stored records untouched. Accept a same-day return.

**Then test people within a role.** In a separate blank design, claims for Lee and Sam had different managers. The same Employee could submit both, and the same Manager could act on both. A literal name filter could narrow one queue. The [preview roles](../../site/lib/playground/model.ts) and [action checks](../../packages/aura_gallery/lib/src/playground_actions.dart) need a way to express “my requests” and “assigned to me” with sample people. Test two employees and two managers without duplicating screens. This concerns the simulated feature only. Workspace permissions are separate.

**Make iteration easier.** The [recording picker](../../site/lib/playground/journey-panel-review.ts) starts at the latest revision. Try recording revisions 1 and 2 after saving 3, keeping 3 current. Opening B6 selects the evidence while both live previews start at step 1. Provide an expandable, read-only view of the recorded step and a path to inspect the corresponding current layer, with a clear message if it moved or disappeared. Keep live replay independent.

#### Whole Playground review

On 2026-12-29 three additional red teams tested direction, implementation and usability on `69d914b`. Do the following work before expanding the [feature exercise](#feature-readiness-after-journey-comparison). These are recommendations. The tests describe the current build.

**Keep the feature designer within Aura.** The [product boundaries](../decisions/playground-collaboration.md#product-boundaries) still hold. An author built Lost items from a blank local workspace in Chrome, connected list, details and an add form, changed help text, undid and redid the change, saved and reopened the design. A designer can do this with all assistant access disabled. Keep the [shared operations](../../site/lib/playground/operations.ts), [proposal path](../../site/lib/playground/proposal-operations.ts), editable documents and Flutter preview. A scan of the 79 editor modules found no direct runtime import cycles. Keep the local storage boundary and optional external tools. Defer hosting, a component sandbox and additional business capabilities.

1. **Protect work and the final choice.** In Chrome, reload a filled New feature form before creating it. The brief disappeared without warning. A reviewer could cancel leaving an unsent B6 comment inside [Compare & review](../../site/lib/playground/review-panel.ts), but reloading discarded it. In [Build a flow](../../site/lib/playground/journey-panel.ts), configure a create form, switch to Show a list and switch back. The chosen fields and label reset. Extend the [leave checks](../../site/lib/playground/library.ts) to unfinished work, preserve compatible choices and warn before discarding the rest. Avoid silently persisting private comments. Retest the stale feedback and pending device cases above.
2. **Make the same rule mean the same thing everywhere.** In the model, adding `500.001` to Number and then switching Amount to Dollars passed [Checks](../../site/lib/playground/checks.ts) after round-trip. Applying the unchanged [Data](../../site/lib/playground/data-operations.ts) then failed. Reversing the order caught the error immediately. Plain numbers `501` and `+501` passed Checks but only the former offered the Finance route in the [action model](../../site/lib/playground/predicates.ts). Switching Number to Dollars appeared in the document diff but none of eight compared steps identified the [validation change](../../packages/aura_gallery/lib/src/playground_forms.dart). Share a field's effective rules across entry, diagnostics, comparison and handoff. Test both edit orders and the same values in TypeScript and Flutter. Add fast contract cases to the [gates](../../tools/gates.mjs) and retain the [local browser and database suite](verification.md#playground-checks).
3. **Make the next action visible.** The [local launcher](../../tools/workspace/start.mjs) opens Time off. The first prominent save action in an empty folder is for that example. Start the local author at the existing workspace entry, prioritize New feature or Recover and label temporary studies. Keep Gallery links intact. In review, distinguish comparing actions from comparing journeys, and show feature, revision and decision status. Verify that two features with equally named reviews can be told apart before opening either.
4. **Keep selection, editing and feedback together.** At 1280 × 720, reaching Content from the selected Location field took 20 forward Tabs. Applying the flow left focus on the document body. At 390 × 844, selecting the layer left the Inspector 642 pixels above the viewport and the preview farther up. The [narrow layout](../../site/styles/playground.css) had no horizontal overflow. Return focus to the edited layer, give keyboard users a direct path to its Inspector and offer a short route back to Preview at narrow widths. Use the same name in [Layers](../../site/lib/playground/editor.ts) and the [Inspector](../../site/lib/playground/catalog.ts) for the same form.

**Release exercise.** Give a fresh designer the Lost items brief with a name and location for each item. Have them start, interrupt an edit, recover, correct wording and review it with a second person. Run once with only the keyboard and once at tablet width. Repeat Expense claims with a changed amount rule and incoming feedback. A reviewer should be able to explain which revision, step, device and rules were considered, what remains untested and how to get back to the editable design. Keep this test independent of any particular assistant or hosting service.

#### Readiness after the Gallery update

On 2026-12-30 three red teams assessed `8da1b27`. Pilot a feature locally when it fits [lists, details, forms and role-based decisions](../reference/gallery.md#build-a-flow). The [previous review](#whole-playground-review) predates the Inspector shortcuts, flow drafts, [feedback checks](../decisions/playground-collaboration.md#review-the-latest-discussion--2026-12-29) and [form rules in handoff](../../tools/playground-journey-comparison.test.mjs). This assessment used an empty-workspace browser exercise, shared editing operations and recorded journey examples. It does not establish how quickly a new human designer can work independently.

**Check what changes on submit.** In Chrome, an author built a class list, details and a related enrollment form from blank. The designer could require a positive seat count, but [updating the class from that form](../../site/lib/playground/journey-panel.ts) offered only a fixed text value. Starting with one remaining seat, Preview accepted Lee and then Kaya, still showed one seat and offered Enroll again. Let the designer state the expected result before recording a journey so a replay can expose that error.

**Check the guidance against the design.** The [generated list](../../site/lib/playground/table-setup.ts) showed a bare “1” where the detail showed “Seats left 1”. After connecting the detail, the [screen guide](../../site/lib/playground/editor.ts) still asked the author to connect it. Use the same available actions as [Build a flow](../../site/lib/playground/journey.ts) and offer a link to the existing detail.

**Check which records a rule reads.** In a separate supply request model, one request had no lines and the other had one. The [related list](../../packages/aura_gallery/lib/src/playground_records.dart) follows the selected record. Calculated total and the [minimum row check](../../packages/aura_gallery/lib/src/playground_actions.dart) read the table without that link. A line on B can therefore satisfy A’s minimum. The [fixed action picker](../../site/lib/playground/decision.ts) excludes actions with a row minimum. Verify those actions in review as well as in Preview. Preserve explicit whole-table calculations when adding a selected-record option.

**Repeat the travel brief [from the earlier assessment](#feature-readiness-after-journey-comparison)** with these release checks.

1. Start with two trips named London. Add a $900 leg only to B. A must show zero and remain ineligible for submission. Add $200 and $300 to A. Only B goes to Finance. Return A, raise the second leg by one cent and resubmit. A now goes to Finance too. Lock existing legs during review and retain the return history.
2. Try a return before departure and then a same-day return. Keep invalid drafts editable. Try entering `500.001` before and after choosing Dollars. At this revision the first order passes [Checks](../../site/lib/playground/checks.ts) and fails unchanged [Data](../../site/lib/playground/data-operations.ts). Plain `+501` passes [numeric entry](../../site/lib/playground/model.ts) but fails [ordered comparisons](../../site/lib/playground/predicates.ts). Require consistent action availability or an actionable error across editing, proposals, Preview and replay.
3. Move the threshold from $700 to $500. The [Expense claims fixture](../../tools/playground-journey-comparison.test.mjs) uses $900.57 twice. All eight steps can still match. Ask an engineer to distinguish recorded results from untried cases at $500, $500.01 and $700 using the [copied handoff](../../site/lib/playground/journey-comparison.ts) alone. Identify feedback that arrived after approval.

Repeat the count check with two classes and one remaining seat. Show a labelled quantity, keep the second enrollment out and restore the seat on cancellation. A general solution should serve both briefs through the same ordinary controls. Then try two people in one [Preview role](../reference/gallery.md#preview-roles) and carry a chosen rule into a later draft without losing an unrelated wording edit. Today [recording](../../site/lib/playground/journey-panel-review.ts) starts at the latest save. [Journey approval](../../tools/workspace/journey-comparisons.ts) records a decision and [single-action adoption](../../site/lib/playground/decision.ts) can change a compatible outcome.

#### Travel requests from an empty workspace

The [earlier assessment](#readiness-after-the-gallery-update) describes the starting point. Repeat the [Travel requests exercise](../../tools/workspace/travel.mjs) with its written brief in a new local workspace. Use [Build a flow](../reference/gallery.md#build-a-flow), [Data](../reference/gallery.md#calculate-with-related-records) and ordinary Inspector settings. Save the design with empty tables. Enter both trips in Preview. The [class enrollment exercise](../../tools/workspace/training.mjs) uses the same calculations with different names and rules.

| Try | Check |
| --- | --- |
| Reverse the dates on creation, then on an edit | Keep the draft and reject the write. Accept the same day. |
| Create two London trips, put a $900 flight on the second | The first shows $0.00 and cannot submit. Its list is empty. |
| Add $200 and $300 to the first | A manager can approve or return it. The second trip still requires Finance. |
| Return the first with a reason, change $300 to $300.01, resubmit | Send it to Finance and retain the manager’s reason. Try to edit an existing leg while waiting. |
| Return the second from Finance, correct its total to $500, resubmit | The manager can approve it directly. Each trip keeps its own history. |
| Enroll in a class with one seat left, cancel, undo, cancel again | Enrollment closes at zero, reopens on cancellation and never changes the other class. |

Declare the expected date errors and decisions at $500 and $500.01 before [recording](../reference/gallery.md#record-a-journey). Repeat on tablet. Give a second participant the pinned phone link. A matching replay can still have untested paths. The [Expense claims comparison](../../tools/workspace/expense-comparison.mjs) checks the copied handoff for untried amounts and feedback added after approval. [Fast checks](verification.md#playground-checks) cover rounding, reversed dates, schema changes and selected-record calculations. These scripted exercises verify task completion. We still need to measure how quickly an unaided designer can learn the controls.

#### Readiness after Travel requests

Three reviews of the merged Travel build (`8548f5f`) support using Playground for feature walkthroughs with sample data. A loaner desk built from a blank workspace kept two identically named items separate through checkout on phone, correction and return on tablet, then a return to phone. Saving two checkpoints, comparing and restoring worked. Preview transactions are temporary. [History](../../site/lib/playground/revision-panel.ts) renders the saved design. Retest switching tables in [Build a flow](../reference/gallery.md#build-a-flow) with a half-finished form and a parent link.

Work through the remaining risks in this order.

1. **Keep writes consistent.** In a training waitlist exercise, [Preview](../../packages/aura_gallery/lib/src/playground_fields.dart) permitted deleting a class with linked enrollments. [Review capture](../../site/lib/playground/record-review.ts) then rejected the missing parent. Reducing capacity below existing enrollment produced a negative [remaining count](../../site/lib/playground/calculations.ts). Try both edits through Data and Preview. Preserve the last valid records and show the same explanation in Checks and capture.
2. **Make review evidence reliable.** One blank Expense submission showed three required errors. The [report](../../site/lib/playground/journey-expectations.ts) credited only one, matched another against the corrected submission and left the third untested. Check several errors and no writes together, then score the retry separately. In the threshold exercise above, an offline attempt at $500.01 could remove a routing gap. Keep untried cutoffs visible in [replay](../../site/lib/playground/journey-panel-review.ts) and retain the former cutoff as context in the [approved handoff](../../site/lib/playground/journey-comparison.ts). Let reviewers navigate to failed checks even when the actions match.
3. **Model people and record rules.** [Roles](../../site/lib/playground/decision.ts) let two managers see both requests. Try two employees and two assigned managers, one remaining seat and two classes with the same title. Preserve cancelled and waitlisted records without consuming a seat, then promote one person. The loaner exercise also needs an overdue rule relative to today and an asset tag that must be unique while checked out.

#### Test a change and a handoff

The initial follow-up review used three exercises in Chrome. The [Facilities repairs study](../studies/facilities-repairs.md), [Equipment revisions](../studies/equipment-reservations.md#revise-the-flow) and [review points](../reference/gallery.md#review-points) show the subsequent fixes for all three exercises. In [Workshop desk](../../features/equipment-reservations/workshop-desk/design.json), retry, conflict handling and coordinator decisions worked in one session. The observations below describe the editor before those fixes. Use a disposable copy for the edits.

**Build a repairs desk from an empty Guided design**

- Add tickets with a requested completion date. Details showed the date, but [Create and Edit](../../site/lib/playground/journey.ts) omitted it.
- On a resolved ticket, compare **Start work** and **Edit**. The [record action](../../site/lib/playground/catalog.ts) could restrict Start work to open tickets. The generated Edit button had no equivalent row condition and the [form](../../packages/aura_gallery/lib/src/playground_forms.dart) still saved edits.
- Filter a collection of notes by the selected ticket’s room. Open a create form from the ticket and enter just the note. The form reported success but the new note did not appear. Removing the filter revealed the [new row](../../packages/aura_gallery/lib/src/playground_data.dart) with no room. To test a ticket-specific link, use two tickets in the same room and check that only the chosen ticket receives the note.

**Revise a working reservation flow**

- Change **Request camera → New value** from Pending to Submitted. [Build a flow](../reference/gallery.md#build-a-flow) copies the waiting value into several rules. After requesting C1 at 13:00, the queue was empty, Withdraw was missing and 14:00 was available. [Checks](../../site/lib/playground/checks.ts) stayed clear.
- Separately, shorten N1’s first offer by changing End to 10. After booking, the [conflict rule](../../packages/aura_gallery/lib/src/playground_actions.dart) released 10:00 while Pickup still read 09:00–11:00.

**Hand off a decision or a failure**

In the original exercise, we requested C1 at 13:00, opened **Coordinator review** and added a point. Playing it reopened an empty queue. A point taken after the first failed N1 reservation reopened the correct offer with **Reserve projector** instead of **Retry**. The test simulated a writable library in memory. At the time, [review points](../reference/gallery.md#review-points) reopened ordinary designs with their original records. [Sam’s swap invitation](../reference/gallery.md#review-points) could already replay Schedule operations and restore Sam as the participant.

Now use the [saved handoffs](../studies/equipment-reservations.md#review-a-handoff) to try both points in a fresh tab. Repeat the [reservation exercise](../studies/equipment-reservations.md#replay-the-exercise) after a change. Verify who can act, which records change and what the next person sees when opening the review link from a fresh session.

## Challenge an approval flow

On 2026-12-28 a reviewer used an empty Guided workspace and a written brief. Show two vehicle trips. A driver requests one trip, a dispatcher approves or declines it and the driver sees the result. Hand off a pending decision to another reviewer. The reviewer used the editor with a temporary, in-memory library. Both outcomes, switching roles during confirmation, Undo and Redo worked. Try the [Playground checks](verification.md#playground-checks) after changing the shared controls.

| Change one thing at a time | What to verify |
|---|---|
| Request approval on Status while it is Open. Try adding Status equals Open as a second condition. | [Build a flow](../../site/lib/playground/journey-panel.ts) excludes Status from the second choice. The queue must still match the record after submission. |
| Remove the only route to the dispatcher’s queue, then restore it through another screen. | [Checks](../../site/lib/playground/checks.ts) flags the disconnected request and accepts a connected path the dispatcher can use. A standalone sketch remains informational. |
| In Workshop desk, change the occupied outcomes to Pending and Declined. Then try reserving all matching projector slots. | [The approved state](../reference/gallery.md#edit-states-and-time-ranges) must be occupied. The two overlapping N1 slots block the batch. Shorten the first two slots to end at 10 and 11 to allow the batch. |
| Open details for a repair note and add an edit form. | Only the note is editable. After saving it, check both tickets in the same room. The [automatic link](../../tools/playground-related.test.mjs) stays with its original ticket. |
| Save a search for Pending and rename that state. Separately, remove the confirmation on Approve. | [Review points](../reference/gallery.md#review-points) flag the changed example. Replace the point and verify the same link on a fresh build. |

## Compare feature design with Figma

This assessment uses Playground at `dfd6527` and Figma’s published capabilities on 2026-12-28. Assume a designer has the approved Aura library in Figma Design and access to prototyping and Dev Mode. The [feature design boundary](../decisions/playground-workspaces.md#feature-design-in-playground) leaves component construction, tokens and custom styling out of scope. The comparison uses a Playground walkthrough and Figma documentation. It does not measure authoring speed.

**A decision the team needs to see.** In both [Facilities repairs designs](../studies/facilities-repairs.md#what-the-teams-built), open the resolved **Loose handle** ticket in Office 3 in Preview. Choose **Reopen repair**. [Repair desk](../../features/facilities-repairs/repair-desk/design.json) returns it to **Open** and offers **Start work**. [Maintenance log](../../features/facilities-repairs/maintenance-log/design.json) puts it **Underway** and offers **Finish repair**. Both preserve their resolution note and both pass [Checks](../../site/lib/playground/checks.ts). Should the team triage a failed fix again or resume work immediately? The designs answer differently. Each has its own records, so reviewers also need to see which starting details differ.

| Designer’s task | What Playground supports | Where the tools differ |
|---|---|---|
| Explore alternatives and explain a journey | [Save a copy](../reference/gallery.md#persistence-and-sharing), edit a route in [Flow](../reference/gallery.md#map-a-feature), and hold to compare a [screen state](../reference/gallery.md#try-screen-states) with the original. | Figma [sections](https://help.figma.com/hc/en-us/articles/9771500257687-Organize-your-canvas-with-sections) can keep rendered options, variants and annotations visible together. Playground maps routes as cards. A [fixed review](../reference/gallery.md#compare-a-decision) compares two playable actions in context. Wider explorations still take separate visits. |
| Revise a feature across screens | [Search](../reference/gallery.md#work-with-several-screens) finds affected layers. [Linked compositions](../reference/gallery.md#reuse-a-composition) and [named states](../../site/lib/playground/states.ts) propagate specific edits. | Figma supports [bulk edits across frames](https://help.figma.com/hc/en-us/articles/21635177948567-Edit-objects-on-the-canvas-in-bulk). Playground [replaces selected wording](../reference/gallery.md#revise-wording-and-layout) across screens in one undoable edit. Structural changes and rule edits still need individual review. |
| Adapt a screen to content and width | Use approved [layout choices](../../site/lib/playground/catalog.ts), [a list beside its details and forms](../reference/gallery.md#revise-wording-and-layout), [device previews](../../site/lib/playground/viewport.ts) and long labels. | Figma [auto layout](https://help.figma.com/hc/en-us/articles/360040451373-Guide-to-auto-layout-in-Figma) lets designers try wrapping, grids and sizing rules more freely. Playground can show how a layout responds. Designers have fewer ways to specify which regions move or wrap on a wide screen. |
| Test interaction and business rules | [Build a flow](../reference/gallery.md#build-a-flow), switch [participants](../reference/gallery.md#preview-roles), save [related records](../../packages/aura_gallery/lib/src/playground_data.dart) and exercise [conflict rules](../../packages/aura_gallery/lib/src/playground_actions.dart). | Figma offers more [gesture triggers](https://help.figma.com/hc/en-us/articles/360040035834-Prototype-triggers), [conditional logic](https://help.figma.com/hc/en-us/articles/15253220891799-Multiple-actions-and-conditionals) and interactive [code layers](https://help.figma.com/hc/en-us/articles/44193259600535-Code-layers-in-Figma) in open beta. Playground supplies working Aura interactions and checks for supported workflows. A designer can test an overlapping booking without implementing the interval rule. |
| Run a critique or a usability session | A [review point](../reference/gallery.md#review-points) reopens a saved situation with a reviewer tip. A static build can play it. | Figma supports [shared editing](https://help.figma.com/hc/en-us/articles/1500006775761-How-many-people-can-be-in-a-file-at-once), [prototype comments](https://help.figma.com/hc/en-us/articles/360039824594-Comment-on-prototypes) and [multiple starting points](https://help.figma.com/hc/en-us/articles/360039823894-Create-and-manage-prototype-flows). Playground offers an [ordered pair of actions and discussion](../reference/gallery.md#walk-through-a-fixed-decision). Authors can [combine edits](../reference/gallery.md#combine-concurrent-edits) at saved revisions. Work in progress stays in each editor. |
| Hand a decision to engineering | Git tracks the design. A reviewer can replay a pending approval or retry. [Schedule](../reference/gallery.md#review-a-domain-binding) also exposes evidence about service rules. | Figma offers [annotations](https://help.figma.com/hc/en-us/articles/20774752502935-Add-measurements-and-annotate-designs), [change comparison](https://help.figma.com/hc/en-us/articles/15023193382935-Compare-changes-in-Dev-Mode) and [handoff statuses](https://help.figma.com/hc/en-us/articles/26781702258583-Dev-Mode-statuses-and-notifications). A [fixed handoff](../reference/gallery.md#walk-through-a-fixed-decision) retains the reviewed player and revisions, decisions, service questions and repeatable examples. Static links still follow the receiving build. |

### Test the next improvements

Repeat these exercises through shared Playground controls after a change to editing, Preview or review. The [collaboration plan](../decisions/playground-collaboration.md#red-team-exercise) extends the comparison to independent reviewers and optional external assistants. Start with the [local save and recovery milestones](../decisions/playground-collaboration.md#phase-1-milestones) using separate browser profiles on one machine.

1. **Compare alternatives in context.** Pin the two resolved tickets and play each outcome side by side. Identify equivalent starting points explicitly, show differing data and preserve each design’s records. Repeat on phone and tablet at 150% text. A reviewer should be able to explain the policy difference and jump from either result to its editable action.
2. **Carry the decision through review.** Give a fresh reviewer one link tied to a revision. Let them try both paths without editor setup, flag a consequence on the action and record the decision. Change the chosen rule. An engineer should be able to see the old and new outcomes, unresolved questions and the replay that demonstrates acceptance.
3. **Revise the chosen feature at scale.** From an empty workspace, build a queue, detail and assignment form. Change the assignment wording across screens, retain one intentional exception and undo the edit together. Use Aura layout choices to keep the same actions reachable on a narrow phone and beside the queue on a tablet. Repeat with long names and an empty queue.
