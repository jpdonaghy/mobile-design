[Aura wiki](../index.md) · [Develop a feature](../guides/features.md#explore-a-flow-before-implementation)

# Equipment reservations

## Written brief

Employees share equipment at two sites. Someone preparing for a workshop wants to find the right item, choose a time, reserve it and see what happens next. A coordinator decides requests for restricted equipment. Design a mobile experience for both sides of that exchange. Choose your own wording, screens and layout.

Start in an empty workspace. Create a new feature called **Equipment reservations**. Use only the visible Playground and fictional records. Each period below is an offer for the same day, 18 January 2027. Times are local.

| Item | Site | Asset | Period | Policy |
|---|---|---|---|---|
| Projector | North | N1 | 09:00–11:00 | Instant |
| Projector | North | N1 | 10:00–12:00 | Instant |
| Projector | North | N1 | 11:00–13:00 | Instant |
| Projector | South | S1 | 09:00–11:00 | Instant |
| Camera kit | North | C1 | 13:00–15:00 | Approval |
| Camera kit | North | C1 | 14:00–16:00 | Approval |

- Help an employee find an item by name and distinguish similar offers. Make it possible to recover from an empty search. Show the chosen asset, location and time before committing.
- Reserve an instant offer and cancel it. A pending or confirmed reservation blocks overlapping times for that asset. An adjacent period or a different asset is still available. Explain a conflict and let the person try another choice. Include a failed update and a retry with no duplicate booking.
- Let an employee request the camera, see that approval is pending and withdraw the request. Demonstrate both approval and refusal and what the employee sees afterwards. A refusal releases the period. Demonstrate a coordinator decision in the same session. Identify any steps that would need real permissions or a service.
- Provide a way to enter and save a short note for a selected offer. Cancelling the edit must leave the previous value intact. Check another offer is unchanged.
- Check the result on a larger device and with larger text. Save the design, reopen it and repeat a journey. A fresh Preview should start with the original offers.

A fresh reviewer should be able to find the saved design, try a conflict and an approval, change one detail in a separate copy and verify the original remains intact.

## Results

On 2026-12-28 two independent red teams worked from this brief in separate local checkouts. Each created its feature through **Feature designs → New feature**, entered the offers in Data, built the interaction through the visible editor and saved it there. The two original design files now share [one workspace](../../features/equipment-reservations/workspace.json). The comparison copies stayed in the exercise checkouts.

| Run | What the designer made | What the exercise exposed |
|---|---|---|
| [Workshop planner](../../features/equipment-reservations/workshop-planner/design.json) | The first team used the component picker, site filters, offer sheets, a separate coordinator sheet and a record form. | An action row on a sheet read the board behind it. Saving a note reported success while adding a blank offer. Retesting the same link after the [renderer fix](../../packages/aura_gallery/lib/src/playground_screens.dart) updated S1, preserved a cancelled edit and left N1 alone. |
| [Workshop desk](../../features/equipment-reservations/workshop-desk/design.json) | The second team used [Build a flow](../reference/gallery.md#build-a-flow) for a searchable list, responsive details, an edit form, transitions and a review queue. | A blocked offer could still read Available. The [shared interval check](../../packages/aura_gallery/lib/src/playground_actions.dart) now supplies an optional temporary label to readouts and text search. Cancelling the conflict restores the underlying value, including a prior refusal. |
| Fresh handoff | A third reviewer started without a saved link, found Workshop desk, tried the employee and coordinator journeys, saved a copy and changed the copy’s title. | The original and copy reopened with different headings. At iPad 150%, an empty search kept a previous detail actionable. After the [filter fix](../../packages/aura_gallery/lib/src/playground_records.dart), a matching search retained it, an empty result removed it, and clearing allowed a new selection. |

The teams moved coordinator review into view, distinguished blocked and confirmed offers, and tried longer notes at larger text sizes. The shared editor exposes [value wrapping](../../packages/aura_gallery/lib/src/playground_layout.dart), selection-based [form headings](../../packages/aura_gallery/lib/src/playground_controls.dart) and explicit [edit-only or create-only saves](../../packages/aura_gallery/lib/src/playground_forms.dart). The two designers each chose an edit-only form. The final headings and camera recovery text were polished in the editor after the independent handoff.

## Replay the exercise

1. Open [Workshop desk](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-desk) and select **Preview**. Search for an absent item, clear, then open N1 at 09:00. Reserve it. The first update fails without changing the offer. Retry, close and search for “unavailable”. Only N1 at 10:00 should match. Clear the search. N1 at 11:00 and S1 at 09:00 are still available.
2. Cancel the reservation. Request C1 at 13:00, confirm 14:00 is blocked, withdraw and request again. Switch **Viewing as** to **Coordinator**, open **Coordinator review** and decline. Switch to **Employee** to request 14:00, then return to **Coordinator** to approve it. The employee sees the decision on the same records.
3. Open [Workshop planner](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-planner). Edit the South offer through **Workshop note**. Save, reopen, start another edit and close it. Verify the original note and compare the North offer. Return to Design and start a fresh Preview. The original six offers should be back.

The [document tests](../../tools/playground-documents.test.mjs) cover creation, separate copies, promotion and generated layers. The [browser tests](../../tools/playground.test.mjs) use the saved designs and a new blank canvas. Run the [local checks](../guides/verification.md) after changing the editor or renderer.

## Review a handoff

The saved Workshop desk now has two [Preview roles](../reference/gallery.md#preview-roles). The employee can edit offers and the coordinator can decide requests. Open these links in a fresh tab against the same checkout or static build.

- [Camera awaiting approval](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-desk&point=22c03c5a-b49f-4517-9f75-a46cd42989d2) opens the coordinator’s queue. Switch to Employee, inspect the pending offer, then return to Coordinator to approve. The open employee detail should now show Confirmed. Replay and decline to release the adjacent slot.
- [Projector update failed](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-desk&point=1551ac2c-d144-4fa6-8195-bb0de872a86e) opens the employee’s 09:00 offer with Retry. Retry once, check the conflict and replay on iPad.

Both points were captured in the editor. [Chrome tests](../../tools/playground.test.mjs) follow the saved links. The [document checks](../../tools/playground-handoff.test.mjs) cover reordering, renames, stale records and changed rules.

## Scope

These are fictional, fixed offers in one Preview session. The coordinator and employee share the table. The exercise tests the interaction and branching, including a simulated failure. It does not establish authenticated ownership, permission enforcement, concurrent booking safety or durable service behavior. No live scene or domain provider is registered for this study.

Use the [change and handoff checks](../guides/features.md#test-a-change-and-a-handoff) to repeat the later review of waiting values, pickup times and a pending camera request.

## Revise the flow

The original study duplicated numeric times in display text. During [Facilities repairs](facilities-repairs.md), both designers’ saved solutions were updated in the editor to use [Time ranges](../reference/gallery.md#build-a-flow). On a disposable copy of Workshop desk, shorten the first offer by changing End from 11 to 10. The list, detail and search should agree on 09:00–10:00. Reserve it, retry and check that 10:00 remains available.

Workshop desk also uses named states. Rename Pending to Awaiting review in **Data → States**. Request the camera at 13:00. Verify withdrawal is offered, the 14:00 slot is blocked and the coordinator can approve. In a separate experiment, change only **Request camera → New value** to Submitted. [Checks](../../site/lib/playground/checks.ts) should flag the unknown state, approval queue and occupied values. Undo the edit.
