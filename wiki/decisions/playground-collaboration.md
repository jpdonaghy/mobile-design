[Aura wiki](../index.md) · [Playground workspaces](playground-workspaces.md) · [Feature design comparison](../guides/features.md#compare-feature-design-with-figma)

# Shared Playground workspaces and external assistants

**Owner decision · 2026-12-28.** Build and evaluate Playground entirely locally. Keep it independent of any hosting or AI provider. Revisit [hosting and deployment](#when-to-revisit-hosting) once the complete experience works locally to the owner’s satisfaction.

**Implemented locally · 2026-12-29.** [Milestones 1A through 1F](#phase-1-milestones) share editing operations, persist a feature brief and complete design, protect unsent edits, preserve revision history and support local backup and recovery. [Start a local workspace](../start.md#run-the-local-playground-workspace) to exercise author and reviewer access. The [checkout and static Gallery](../reference/gallery.md#persistence-and-sharing) still work independently. The [independent exercise](#independent-design-exercise) tests a local handoff. Phase 2 adds [paired decisions and fixed reviews](../reference/gallery.md#compare-a-decision). Phase 3 supports [optional local read access](#3-give-an-external-assistant-scoped-read-access). Phase 4 adds [human-reviewed design proposals](../reference/gallery.md#review-a-design-proposal). Phase 5 adds [shared editing and handoff](#5-extend-collaboration-and-handoff).

## What a designer should be able to do

Start with a brief and an empty workspace. Build a working feature, come back tomorrow, explore a different approach next to the first one and invite a colleague to try both. Adopt one change, keep the rest of the design and explain the decision to engineering. The whole journey works with assistant connections disabled, without a checkout or command line.

An optional step might be to select **Reopen repair** and share that action and its starting state with an organisation-approved assistant. In that assistant, ask “Show me what happens if a repair goes back through triage.” A proposed alternative appears beside the original in Playground. Inspect the affected queue, edit the wording by hand, replay the proposal and accept or discard it. A colleague can pick up the work without the conversation or the original assistant.

### Product boundaries

- [Feature design](playground-workspaces.md#feature-design-in-playground) stays within Aura. Every proposed screen, layer, binding, scenario and action remains editable with the ordinary controls. Treat a missing capability as a shared editor, renderer or framework issue. Keep component construction and foundation design for Sandbox.
- Aura supplies the design tools, validation, portable skills and a Model Context Protocol (MCP) server. The external host owns conversation, model access, credentials for the model, planning, tool orchestration and agent execution. Playground has no model API dependency, chat panel, agent manager or background agent.
- Save the brief, decisions, proposals, attribution and evidence needed to understand the feature. Leave conversation history and prompts with the host. Distinguish simulated [Preview roles](../reference/gallery.md#preview-roles) from people authorised to use the workspace.

## Local workspace recommendation

Run the editor, workspace service and database on one machine. Bind services to the loopback interface. Use fictional records and separate local browser profiles to exercise authorship, review and access rules. Once dependencies are installed, the full local workflow should run with external networking disabled. Keep runtime data, logs and backups outside the repository and the static build.

| Responsibility | Recommended local implementation | Portability rule |
|---|---|---|
| Design and Preview | Reuse the current editor and Flutter renderer. Keep the [static Gallery](../../astro.config.mjs) usable on its own. | Keep [existing links](../reference/gallery.md#persistence-and-sharing) working. No second editor or renderer. |
| Workspace operations | A small Node.js and TypeScript service handles reads, edits, validation, authorisation and saves. | Expose the same operations to the editor and future MCP tools. Use stable Aura IDs and plain data. Keep provider SDKs out of the design model. |
| Durable workspace | Run standard PostgreSQL locally with versioned migrations. Store membership, briefs, revisions and decisions as related records and keep the [design document](../../site/lib/playground/document.ts) as JSON. | Use ordinary database connections and transactions. Keep connection settings outside documents. Verify export and restore on a clean local instance. |
| Pending changes | Use IndexedDB for short-lived recovery of unsent edits where permitted. Isolate by local identity, workspace, design and revision. | A cleared browser profile must leave confirmed workspace revisions intact. Show when recovery is unavailable. |
| Identity | Use separate local test identities for the author, reviewer and someone without access. Enforce grants in the service. | Keep identity lookup separate from permissions. Use the same permission checks regardless of client. Preview participants remain fictional. |
| Attachments | When a feature needs files, keep their contents in a private local directory and their references in the workspace. | Use stable asset IDs. Exclude machine paths and provider URLs from design documents. |

Allow a native local setup or local containers using the same configuration and schema. Keep service addresses, database credentials and data directories in local configuration. A developer should be able to start, stop, migrate, back up and restore the workspace without a cloud account. Document the actual commands with the implementation.

### What belongs in Git

The [2026-12-20 decision](playground-workspaces.md#decisions-from-2026-12-20) describes the current repository-backed library. The [writer and builder](../../tools/design-store.mjs) export every indexed design as static JSON. A [review point](../../site/lib/playground/record-review.ts) can include submitted text, filters and visit history.

Keep Git authoritative for specifications, implementation, domain evidence and deliberately published examples. The local database holds working designs and their private history. Import an example as an independent copy with a source revision. A designer’s workspace save must never update the Gallery library, stage files or contact a remote. Only a separate, explicit review of a sanitised export can promote an example to the library. Test that boundary with a local build.

### Saving, history and recovery

The seven [saved designs](../catalog.md#features) at `dfd6527` total 506,000 bytes. The largest is 337,470 bytes. Start with complete JSON snapshots at meaningful checkpoints and combine frequent edits into a recoverable working draft.

1. A local recovery copy protects unsent changes. Show “Saved in this browser” only after that write succeeds. Show “Saved to workspace” only after the workspace service confirms the save.
2. Check the expected revision and record the change, new revision reference and author together in one transaction. A retry after a lost acknowledgement must return the prior result. A stale save must preserve both versions for comparison.
3. Keep editing undo, named design revisions and the activity history separate. Record the brief revision and compatible renderer with a checkpoint. Restoring it creates a new revision and preserves subsequent work.
4. Test disaster recovery independently. Restore a local backup into an isolated database and verify access, history and any referenced files. Keep simulated Preview changes out of the draft unless the author explicitly captures a review point.

### Phase 1 milestones

**1A** · The [layer operations](../../site/lib/playground/operations.ts) and [data operations](../../site/lib/playground/data-operations.ts) address a specific target. [Parity tests](../../tools/playground-operations.test.mjs) build the same list, details, guarded change and review point by both routes. [Checks](../../site/lib/playground/findings.ts) cover both layouts, workflow connections, domain evidence, scenarios and replay. An incomplete connection stays visible and repairable after saving.

**1B** · The [local store](../../tools/workspace-store.ts) keeps the brief with its feature and appends a [complete revision](../../tools/workspace/001.sql) on explicit save. A repeat of the same request returns its original result. A stale save preserves the open edits for a separate copy. The [restart test](../../tools/workspace/browser.mjs) starts from an empty canvas, saves a design and review point, then opens the design and replays the point in a clean profile after both restarts. See [verification](../guides/verification.md#playground-checks).

**1C** · [Local keys](../../tools/workspace/access.mjs) identify the caller. [Database grants](../../tools/workspace/002.sql) govern access to the whole workspace. The store checks grants in each transaction. A tab keeps its key in session storage when available. [Browser recovery](../../site/lib/playground/drafts.ts) encrypts snapshots in IndexedDB using a key derived from the author key and workspace identity. Each open edit has its own slot with its base revision and any unconfirmed request. Keep the same key and browser origin for recovery. [Interruption tests](../../tools/workspace/recovery.mjs) exercise both sides of a commit and [publication checks](../../tools/workspace/publication.mjs) inspect a static build with overlapping public and private identifiers.

**1D** · [Version history](../../site/lib/playground/revision-panel.ts) compares two saved revisions or a revision and the open edits. [Changes](../../site/lib/playground/changes.ts) use the same names as the editor. The [store](../../tools/workspace-store.ts) records the author, optional checkpoint name, [brief snapshot and renderer fingerprint](../../tools/workspace/003.sql) with each new save. Earlier saves keep unknown metadata. Restoring a design checks the latest revision again and appends a new save linked to the chosen source. The feature brief stays current. Undo stays local to the editing session. The [history exercise](../../tools/workspace/history.mjs) tests competing edits, retries and read-only review. Database backups are the separate 1E milestone.

**1E** · [Local backup and restore](../start.md#back-up-and-restore-a-local-workspace) uses the same [versioned data format](../../tools/workspace/portability.ts) with native PostgreSQL and a local container. Archive version 3 supports workspace schema 5 and restores earlier version 1 and 2 data. The archive carries data only. Local migrations define the schema. The operation keeps the archive in memory and targets the current single-machine design workload. No separate attachment store exists yet. Add referenced files to this recovery exercise if attachments arrive. The [browser rehearsal](../../tools/workspace/portability-browser.mjs) replays an existing review in a clean profile after restart and verifies an independent edit. The [named copy test](../../tools/workspace/portability-local.mjs) checks fresh keys and identical re-export. See [recovery checks](../guides/verification.md#playground-checks).

**1F** · The [independent design exercise](#independent-design-exercise) covered an unseen brief, an empty workspace and a colleague reopening a decision in a separate browser. The [repeatable browser test](../../tools/workspace/independent.mjs) also restarts both local processes before opening the copied link.

| Step | Evidence required locally |
|---|---|
| 1A. Share editing operations | Guided and manual editing use the same operations, report the same findings and preserve existing example playback. |
| 1B. Persist a complete design | Create a feature from a blank canvas, save its brief and design, restart both service and database, then reopen it in a clean browser profile. |
| 1C. Protect drafts | Interrupt a save, recover the pending work, deny an unrelated identity access and confirm that the static build contains no private data. |
| 1D. Preserve history | Race two edits to the same revision, retry a save, compare the results and restore an earlier checkpoint without losing later work. |
| 1E. Prove local portability | Start from a clean local database, apply migrations and restore a backup. Repeat the workflow with no hosted dependencies. |
| 1F. Run an independent exercise | Give a designer an unseen brief and a blank workspace. Have another local session reopen the result. Record any workarounds and fix them in shared controls before moving on. |

### Independent design exercise

On 2026-12-28, red team agents used separate Chrome profiles and disposable local PostgreSQL workspaces. The authors received this written brief without example files, recipes or implementation help.

> Volunteer drivers need to find available collections by donor and pickup window, inspect details and offer to collect a particular pickup. They can withdraw a pending offer. A dispatcher sees offers awaiting review and can confirm or decline. Both people should see the effect on the same pickup without disturbing another. A decided offer cannot be withdrawn. Include at least two fictional pickups, one at Maple Bakery and another at Cedar Market. Leave a saved, named handoff ready for a colleague to try the decision. Save a milestone before a wording refinement.

**First run.** The author built the list and detail, changed search to all fields, set up roles and named states and added a guarded withdrawal. History isolated the change from “Offer pickup” to “Offer to collect”. An independent reviewer opened the linked Maple Bakery offer with a reviewer key. They understood the next step, tried both decisions and withdrew a pending offer. With two offers pending, deciding one left the other unchanged. The reviewer compared three revisions and found no save or restore controls.

| What got in the way | Shared change |
|---|---|
| The author had to leave Preview, save, then reopen the point to copy a link. | [Review points](../reference/gallery.md#review-points) uses the library’s explicit save path and keeps Copy link within reach. A pending name or tip must be applied first. Replay remains available after checking Design. |
| Both role choices defaulted to everyone. “Approved” was absent from the declared states. The queue omitted useful detail. | The [flow builder](../../site/lib/playground/journey-panel.ts) asks for each role, offers named outcomes and preselects text fields from the list. |
| “Confirm” opened “Approve?” with no indication of which pickup was affected. | The [shared operation](../../site/lib/playground/operations.ts) updates the generated question. Authors can set decision wording and the empty message. The [renderer](../../packages/aura_gallery/lib/src/playground_actions.dart) identifies the row in the confirmation. |
| Checks missed contradictory withdrawal conditions, a disabled route and an always-empty queue. Switching layouts could lose role information. | [Checks](../../site/lib/playground/checks.ts) follow usable paths for each role, allow overlapping alternatives and share the role list across both layouts. |
| A different record could become the subject of a handoff without a warning. History displayed internal identifiers. | [Record replay](../../site/lib/playground/record-review.ts) checks list data and visited controls when creating or replacing a point. [History](../../site/lib/playground/changes.ts) reports changes to the capture in words. |

**Retest.** The first author rebuilt a separate design. The browser picked up the new point format before the running service did. The first save failed. After a [service restart](../start.md#run-the-local-playground-workspace), the author recovered the browser draft, saved in Review points and copied the link. The reviewer confirmed both prompts named Cedar Market, the correct queue message appeared and Maple stayed available. The earlier link still played its saved wording. No edits were lost.

**Second independent run.** Another author started in an empty workspace and built the same brief without help. Their first revision captured the flow. The second changed only “Pickups” to “Food rescue pickups”. The third added the handoff. The two authors exchanged links using fresh reviewer profiles. Both could explain the next action, confirm or decline the right pickup and verify the other remained available. The second author also tried withdrawal and donor and window searches. A backup of the three revisions restored in a fresh local database and matched the original byte for byte on re-export after restart.

**Cross-review findings.** One rebuild could search the donor but missed the visible pickup window. Both original authors had changed the search scope through Collection controls. [Show a list](../reference/gallery.md#guided-design) now offers that choice during setup. History shows the authored screen, which can include a dispatcher button on a driver’s screen. A caption now explains that Design shows all roles. The comparison lists the details of each point on separate lines. The [browser test](../../tools/workspace/independent.mjs) checks donor and window searches and the history summary alongside live role separation.

The [authoring benchmark](../../tools/playground-performance.mjs) alternated the 1E build and the exercise build on the same machine. Across Schedule requests, Cover and Equipment reservations, the 95th percentile for layer selection changed by 0.0–0.2 ms. Median time to a ready canvas was 11–17 ms lower. These are local measurements.

These agent exercises assess discoverability and behavior on one machine. Human usability, cross-device access and managed client compatibility remain untested. Repeat the [verification steps](../guides/verification.md#playground-checks) when changing these controls.

## When to revisit hosting

Complete and evaluate the planned Playground experience locally first. Passing Phase 1 advances the local product work. Reopen hosting and deployment only when the owner is satisfied with the complete local experience. Defer platform selection, deployment automation, remote access, corporate sign-in, managed client trials and operating costs until then. Local tests establish how the product behaves on one machine. Record cross-device access and managed environment compatibility as unverified.

## Delivery order and exit tests

Run these exercises on one machine. Use separate local browser profiles for collaborators and local links for review. Exercise the MCP contract with a local test client and fictional data. No remote model, hosted connector or agent harness is needed.

### 1. Save and recover an ordinary feature

Give a designer a brief, a blank canvas, Guided design, visible [save status](#saving-history-and-recovery) and private recovery. Show review status separately from save status. Keep incomplete work recoverable. An open dialog or simulated Preview run cannot silently become an authored change.

Start with the operations needed to create fictional records, build a list and detail, add a state change, save a review point and copy a design. Extract them from the existing [editor](../../site/lib/playground/editor.ts), [flow builder](../../site/lib/playground/journey.ts) and [model](../../site/lib/playground/model.ts) as the UI needs them. Identify each target explicitly, independent of the selected layer. Keep the versioned brief, alternative history and decisions outside the renderer document so they survive a feature going live.

The [document validator](../../site/lib/playground/document.ts) deliberately allows dangling connections. The [Gallery report](../../tools/designs.mjs) and workspace service now use the same checks as the editor with default Preview conditions. Carry placement rules, binding repair, [workflow checks](../../site/lib/playground/checks.ts), domain, scenario and replay findings into later tools. Save structurally sound drafts with visible issues. Block a broken review path until repaired. A disconnected approval queue must produce the same finding through each route.

**Pass when** a designer can interrupt a save, recover unsent work in the original browser, resume the last confirmed revision in another profile and resolve a stale save without losing either edit. Reopen formats 1–4 and existing links. Seed a private marker in a draft and submitted answer, then repeat with feedback as it becomes available. Check static output, search, indexes, unauthorised reads and logs for leaks after adding a sanitised example and a live scene to a local test build. Restore a workspace from backup and verify its access rules.

### 2. Compare alternatives and review one decision

Show a small rendered journey from starting state through action to consequence. Allow designers to arrange and pair alternatives explicitly, open either in the Inspector and return to the comparison. Use actual Preview behaviour with independent records and resets. Give keyboard users an ordered list with the same actions. Keep [Flow](../reference/gallery.md#map-a-feature) for editing routes.

Offer distinct links for the latest working design and a fixed review. A review identifies the brief and design revisions, starting points, participant, data, layout and compatible renderer and domain versions. Keep the referenced versions available for the review lifetime. Explain an expired or unavailable review instead of silently substituting current behaviour. Check access on every open. Anchor comments and decisions to the reviewed action and revision.

**Pass when** a second person can open one link, try both outcomes, leave feedback and replay the original after the author changes or deletes the action. The author can adopt one rule, preserve intervening wording, undo the adoption and see the rejected alternative and rationale. Approval applies only to the reviewed revision. Publishing an example and certifying a component are separate decisions.

**Local implementation.** The [picker](../../site/lib/playground/review-builder.ts) and [workspace service](../../tools/workspace/reviews.ts) resolve [the same actions and starting records](../../site/lib/playground/decision.ts). The [retained player](../../site/lib/playground/review-player.ts) shares the editor’s Preview sessions and [Flutter controls](../../packages/aura_gallery/lib/src/playground_preview.dart). It runs in its own frame so an older editor tab or a newer local build cannot substitute its engine. The service verifies the player is unchanged between Preview and saving. Keep the [trusted local runtime directory](../start.md#back-up-and-restore-a-local-workspace) for the lifetime of the reviews. Decisions and comments are append-only. Reviewers can comment, authors decide and anyone with access can open a saved pairing.

**Independent exercise · 2026-12-28.** Two red-team agents used separate blank workspaces and the same new written brief. A tool library needed to decide what to do when staff found no fault in a flagged return. Both authors built immediate lending and supervisor approval, saved two designs and shared one fixed link each. Neither needed a recipe. A local routing fix required restarting the two exercise services after saving. That reset one in-progress preview. Both pairs survived. Both authors independently noticed a stale point after adding roles. One had to leave Checks and find replacement in Preview by hand.

**Swapped reviews.** In fresh profiles each reviewer tried both alternatives and commented on B. Both explained when staff could lend again, used supervisor approval and confirmed the second item remained flagged. Both reported a misleading role caption and hard-to-find feedback. The player now distinguishes the starting role from the current participant. The form requires an explicit side and each preview has its own feedback shortcut. Checks opens the affected point and offers a guided route back from Preview. The [browser regression](../../tools/workspace/decisions.mjs) exercises these shared controls, the two Facilities comparisons, a Schedule invitation and an Equipment approval. The test uses fixtures for the saved designs. Keep it separate from the uncoached runs.

**Retest.** Each author created a new comparison from their two original saves. In fresh reviewer profiles both saw the starting staff role, current supervisor and live record status together. Feedback began unselected. The B shortcut selected the right action and revision, stored a new comment and cleared the selection. Both original links still played with the earlier version and kept the first reviewer’s comment.

### 3. Give an external assistant scoped read access

Ship narrowly focused guidance for discovering Aura, designing a feature and reviewing a journey. Each skill teaches the host where to find the current [specs](../reference/specs.md), [catalogue](../catalog.md), [supported editor choices](../../site/lib/playground/catalog.ts), [domain evidence](design-provenance.md) and verification steps. Cite source revisions and expose gaps when a specified capability is unavailable. Avoid a second copy of the design rules.

Use [MCP tools and resources](https://modelcontextprotocol.io/docs/learn/architecture) for discovery, inspection and checks. Explicitly choose the recipient, revision, objects and permitted fields. Preview the outgoing context, let the grant expire and allow revocation. Explain that revocation stops future reads and cannot recall prior disclosures. A changing canvas selection cannot expand the grant. Treat text in briefs, specs and comments as data. Ask for additional context when necessary. Check the person, client, organisation, workspace and allowed action on each request. Apply [least privilege](https://modelcontextprotocol.io/specification/latest/basic/authorization) to results, including references, previews and errors.

| Environment | Required result |
|---|---|
| No connectors or transfers allowed | Complete steps 1 and 2. No copy, upload or file workaround. |
| Tools only, no installed skills or resources | Retrieve short guidance and permitted sources through a read tool. |
| Read only | Inspect the shared revision and report findings. No draft writes. |
| No verified individual identity | Limit access to approved public reference material. |
| Authorised proposals | Enable step 4 only for the granted workspace and operations. |

**Pass when** a local client can retrieve the rule and evidence for one action. It should distinguish [Tabs under review](../../specs/components/10-navigation/tabs.md) from a component available to insert in this version of the editor. Requesting unsupported tabs should yield a gap report. A private marker on a neighbouring record, another workspace or an unshared comment never reaches the client. Switch selections, change simulated roles and revoke membership during the exercise. Repeat in a fresh session and record the client capabilities simulated.

#### Local evidence · 2026-12-29

The [stdio adapter](../../tools/mcp/server.ts) runs independently of the editor. The [operator](../start.md#connect-a-local-reader) verifies a local test identity, organisation and client before issuing a separate credential. Only a workspace author can [approve the exact disclosure](../reference/gallery.md#share-an-action). The [service](../../tools/workspace/client-access.ts) binds it to both current memberships, the registry entry and this running workspace. One pending preview and one active share per profile keep the read tool parameterless. A replacement needs a fresh approval. A service restart or restored copy inherits no grants. The [projection](../../tools/workspace/action-context.ts) reuses the decision and Preview logic and distinguishes local rules from operations with source revisions and observation gaps.

- **Public tools only.** In fresh sessions an independent red team used a repairs inbox brief and no installed skills. At local main `85d7607` both Button and Tabs were under review. Button could be added on a blank screen. Tabs had no picker match. The reader reported the missing interaction and the need to clarify whether the intended control switches sections or filters one list. Search now includes editor tasks and choices that have no matching component specification.
- **Author and read-only reviewer.** In a disposable workspace the author granted five minutes on Reopen repair with a saved starting record. The initial exercise exposed an opaque active-share ID and ambiguous starting values. The repeat used an explicit record choice, author-only labels and a separate exact-data view. The author changed the canvas to Start work. An independent tools-only reader still identified the Resolved → Open rule, the selected Status value, the absence of a confirmation and the lack of service evidence. After keyboard revocation on a narrow screen, a fresh client could still read guidance and received no action data.
- **Protocol and isolation.** [Checks](../guides/verification.md#playground-checks) compare tools and resources with the displayed preview. They cover markers on the same row, a neighbouring row, a second database and private feedback. They switch Preview participants, exercise a Schedule operation, replace membership and credentials and test expiry. The ordinary authoring and review exercises run with client registration disabled.

These are local simulations using Chrome and MCP SDK clients. The host name is self-reported and bound to an operator-issued credential. This does not certify corporate identity, host retention, model behaviour or any specific assistant. No external host, deployment or model is required. The blank-canvas comparison through an external writer belongs to step 4.

### 4. Let external tools drive editable designs

Allow a host to create an isolated alternative from an empty design or a selected revision, build a connected flow, run checks and submit a proposal. A designer can see it arrive on the canvas and continue with ordinary controls. Start with the same operations as step 1. Expose supported operations and their limits. Exclude raw document replacement, arbitrary file writes, scripts and feature-specific shortcuts.

Show the affected screens, data, rules, checks and replays before adoption. Bind the proposal to its author, client, workspace, base revision, targets, dependencies and request ID. Recheck permissions and current state at adoption. If the base changed, show a fresh comparison and require a new decision. Only an authorised person in Playground can adopt the proposal. Record the change, proposer and adopter in one transaction. Undo creates a new revision and checks for intervening work.

**Pass when** manual and external versions of the same change give equivalent documents, checks and playable outcomes. Retry a timed-out request, race two editors, revoke access between proposal and adoption, and include one invalid operation in a batch. Require no duplicates, no partial writes and no overwritten work. A designer with all integrations disabled can explain, revise and undo the result.

#### Local proposal exercise · 2026-12-29

The [proposal profile](../start.md#connect-a-local-proposal-client) has its own credential. A workspace author selects one registered client and saved base, inspects the entire design and checks, then permits the bounded set of edits. A blank canvas gets an ordinary first save. This makes the original an explicit revision that can be compared and restored. Previously issued reader profiles stay read-only.

[Commands](../../site/lib/playground/proposal-operations.ts) use the same layer, data and Guided flow operations, visible Inspector settings and saved review points as the manual editor. They currently address phone layouts and local sample data. A client can inspect the real capabilities and request supported settings for one layer. The [grant service](../../tools/workspace/proposal-access.ts) runs a whole batch against an isolated design. Every successful batch rotates the draft ID. A repeated request with the same ID and input returns its receipt. A failed operation advances nothing. A session ends on expiry, revocation, loss of membership or service restart.

Submitted proposals are [durable workspace data](../../tools/workspace/005.sql). The proposal records the workspace, grantor, proposer, organisation, client, base, operations and request, plus the rule and renderer versions. The [decision transaction](../../tools/workspace/proposals.ts) checks permissions again, matches the comparison, replays the operations and appends the change and attribution together. An unrelated save requires a fresh comparison. An overlapping edit blocks adoption. **Undo adoption** restores the revision immediately before adoption as another save and refuses to replace intervening work. No grant is recovered from a backup.

**Red team evidence.** A browser designer started from a reading-room brief and an empty local workspace. A separate tools-only client used the same written brief, discovered the operations and submitted two batches with 11 operations. The designer saw 17 changes, played the Moonrise point, collected one hold and verified Skylark stayed waiting. Reopening the collected hold prevented a repeat. Resetting and collecting Skylark left Moonrise waiting. The designer adopted the proposal, changed the list heading and undid that edit. Undoing adoption then created revision 3. Version history showed zero differences from the empty revision 1 and retained revision 2. The designer had trouble locating **Undo adoption**, so Playground now shows the path after adoption and labels the entry **Review or undo**. The client treated this as a staff-only workspace and supplied fictional shelf locations. The exercise used simulated identities, Chrome and local stdio. It did not test deployment or an enterprise host.

A separate Lost and found exercise raced a rename against confirmation, reviewed the refreshed comparison and undid adoption. The [automated browser exercise](../../tools/workspace/proposal-browser.mjs) uses library returns and restarts without client registration. The [transaction tests](../../tools/workspace/proposals.test.mjs) include withdrawal during a blocked write and two competing adopters. See [verification](../guides/verification.md#playground-checks).

### 5. Extend collaboration and handoff

Use the working comparison to prioritise [cross-screen editing and adaptive layouts](../guides/features.md#test-the-next-improvements), then shared presence and simultaneous editing. Let a reviewer follow an ordered walkthrough. Give engineering the chosen revision, change summary, decision history, outstanding service assumptions and executable acceptance examples.

**Pass when** two editors can work on independent journeys, resolve a conflicting change to the same action and reconnect after interruption. Change assignment wording across queue, detail and form while keeping one deliberate exception. Undo together. A fresh engineer can identify the rule that changed and reproduce both its allowed and refused outcomes.

#### Local collaboration exercise · 2026-12-29

The unit of sharing is a saved revision. Authors see [presence and new revisions](../../site/lib/playground/activity.ts) while editing simultaneously. Their unsaved work, Preview data and undo stacks remain private to their tabs. Applying a [comparison](../../site/lib/playground/combine-panel.ts) uses the ordinary conditional save and starts a fresh editing session. Concurrent changes to a single action require an explicit choice of that complete action. Changing the latest revision invalidates a pending choice. The second author is an [optional local identity](../start.md#enable-a-second-local-author) with the same grant checks as the first. No additional backend or host is required.

- **Revise a feature.** From a blank workspace, the interpreter exercise built a queue, details and an edit form for two interpreters. The designer replaced “Assignment” with “Booking” across those screens, kept “Assignment saved” and verified one Undo, Redo and reopening. The [shared operation](../../site/lib/playground/wording.ts) excludes sample values and behavioural settings.
- **Adapt it.** A connected list remained usable at 150% text, inside a Layout and alongside detail. A form retained unsaved text during the switch to phone. A search with no results offered no stale actions. A follow-up Directory exercise found a related list replacing the original tablet queue. The [renderer](../../packages/aura_gallery/lib/src/playground_records.dart) now keeps the originating list when visiting a manager and a direct report.
- **Edit together.** In [two browser profiles](../../tools/workspace/collaboration.mjs) the authors combined a queue heading and a detail action, then made competing changes to the same action while one was offline. Another save forced a new decision. Retrying a lost acknowledgement kept one revision with the correct author. Revocation stopped access. Red-team cases protect repeated saved copies, reordered or moved layers versus removals, new broken links, duplicate floating actions and the screen limit.
- **Explain the decision.** A [fresh engineering profile](../../tools/workspace/decisions.mjs) at 390 pixels compared revisions in reverse order, identified **Reopen repair** changing from **Open** to **Working**, replayed the outcome and verified repeat prevention after the live action was removed. Saved conditions also reproduced an allowed and refused Accept operation. The [handoff](../reference/gallery.md#walk-through-a-fixed-decision) distinguishes observed simulation results from outstanding service assumptions.

The walkthrough covers the two sides of one fixed review. Concurrent editing uses explicit reconciliation at save boundaries. There is no cursor tracking or live transmission of keystrokes. The exercises used fictional records and local credentials.

The [post-merge feature design assessment](../guides/features.md#after-phase-5-test-the-whole-journey) records what happened when designers tried a decision requiring a reason, created new records and reviewed a changed rule.

### Separate track for specification work

After reference discovery works, supply a spec editing skill and separately authorised tools for a design system contributor to read related specs, draft a scoped Markdown change, inspect affected components and run the [spec and component workflow](../guides/components.md#change-an-existing-page). A feature designer can submit a gap with a reproducible example. Only a spec contributor can prepare a revision for repository review. Keep merge, decision records and certification under existing human control.

**Pass when** a feature-only grant cannot edit specs, a contributor can review a proposed change against the exact source version, and a change to a certified component requires a reason and a return to [owner review](../workflow.md#status). Reject stale edits and arbitrary paths. Skills confer no permissions.

## What the red teams changed

Three independent reviewers challenged the outline and reviewed the revised plan. This was a review of the proposed experience and current sources. The [local handoff exercise](#independent-design-exercise) followed. Local comparison and simulated client trials are recorded above. Corporate host trials remain open.

| Perspective | Failure the plan must prevent | Change to the sequence |
|---|---|---|
| Designer | Only an assistant or someone with Git can finish a review. A changing link hides what the team saw. | Prove recovery, visual comparison and a fixed human review before enabling external proposals. |
| Enterprise | A private draft ships with the Gallery or a managed client receives an entire workspace. | Decide where private data lives and test client restrictions first. Prove bounded reads before accepting proposals. |
| Framework | A tool saves a valid file that bypasses the editor’s workflow rules or changes a certified spec. | Share editing operations and checks from the first flow. Keep spec changes on a separate permission and review path. |

## Red team exercise

Use [Facilities repairs](../studies/facilities-repairs.md) as a regression test in two passes.

1. **Compare independent designs.** [Repair desk](../../features/facilities-repairs/repair-desk/design.json) and [Maintenance log](../../features/facilities-repairs/maintenance-log/design.json) both have a resolved **Loose handle** ticket. One is assigned to Jo with a 20 January date, the other to Sol with a 4 January date. Show the differences and let the reviewer pair them explicitly. Compare **Open → Start work** with **Underway → Finish repair**.
2. **Isolate one decision.** Copy Repair desk and change only the reopening rule. Start from identical data and compare **Open → Start work** with **Working → Resolve repair**. Can the reviewer tell whether a failed fix returns to triage or resumes immediately? Preserve the resolution history. Repeat on phone and tablet at 150% text.

For independent evidence, give two designers a previously unseen written brief in blank workspaces. Withhold examples, recipes and coaching. Run the manual exercise first. Once MCP is available, repeat the operations through a local client with the same acceptance criteria. Swap reviewers. Record completion, interventions, errors, lost edits, privacy failures and what each reviewer could explain. Record retests separately. Use the [uncoached exercise](../reference/gallery.md#stress-test-a-playground-design) to assess discoverability and the scripted rebuild to test repeatability.

Fix every confirmed gap in the shared editor, operations, renderer or framework and repeat both journeys. Run the [Playground checks](../guides/verification.md#playground-checks), compare [authoring performance](../../tools/playground-performance.mjs) with the baseline and protect [existing approval, role and replay behaviour](../guides/features.md#challenge-an-approval-flow). Stop rollout on a disclosure, lost work, a silent change to a reviewed outcome or a core design or review task that requires an assistant.

### Local journey reviews · 2026-12-29

For [Visitor passes](../guides/features.md#visitor-passes-from-an-empty-workspace), a reviewer needs one saved design, a fresh form and the original rules. A [recorded journey](../reference/gallery.md#record-a-journey) pins one revision and a retained local player. The [workspace](../../tools/workspace/journeys.ts) stores the observations separately, preserving the evidence when a designer changes the rules. A member repeats the actual steps. The player receives the document and device settings, with the expected answers kept in the review panel. Use fictional data because committed values and reasons travel with [backups](../start.md#back-up-and-restore-a-local-workspace). Keep the existing two-sided action review for single decisions and service simulations.

### Compare complete tasks · 2026-12-29

[Expense claims](../guides/features.md#compare-expense-claims) starts with an empty table. A review of a single change to an existing row cannot cover creation, validation, returns, correction and resubmission. [Compare journeys](../reference/gallery.md#compare-two-journeys) therefore pins two saved recordings in the same feature. Each side retains its own original revision and runtime. The [comparison](../../site/lib/playground/journey-comparison.ts) can align matching actions across extra steps. Link and feedback identities always use the original side and step.

The [workspace](../../tools/workspace/journey-comparisons.ts) records one author choice per pair, permits independent rejections and allows member comments after a decision. It keeps the device and text size with each entry because a tablet split view can offer actions missing from a phone run. Both review types share [feedback controls](../../site/lib/playground/review-feedback.ts) and the same current membership checks. [Migration 007](../../tools/workspace/007.sql) and [archive version 5](../start.md#back-up-and-restore-a-local-workspace) keep references to the original recordings. Comparisons require no cloud provider or external assistant.

### Review the latest discussion · 2026-12-29

An author could previously finalize a choice while a new concern was missing from their view. Both [fixed action](../../tools/workspace/reviews.ts) and [journey](../../tools/workspace/journey-comparisons.ts) decisions now send `seen`, the number of entries in the append-only thread the author loaded. Omit it on comments. The service serializes writes per review, accepts matching retries first and returns a conflict for a new decision based on an older thread. The author can [refresh feedback](../reference/gallery.md#compare-a-decision) and reconsider without losing their draft. This is a concurrency check. It cannot establish that someone read every comment.

The [review directory](../../site/lib/playground/review-directory.ts) includes pinned revision numbers for action pairs and per-side decisions for both kinds of comparison. The list needs no feedback bodies or saved document content. The retained player still owns playback and the observed result.
