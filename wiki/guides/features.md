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

For a new design, open [Feature designs](../reference/gallery.md#persistence-and-sharing) in Playground. Pick the feature and save a blank, an example or a copy. The [library](../../tools/design-store.mjs) discovers the file for the feature page, search, checks and wiki catalog. Run `npm run wiki:sync` after adding, removing or renaming one. No page or registry entry is needed for an ordinary Playground document.

For business bindings, start with [Schedule’s adapter](../../features/schedule/domain.ts) and the [editor contract](../../site/lib/playground/provenance.ts). Put an optional `domain.ts` beside the feature definition. Reuse sanitized definitions and the actual simulation. Give each operation and fact a stable ID and a revision that includes its inputs. Use [Sam’s request](../reference/gallery.md#review-a-domain-binding) to verify the result. Run `node --test tools/playground-documents.test.mjs` and `node tools/designs.mjs --check`.

Use [Playground](../reference/gallery.md#rebuild-schedule-or-timecard) to assemble phone screens from Aura components, bind local records and compare the result with a registered feature. Follow [Schedule on Duo](../reference/gallery.md#rebuild-schedule-on-duo) to build a two-pane layout over the same records and check both cover views. Follow [Clock](../reference/gallery.md#rebuild-clock) to author states, timed actions and a running total. Follow [Pay](../reference/gallery.md#rebuild-pay) for multi-step forms, conditional steps, linked compositions and responsive previews. Use the [five collection exercises](../reference/gallery.md#exercise-collections) for editable records, calculated totals, linked details and batch actions.

Use the [feature design bench](../reference/feature-designs.md) for requirements, permissions, state transitions and missing data. Follow [Swap and cover](../../features/schedule/requests/screens.ts), register the design in [the design index](../../features/index.ts) and wire the [bench page](../../site/pages/features/schedule/requests/index.astro). Run `npm run designs` and `node tools/designs.mjs --check`. Keep external source names and private material out of the repository.
