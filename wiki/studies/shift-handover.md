[Aura wiki](../index.md) · [Playground](../reference/gallery.md#playground-study)

# Shift handover

## Written brief for the usability exercise

On 2026-12-28 two independent agent red teams worked from this brief in a blank Schedule design. Each team chose its screens, wording, components and interactions.

A team member taking over a shift needs to find outstanding work quickly and leave useful notes for the next person. Design a mobile experience for one team sharing a handover log.

- Make it easy to distinguish open and completed work, see the area and find a note by title. A search with no matches should offer a way back.
- Open a note to read the full instructions. A team member can mark that note done, see the change in the log and undo a mistaken completion. A completed note stays readable.
- Let someone leave a note with a title, work area and instructions. All three are required. A new note starts open. Cancelling adds nothing.
- Try a long note, larger text and a wider device. Keep the same work available when the device changes. Use fictional data only. The prototype can simulate changes for one session.

Use these starting notes. Two people have left similar work in different areas.

| Title | Area | Instructions | Status |
|---|---|---|---|
| Check delivery | Front desk | Count the blue crates and leave the signed receipt in the handover tray. | Open |
| Check delivery | Stockroom | Match the cartons to the packing list. Set any damaged cartons aside, note their numbers and leave the list on the desk for the afternoon team. | Open |
| Return keys | Loading bay | Put the spare set back in the key cabinet. | Done |
| Restock labels | Packing | Refill the label dispenser before the next collection. | Open |

A successful run finds both deliveries, completes just the stockroom work, reverses that change and leaves a new note that can be found and read. A fresh Preview starts with the original log.

## Results

Both teams built and exercised the feature through the visible editor in Chrome. Each started at **Designs → Schedule → Blank design**. They repeated their builds after fixes. The exercise tested the design tools with agents. A study with human designers could still reveal different difficulties.

| Approach | What the reviewer built | Result after fixes |
|---|---|---|
| A, saved under [Schedule → Shift handover](../../features/schedule/shift-handover/design.json) | A grouped list with title and area on separate lines, a full-screen detail, side-by-side detail on iPad and a floating Add note action | Passed from blank and again after saving and reopening |
| B, in memory | A definition row for title and area, a detail sheet and a Leave a note button | Passed the same tasks in one Preview, including reading a new long note in the sheet at 150% |

Both teams kept the search while completing and undoing the stockroom note. The other delivery stayed open. Both could read completed work, clear a failed search, see three required errors, cancel a draft, and find a newly added note under Open. Changing from phone to iPad retained the work. Leaving Preview and starting again restored four notes.

A third reviewer tried just the list and creation path without seeing the solutions. They found the new defaults unassisted and searched the four starting notes. After an editor reload they rebuilt with one sample, validated and cancelled a draft, then created and found a second open note. This shorter retest did not cover completion.

## What changed in the tools

- **Entering records.** The first team found that typing in one cell lost everything after character 100. [Data](../../site/lib/playground/tables.ts) now preserves the full instruction. [New row defaults](../../site/lib/playground/model.ts) supply Open without a fourth question. The [Preview model](../../packages/aura_gallery/lib/src/playground_data.dart) applies them once on insert. Edits and Undo keep the previous values.
- **Finding controls.** The second team searched for “search” and initially got no result. The [picker](../../site/lib/playground/picker.ts) now finds Collection controls and can offer a compatible parent on the current selection path. The fresh reviewer mistook a standalone Text field for a Form field. The [catalog](../../site/lib/playground/catalog.ts) distinguishes those roles and starts new navigation and floating buttons without example tools or a status dot.
- **Protecting bindings.** The second team duplicated Title, picked Area and found the original had changed. [Connection review](../../site/lib/playground/checks.ts) now resolves the copy first. They repeated the edit and checked both bindings. The [local design writer](../../tools/design-store.mjs) also follows changes to the live catalog so newly available options survive validation.
- **Using the result.** The iPad selection now points to the active detail pane. A checkmark had looked like completion. Chrome accessibility checks exposed a disabled [Search Field](../../specs/components/02-inputs-and-forms/search-field.md), a repeated clear label and a visible Undo action missing from the live canvas. The [browser regression](../../tools/playground.test.mjs) searches by title, checks the full note, activates Undo with Enter and exercises creation, resizing and reset.

The two layouts remained different. The acceptance criteria were finding and changing the correct note, retaining the full text and using the existing Aura components. The fictional notes have no production service or multi-user synchronization. See the [Playground testing guide](../reference/gallery.md#stress-test-a-playground-design) for the next exercise.
