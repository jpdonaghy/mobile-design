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

Open [Feature designs](../reference/gallery.md#persistence-and-sharing) in the local Playground. **New feature** asks for a name, purpose and description. It creates a [workspace](../../features/equipment-reservations/workspace.json) marked **In design** and opens an empty guided design. You can also select an existing feature and save a blank design, an example or a copy. Run `npm run wiki:sync` after adding, removing or renaming one. The [library](../../tools/design-store.mjs) discovers saved designs for search, checks, the wiki catalog and any live feature page. It requires no custom page, domain adapter or registry entry for an ordinary design.

Use [Build a flow](../reference/gallery.md#build-a-flow) to connect real layers and records. Try the [Facilities repairs brief](../studies/facilities-repairs.md#written-brief) for [state and time bindings](../reference/gallery.md#edit-states-and-time-ranges) or the [Equipment reservations brief](../studies/equipment-reservations.md) from a new workspace before reading the two solutions. To release a live feature later, use the same folder and follow the normal screen requirements above. The [workspace decision](../decisions/playground-workspaces.md#features-before-the-first-live-screen) explains how links survive.

For business bindings, start with [Schedule’s adapter](../../features/schedule/domain.ts) and the [editor contract](../../site/lib/playground/provenance.ts). Put an optional `domain.ts` beside the feature definition. Reuse sanitized definitions and the actual simulation. Give each operation and fact a stable ID and a revision that includes its inputs. Use [Sam’s request](../reference/gallery.md#review-a-domain-binding) to verify the result. Run `node --test tools/playground-documents.test.mjs` and `node tools/designs.mjs --check`.

Use [Playground](../reference/gallery.md#rebuild-schedule-or-timecard) to assemble phone screens from Aura components, bind local records and compare the result with a registered feature. Follow [Schedule on Duo](../reference/gallery.md#rebuild-schedule-on-duo) to build a two-pane layout over the same records and check both cover views. Follow [Clock](../reference/gallery.md#rebuild-clock) to author states, timed actions and a running total. Follow [Pay](../reference/gallery.md#rebuild-pay) for multi-step forms, conditional steps, linked compositions and responsive previews. Use the [five collection exercises](../reference/gallery.md#exercise-collections) for editable records, calculated totals, linked details and batch actions.

Use the [feature design bench](../reference/feature-designs.md) for requirements, permissions, state transitions and missing data. Follow [Swap and cover](../../features/schedule/requests/screens.ts), register the design in [the design index](../../features/index.ts) and wire the [bench page](../../site/pages/features/schedule/requests/index.astro). Run `npm run designs` and `node tools/designs.mjs --check`. Keep external source names and private material out of the repository.

If a bench gains an editable version, [check which page Gallery quality measures](quality.md#check-which-page-a-design-opens) before interpreting a size warning.

### Assess feature design readiness

At the 2026-12-28 review after Compose, the [catalog](../catalog.md#features) listed four registered features. All three saved Playground designs and the only [domain provider](../../features/schedule/domain.ts) belonged to Schedule. A [live feature definition](../../site/lib/authoring.ts) still requires at least one screen. The subsequent [Equipment reservations exercise](../studies/equipment-reservations.md) introduced design workspaces that can precede that screen.

The [guided exercises](../decisions/playground-workspaces.md#guided-design-review) tested adding components to a responsive screen. [Shift handover](../studies/shift-handover.md) tested creating, finding and changing records across screens. For a new brief, check whether someone can connect a list, detail and form from empty, recover from a failed action, save, and let another person reopen and exercise the result. Record where the designer needed outside instructions, sample data or a new business capability.

Keep the evidence separate. [Editor checks](../reference/gallery.md#check-a-playground-design) can be clear on an empty screen. The [repository checker](../../tools/designs.mjs) tests document integrity and reports references for the hand-written bench. A reviewer still needs to exercise the intended outcomes in Preview. Use [review points](../reference/gallery.md#review-points) where they can reproduce the starting conditions, and describe any remaining manual steps.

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
