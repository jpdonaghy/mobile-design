[Aura wiki](../index.md) · [Develop a feature](../guides/features.md#assess-feature-design-readiness)

# Facilities repairs

## Written brief

People working in a building need to report faults and find out when they will be fixed. The facilities team needs to assign work, add progress notes, resolve a ticket and reopen it when a fix fails. Design the experience for a phone and check it on an iPad. Start with an empty Playground workspace. Use the editor and fictional records throughout. Choose the screens, layout and wording yourself.

- Report a problem with a room, description and requested completion date. Find an existing ticket and change its assignment. Track work from open through in progress to resolved.
- Start with a leaking tap and a broken light in Hall 2 and a loose handle in Office 3. Use different requested dates. A note belongs to one ticket even when another ticket has the same room. Try a note on a newly reported problem too.
- Require a resolution note to finish the work. Cancelling must leave both the notes and the ticket unchanged. Keep resolved tickets read-only until reopened. Keep the history when work resumes.
- During revision, change the name of the working state. Confirm that existing tickets, actions and filters still work. Save, reopen and repeat the exercise.

## What the teams built

Two designers started with empty Guided designs. They used [Build a flow](../reference/gallery.md#build-a-flow), Data and the Inspector, then saved the results in the [workspace](../../features/facilities-repairs/workspace.json) through the local editor.

| Design | How it works |
|---|---|
| [Repair desk](../../features/facilities-repairs/repair-desk/design.json) | Search by problem or room, filter by status, assign a person and start work. The designer renamed In progress to Working. Reopening returns a ticket to Open. |
| [Maintenance log](../../features/facilities-repairs/maintenance-log/design.json) | Filter by room, review the grouped queue in date order, assign and reschedule together. The designer renamed In progress to Underway. Reopening resumes work immediately. |

Both designs use [named states](../../site/lib/playground/states.ts) and record IDs. The original [change and handoff review](../guides/features.md#test-a-change-and-a-handoff) exposed the missing date, editable resolved tickets and disconnected notes. During the new exercise an iPad kept an actionable detail after a change emptied a filter. The [shared collection](../../packages/aura_gallery/lib/src/playground_records.dart) now preserves the order of named filters, including empty ones, and the [screen](../../packages/aura_gallery/lib/src/playground_screens.dart) clears a detail that leaves the visible results.

## Replay the exercise

1. Open [Repair desk](http://localhost:4321/sub/path/playground/index.html?feature=facilities-repairs&design=repair-desk) in Preview. Assign Leaking tap in Hall 2 and start work. Add a note. Open **Resolve repair**, try an empty answer, enter a draft and close. The status should still be Working and the draft should be absent.
2. Resolve with a note. The [save](../../packages/aura_gallery/lib/src/playground_data.dart) updates the ticket and inserts one note together. Only Reopen should remain available. Reopen and verify both notes. Broken light in the same room should have neither.
3. Report a second Leaking tap in Hall 2 with a different date and description. Add a note to the new ticket. Compare the two histories. On iPad filter by Open and start work. The ticket leaves the list, the detail clears and Working reveals the changed ticket. Try the calendar at 150% text.
4. In [Maintenance log](http://localhost:4321/sub/path/playground/index.html?feature=facilities-repairs&design=maintenance-log), choose Hall 2 and Broken light. Change its assignment and date. Finish and reopen it. Check the saved update and confirm the other Hall 2 ticket is unchanged.
5. Back in Design, use **Data → States** to rename the working state. Check its records, action, forms and filters. Undo, then Redo. For overlapping reservations, repeat the [Equipment revision](equipment-reservations.md#revise-the-flow).

The [Chrome exercises](../../tools/playground.test.mjs) cover the saved flow and the editor. Run `node --test tools/playground-{documents,states,related,temporal,handoff}.test.mjs` for the document checks and `../../tools/flutter.sh test` in `packages/aura_gallery` for the [transaction tests](../../packages/aura_gallery/test/playground_related_test.dart).

Open [Repair resolved](http://localhost:4321/sub/path/playground/index.html?feature=facilities-repairs&design=repair-desk&point=5b65b947-3e4a-463d-a0ad-244a4c4f45ea) to inspect the assignment and resolution note. Reopen the ticket and check Broken light in the same room. Replay should restore exactly one resolution note. A fresh Preview from Design starts with the original records. Only explicitly saved [review points](../reference/gallery.md#review-points) retain changes. These designs use fictional data and simulate the interaction without establishing service permissions.
