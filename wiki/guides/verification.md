[Aura wiki](../index.md) · [Run Aura](../start.md) · [Project workflow](../workflow.md)

# Verify a change

Run commands from the repository root. [Setup](../start.md#run-it) covers the two Node installs and Flutter SDK. Use `npm run dev` to review changes with the gallery open.

## Choose the smallest useful check

| What changed | Refresh | Verify |
|---|---|---|
| Wiki text or links | Edit the relevant page and append a [log entry](../log.md) | `npm run wiki:check` |
| Shared framework behavior or API | Update the [downstream adoption guidance](../workflow.md#downstream-adoption) alongside the code | Exercise the public example or migration, record the result and run `npm run wiki:check` alongside the applicable checks below |
| A spec name, summary, new entry or feature definition | `npm run gallery:sync` | `npm run build` and review the affected gallery page |
| Scene picks or usage pictures | Save the JSON | `node tools/gates.mjs scenes pieces` |
| Widget, specimen or scene | `npm run gallery:refresh` | Run the widget test, build the site and try the live view |
| Tokens or icons | Follow [Foundation regeneration](foundations.md#regenerate-a-token-or-icon) | Check generated diffs and affected widgets |
| Gallery layout or interaction | `npm run build` | `npm run check` and the desktop checks below |
| Playground authoring or Preview | `npm run gallery` for renderer changes, then `npm run build` | [Playground checks](#playground-checks) |

`npm run gallery:refresh` regenerates Dart exports, the specimen and type lists, scene indexes, the Flutter bundle and wiki catalog. It requires Flutter and Chrome. `npm run gallery` alone rebuilds the web bundle when indexes are already current. `npm run build` builds the static site with the bundle on disk.

## Playground checks

The [project gates](../../tools/gates.mjs) check the saved files and gallery build. Run `node tools/gates.mjs playground preview` for the [shared field and calculation rules](../../tools/playground-calculations.test.mjs), related records, proposals, journey comparisons and [Flutter Preview](../../packages/aura_gallery/test/playground_fields_test.dart). The workspace suite also authors [Travel requests and class enrollment](features.md#travel-requests-from-an-empty-workspace) from blank in Chrome. Run the [interaction tests](../../tools/playground.test.mjs) separately. For a quick check after changing participants, include both Schedule providers and local [Preview roles](../reference/gallery.md#preview-roles). The older Schedule request keeps the current participant on restart. Cover starts a fresh journey as the requester. A local design returns to its first role.

```sh
node --test tools/playground-*.test.mjs
node --test --test-name-pattern="built Schedule design|participant navigation|Cover journey uses|Guided roles|A shared" tools/playground.test.mjs
```

Run `node --test tools/playground.test.mjs` for the full suite, including rebuilds from empty. Run `../../tools/flutter.sh test` in `packages/aura_gallery` for the renderer’s data tests. The [red-team exercises](features.md#challenge-an-approval-flow) cover edits to an otherwise working design.

The [operation tests](../../tools/playground-operations.test.mjs) compare Guided and manual authoring, including repair of broken connections. Run `node tools/designs.mjs` to see the shared findings for checked-in designs. The `workspace` gate type-checks the Node service without starting a database.

Run `npm run workspace:test` for [local persistence](../start.md#run-the-local-playground-workspace). Use a local Docker daemon with `postgres:17-alpine` already available, the built Gallery and Chrome. The [runner](../../tools/test-workspace.mjs) creates a disposable database with a separate password and volume. The [store tests](../../tools/playground-workspace-store.test.mjs) exercise migrations, saved formats, stale edits, retries, source revisions and isolation. They skip without the test database. The [browser test](../../tools/workspace/browser.mjs) enters a brief on an empty workspace, builds and saves a flow, restarts PostgreSQL and the service, then opens the original, saves a copy and plays a review link in a fresh profile. External page requests fail the test.

Run `node --test tools/workspace/visitors.mjs` for [Visitor passes](features.md#visitor-passes-from-an-empty-workspace) alone with the same local prerequisites. The test uses visible controls in an empty workspace, then replays pinned runs as a fresh reviewer at 150% text on phone and tablet. Each should match 13 steps and identify the changed outcome at step 3 on the latest revision. Run `node --test tools/playground-flow-actions.test.mjs tools/playground-journeys.test.mjs tools/playground-proposal-operations.test.mjs tools/playground-review-handoff.test.mjs` to check the action paths, conflicting writes, step comparison and engineering handoff without a browser.

Run `node --test --test-concurrency=1 tools/workspace/journey-failures.mjs tools/workspace/expenses.mjs` for [Expense claims](features.md#expense-claims-from-an-empty-workspace). Both tests are part of `npm run workspace:test`. The [failure exercise](../../tools/workspace/journey-failures.mjs) changes the failed fields and removes a form, checks for rejected drafts and opens the original comparison after a third revision. The [claims exercise](../../tools/workspace/expenses.mjs) authors the feature through Guided and plays both review queues on phone and tablet at 150% text. Check for 20 matching steps per original recording, a validation difference at step 1 and an unavailable action at step 3 after the guard changes. Run the gallery tests with `cd packages/aura_gallery && ../../tools/flutter.sh test` for ordered comparisons and atomic reviewer history.

Run `node --test tools/workspace/expense-comparison.mjs` for [whole-journey comparison](features.md#compare-expense-claims) from blank. The test uses a fresh reviewer and a separate engineering session. Verify phone and tablet at 150% text, the extra validation attempt, the split view’s three additional action offers, both decision histories, draft protection and a reviewed step that survives a later save. Run `node --test tools/playground-journey-comparison.test.mjs` for [alignment, replay and link checks](../../tools/playground-journey-comparison.test.mjs). Run `node --test tools/workspace/journey-comparisons.test.mjs` for [access, racing decisions and restore](../../tools/workspace/journey-comparisons.test.mjs). Both workspace exercises are part of `npm run workspace:test`.

The [two-author exercise](../../tools/workspace/collaboration.mjs) and [selective wording test](../../tools/workspace/wording.mjs) use the same [blank interpreter brief](../../tools/workspace/interpreter-exercise.mjs). Run them with `node --test --test-concurrency=1 tools/workspace/wording.mjs tools/workspace/collaboration.mjs`. The collaboration exercise grants and removes access only in its disposable database. [Merge tests](../../tools/playground-collaboration.test.mjs) cover identity, order, deletion, edits to rules and incompatible placements. The [adaptive exercise](../../tools/playground-adaptive.browser.mjs) uses the local Gallery build. Run `npm run gallery` after a renderer change, then `node --test tools/playground-adaptive.browser.mjs`. All three browser exercises are included in `npm run workspace:test`. Use [handoff model tests](../../tools/playground-review-handoff.test.mjs) and the decision comparison below to check the [walkthrough](../reference/gallery.md#walk-through-a-fixed-decision), approval history and replay of allowed and refused outcomes.

The [independent handoff](../../tools/workspace/independent.mjs) runs in its own blank workspace. Run it separately with `node --test tools/workspace/independent.mjs`. It builds a list, detail, approval and withdrawal through visible controls, saves a checkpoint, refines the wording and copies a real review link. After restarting the service and database, a fresh reviewer profile replays both outcomes, checks the other record and inspects history. The [1F exercise](../decisions/playground-collaboration.md#independent-design-exercise) records the uncoached runs separately.

The [decision comparison](../../tools/workspace/decisions.mjs) runs in its own local database with a temporary runtime directory. Run it separately with `node --test tools/workspace/decisions.mjs`. It pairs independent Facilities repairs designs, compares a one-rule change at 150% on phone and tablet, exercises keyboard actions and resets, and checks feedback and Undo after later edits. The [store tests](../../tools/workspace/reviews.test.mjs) exercise grants, conflicting decisions, lost replies, runtime integrity and replay after deletion. The [model tests](../../tools/playground-decision.test.mjs) cover stable record identity and adoption across different state vocabularies.

Run `npm run mcp:test` for [tools and resources](../../tools/playground-mcp.test.mjs), [public spec and picker provenance](../../tools/playground-reference.test.mjs) and [the action projection](../../tools/playground-action-context.test.mjs). Use a trusted local `main` with matching installed picker files. After reviewing a portable skill change, run `shasum -a 256 skills/*/SKILL.md` and update the corresponding entry in the [approved guide hashes](../../tools/mcp/guides.json). A changed skill stays unavailable to the server until its reviewed hash matches. Keep private drafts out of distributed skills.

The [access tests](../../tools/workspace/client-access.test.mjs) and [end-to-end sharing exercise](../../tools/workspace/sharing.mjs) run in `npm run workspace:test`. Use `node --test --test-concurrency=1 tools/workspace/client-access.test.mjs tools/workspace/sharing.mjs` to repeat just those exercises. They create disposable registrations, use fresh clients and compare actual disclosures before approval, after a role switch and after withdrawal. See [the local reader setup](../start.md#connect-a-local-reader) and [Phase 3 results](../decisions/playground-collaboration.md#local-evidence--2026-12-29).

For [design proposals](../reference/gallery.md#review-a-design-proposal), run `npm run mcp:test` for the [operation parity tests](../../tools/playground-proposal-operations.test.mjs). A manual assembly and the command interpreter must produce equivalent saved data, checks and replay. Recheck the [Inspector](../../site/lib/playground/inspector-controls.ts) when changing settings, ranges or placement.

Run `node --test --test-concurrency=1 tools/workspace/proposals.test.mjs tools/workspace/proposal-browser.mjs` for the [database race tests](../../tools/workspace/proposals.test.mjs) and [browser and stdio exercise](../../tools/workspace/proposal-browser.mjs). Both also run under `npm run workspace:test`. Cover rejected batches, lost acknowledgements, competing saves and decisions, access withdrawal, replay, attribution and Undo with integrations disabled. Confirm submitted proposal data stays out of the published site and that restored workspaces retain the history without active grants.

The runner generates disposable author and reviewer keys. The [recovery tests](../../tools/workspace/recovery.mjs) interrupt a request before commit, lose a reply after commit and retry after browser reload. They also exercise an unnamed draft, two competing tabs, storage denial, a locked tab, reviewer visibility and an unrelated key. The [publication test](../../tools/workspace/publication.mjs) builds a temporary checkout with a public example and a live scene sharing identifiers with a private design. It checks the exported library, search, generated files, paths and build logs for private markers including a submitted answer. The [store tests](../../tools/playground-workspace-store.test.mjs) also upgrade a 1B database and verify that permission changes take effect on current and new connections.

The [history exercise](../../tools/workspace/history.mjs) saves named checkpoints, recovers a lost reply, compares a competing edit, saves the alternative and checks both phone previews as a reviewer. It cancels a restore, races another save, refreshes the comparison and retries the same restore after a lost reply. Check that all earlier revisions remain readable. The publication scan includes private checkpoint data. Run `node --test tools/playground-changes.test.mjs` for [comparison coverage](../../tools/playground-changes.test.mjs) across the saved document formats.

The same command exercises [whole workspace recovery](../start.md#back-up-and-restore-a-local-workspace). [File checks](../../tools/workspace/archive.test.mjs) cover private output, symlinks and overwrite attempts. [Database checks](../../tools/workspace/portability.test.mjs) reopen all four design formats and cover a concurrent change during backup, competing restores, revocations, retries, incompatible history, damaged files and rollback. The [browser rehearsal](../../tools/workspace/portability-browser.mjs) restores the editor-created data into a new database, restarts it and checks review replay, history and an independent edit with fresh credentials. The [Docker rehearsal](../../tools/workspace/portability-local.mjs) uses a temporary home, starts the named copy twice and compares a second export byte for byte. It removes its own labelled test volume. Both paths use the locally installed PostgreSQL image.

To check the designer experience by hand, [start a local workspace](../start.md#run-the-local-playground-workspace) with separate author and reviewer profiles. Change a saved screen name and wait for **Saved in this browser**. Reload the author tab and choose **Recover**. The reviewer should see the original name until the author saves to the workspace and the reviewer reopens it. Repeat with browser storage disabled. The editor should warn that recovery is unavailable while still allowing explicit saves.

## Desktop checks

After a build, `node tools/component-layout.mjs` checks every component page against the search index, specimen variants, available sections and registered feature screens. The component browser checks below also focus every **In the wild** link and verify that the scene reveals its target. The full `npm run verify` also updates [Gallery quality](quality.md). Use `npm run quality` to refresh the dashboard alone.

When changing discovery, metadata or templates, run `node --test tools/gallery-authoring.test.mjs`. This [isolated test](../../tools/gallery-authoring.test.mjs) adds, edits and removes all three page types. It checks the static build and a running development server without adding test pages to the checkout.

With a current Flutter bundle and a fresh static build, choose the relevant row.

```sh
node --test --test-name-pattern="component" tools/gallery-desktop.test.mjs
node --test --test-name-pattern="exploded" tools/gallery-desktop.test.mjs
node --test --test-name-pattern="foundation|Typography" tools/gallery-desktop.test.mjs
node --test --test-name-pattern="feature screens" tools/gallery-desktop.test.mjs
```

Use `node --test tools/gallery-desktop.test.mjs` for the whole desktop suite. For changes to the shared renderer, dock or section navigation, also run the [component interaction checks](quality.md#measure-component-interactions). Run `npm run verify` for the project gates. Browser review still matters. Try both presentations, light and dark specimens, reduced motion, keyboard and direct links. The [owner review](../workflow.md#status) is a separate step.

## Rename or remove something

1. Run `node tools/catalog.mjs --impact date-picker` with the existing ID. Check direct dependencies, Markdown links, scene slots, picks, usage mappings and design flows.
2. Search for the ID and Dart spelling too. The [catalog checker](../../tools/catalog.mjs) follows registered references. Custom examples, artwork and tests can contain additional names.
3. Update consumers before removing a source. Rebuild affected indexes and the Flutter bundle as needed. Run `npm run gallery:sync`, `npm run verify` and the relevant browser checks. Confirm the old entry has left search and incoming links still work.

## Diagnose a missing section

- **Only text appears.** Check the matching ID in the [specimen list](../../site/lib/specimens.g.json). A published spec may precede its live specimen.
- **A phone is empty or stale.** Confirm the Flutter bundle exists and matches the specimen. Rebuild it, then rebuild any static preview.
- **An anchor is missing.** Check the [section rules](../decisions/component-page.md) and the spec’s Purpose list formatting.
- **A screen is missing from In the wild.** Check the [feature registration and scene slots](features.md#connect-a-screen-to-its-components), then run `npm run build` and `node tools/component-layout.mjs` to check every link.
- **A feature shows the iPhone layout.** Confirm the requested [device mapping](features.md#supply-device-layouts) references a registered scene.
- **A class is missing.** Inspect `npm run specnames`. Only use `node tools/specnames.mjs --write` after confirming each new unbuilt class is intentional. Review the diff.

## Gallery archive

`npm run pack` replaces the local gallery chrome ZIP. To rehearse without replacing it, give [the packer](../../tools/pack.mjs) a new output path, such as `node tools/pack.mjs /tmp/aura-review.zip`. The archive includes the wiki and excludes local JSON configuration and licensed site fonts. Follow links into the full source tree from a repository checkout.
