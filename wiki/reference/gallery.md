[Aura wiki](../index.md)

# Flutter gallery

Paths in this guide are relative to `packages/aura_gallery/` unless a repository path is given. Start with [Components](../guides/components.md) or [Features](../guides/features.md).

The gallery's live renders: one Flutter web engine per page visit, one view per host element.
Web only, multi-view. See `lib/main.dart` for the contract and `web/flutter_bootstrap.js` for the
page side.

From the repository root, `npm run gallery` builds the bundle (the first command below) and copies
it to `site/public/flutter`, where the site serves it. By hand, from `packages/aura_gallery/` (no CDN, everything
relative to the bootstrap script's URL):

    flutter build web --release --no-web-resources-cdn --wasm
    flutter build web --release --no-web-resources-cdn --no-wasm-dry-run   # CanvasKit alone for comparison

The [loader](../../packages/aura_gallery/web/flutter_bootstrap.js) selects Skwasm on capable Blink and WebKit browsers and keeps the CanvasKit fallback. Skwasm can rasterize on a worker when the page is cross-origin isolated and shared memory is available. On plain static storage it stays on the main thread. WebKit uses a shared renderer to avoid exhausting graphics contexts as each phone enters the page. When testing older WebKit versions, check for blank phones after a long visit because the CanvasKit fallback can still reach that limit. Serve `.wasm` as `application/wasm` and `.mjs` as JavaScript. Both paths use the same Flutter widgets, device scale, shaders and local assets. The [build identity](../../tools/renderer.ts) includes the JavaScript fallback and the WebAssembly module and loader together. Keep them together in [retained reviews](../../tools/workspace/runtime.ts). Older JavaScript-only reviews keep their original identity.

Needs Flutter 3.50.2 or later: 3.47.x draws every view at the size of the last view rendered in
a frame (a race on the shared offscreen surface, fixed in 3.50).

Harness (plain pages, an exact-keys static server under `/sub/path/`, the Chrome on this machine):

    node harness/run.mjs [--bundle build/web] [--query renderer=skwasm] [--tag name]
    node harness/server.mjs   # then open http://127.0.0.1:4870/sub/path/harness/views.html

Review loop with hot reload and restart: start the harness server (or the site's dev server, see
`web_dev_config.yaml`), run `flutter run -d web-server --pid-file /tmp/aura.pid`, open the page
through http://127.0.0.1:4871/sub/path/…?bundle=/ and send `kill -USR1` (reload) or `-USR2`
(restart) to the pid after an edit.

### Rendering on a worker

Run `npm run gallery` after changing the loader. On localhost, `npm run dev` supplies [isolation headers](../../tools/gallery-headers.mjs). `npm run build` followed by `npm run preview` exercises the same bundle without them. Neither path needs a service worker. A host that already overrides `window.auraGalleryConfig.engine.forceSingleThreadedSkwasm` retains that choice.

For an isolated host, serve the document and its workers from the same secure origin with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Keep the embedding policy on conditional responses, including HTTP 304. Test a second full visit in WebKit. The Afterlight worker must still load from cache and the Stage must accept input while Glass loads. Check any embedded pages, external resources and opener-dependent flows before adopting the headers elsewhere. Existing static hosts can keep their configuration.

The [view readiness check](../../packages/aura_gallery/lib/src/gallery_app.dart) waits for a new isolated view's canvas to acquire its backing dimensions. Skwasm sets them as it transfers the first bitmap. This keeps a cold worker from clearing the loading status too early. The check falls back after two seconds if the renderer changes its markup. A pooled surface already has a canvas, so it continues to use the scene's own settlement signal. When upgrading Flutter, run the [view tests](../../tools/view-pool.test.mjs) against Chrome and WebKit to check this boundary independently of the engine-wide first-frame event.

[ScenePage](../../packages/aura_gallery/lib/src/scene.dart) uses stable keys for the screen, header and bottom bar. It looks up floating controls within their own branches, searching the page only for a floating action button. Its layout reserves the header's natural height in Flat and floats it over scrollable content in Glass. When adding a scene, keep state in those branches and test a scrolled page in both directions with the [scene test](../../packages/aura_gallery/test/scene_page_test.dart).

When the material dial closes, the [dock](../../site/lib/dock.ts) measures its starting position before updating the glyph and selected key. The choice and focus change immediately. The [environment controller](../../packages/aura_gallery/lib/src/environment.dart) gives the browser a frame to start the fold before scheduling the Flutter update. It reads the latest attributes at that point, so a quick reversal wins. Reduced motion and changes outside an animated fold use the usual immediate update. [Measure both feedback and delivery](../guides/quality.md#measure-component-interactions) when changing this sequence.

## The page-side contract

Everything a page does with a view, and everything a view says back. A page that keeps to this
needs nothing else.

### Boot and views

- Before the bundle loads, set `window.auraGalleryConfig` (`lib/src/config.dart`): `fonts`, a list
  of `{ family, weight, url }`; `fontFamily`, the family to use (the first font's by default);
  `semantics`, true to build the semantics tree at start.
- Load `flutter_bootstrap.js` once per visit. `window.auraGallery.app` resolves to the app. Existing standalone pages can keep their classic script tag. For a dynamic import, set `window.auraGalleryConfig.base` to the bundle directory URL with a trailing slash before importing. [the Gallery loader](../../site/lib/gallery-boot.js) shows how to derive it under a subpath. An import lets the rest of the page finish loading even when the bundle request is slow.
- On direct entry to a component with a live Stage, [the Gallery loader](../../site/lib/gallery-boot.js) starts the engine while the page initializes. Keep it at the start of the body so the watch for engine styles excludes the page's own stylesheets. Other pages request the same engine when they need a view. The [view manager](../../site/lib/aura-views.ts) still owns mounting, navigation and the ready signal. In Glass, [the Flutter app](../../packages/aura_gallery/lib/main.dart) can load the lens during font setup. Check the [first glass frame](../guides/quality.md#measure-the-first-glass-frame) independently of readiness.
- The gallery borrows one `data-aura-surface` element per visible or preloaded host.
  `site/lib/aura-views.ts` calls `app.addView` only when the pool is empty. Flutter Web
  keeps a hot-restart listener for every removed view, so the gallery avoids `removeView`
  during navigation. The number of engine views follows peak simultaneous demand.
- The outer `data-aura-view` host owns the attributes and receives the events. After a
  batch of attachments or detachments the page dispatches `aura:views-changed` on
  `document`. Flutter drops parked surfaces from the widget tree. A new host gets fresh
  specimen state, focus and a new `aura:ready` signal, even if the dimensions match.
- On a component page, [scene loading](../../site/lib/scene-loading.ts) starts with Stage. It prepares the first variant after a quiet second. A press or drag postpones that work until a second after release. A section jump prioritizes the chosen phone and its neighbours. During [section travel](../../site/lib/preview/section-travel.js), [framed phones](../../site/styles/phones.css) give the browser a temporary hint to prepare the tilted neighbours’ rounded screen clips. Check that it clears after arrival or interruption.
- The [host](../../packages/aura_gallery/lib/src/gallery_app.dart) keeps visited screens mounted. The [gallery binding](../../packages/aura_gallery/lib/main.dart) skips GPU submissions for paused surfaces during drawing. A paused scene stops its animation clock and defers new appearance settings, geometry checks and backdrop sampling. Resuming reads the current settings together and preserves input and scroll position. Only a page change or dialog close returns a borrowed surface to the pool.
- Standalone pages can still call `app.addView({ hostElement, initialData: { specimen,
  variant, mode, screen, scene, slot, anchor, wash } })` with a fixed host.
- `mode` is where the view sits:
  - `stage` and `loupe`: a fixed box. The specimen gets loose constraints, at most the view less
    `spacing.s6` on every side, and is centred.
  - `tile`: the same, less `spacing.s4`.
  - `inline`: the view sizes to its content (pass `viewConstraints` with an open height). The
    specimen keeps the page's width and its own height.
  - In every mode a specimen too big for its room is laid out at the size it needs and scaled
    down whole. It is never squeezed or clipped. A specimen needs no `Center` of its own.

### In: attributes

On `<html>`, for every view at once:

| Attribute | Values |
|---|---|
| `data-theme` | `light`, `dark` |
| `data-palette` | `cool`, `black`; anything else falls back |
| `data-density` | `compact`, `comfortable`, `spacious` |
| `data-radius` | `sharp`, `soft`, `pill` |
| `data-card` | `flat`, `soft`, `elevated` |
| `data-material` | `flat`, `glass`; anything else falls back to `flat` |
| `data-text-scale` | a positive number, `1` by default |
| `data-motion` | `reduced` holds everything still; anything else moves |
| `dir` | `ltr`, `rtl` |

On the host, for that view:

| Attribute | Means |
|---|---|
| `data-aura-paused` | Managed by the component page after the first frame. Leave unset on standalone and interactive hosts. |
| `data-variant` | the variant; unknown or missing: `initialData.variant`, else the first |
| `data-state` | a state id. `pressed`, `hovered` and `focused` are held by the gallery: the specimen sits under an `AuraShownState` with that flag set, so its components show the state as real input would. Every value, those included, reaches the builder as `args.state` |
| `data-layers="on"` | the Layers view: the parts pulled apart in depth, each labelled |
| `data-part` | the selected part in Layers |
| `data-screen` | a phone's screen, `360x720`, or `360x720 full` for a specimen that draws the whole screen: the specimen is laid out on a screen of that size, scaled to the view |
| `data-scene` | a scene's id (`lib/scenes/`): the view draws that whole screen of real components. Unknown: the specimen alone |
| `data-slot` | a slot of the scene: the specimen's variant stands there, under the host's `data-state`, and everything else takes no pointer or focus and reads as one label. Missing: the scene plain. Unknown to the scene: the specimen alone. With no `data-specimen`, the scene's own component in the slot, lit |
| `data-wash` | how far the rest of a scene is washed back, `0` to `1`; not at all without it |
| `data-anchor` | with `data-slot="overlay"`, a listed slot of the scene the overlay stands against: `Scene.anchorOf` tells the specimen where it is. Otherwise ignored |
| `data-material` | `flat` or `glass` for this view alone, whatever the page says: a feature's screens are shown in glass. Missing: the page's |
| `data-scene-scroll` | the scene's page scrolls by hand: a drag that begins off the lit component, or the wheel over the view. What moves is what scrolls under the hand: a sheet's own scrolling where a sheet stands, the page's elsewhere. Nothing else in the scene answers, apart from the slots a scene keeps live while it is plain (`Scene.live`: a week, a filter). A turn of the wheel is the scene's only if it began over the view with the page at rest and the scene had room to go that way; any other turn is the page's |
| `data-lit` | written by the site, never read by the view: the last `aura:lit` as `<top> <bottom> <left> <right>`, four decimals; gone when nothing is lit (`site/lib/aura-views.ts`) |

### Out: events

Each is a bubbling `CustomEvent` on the host. The view never selects anything by itself: a tap
reports, and the page answers by setting the attribute (or not).

| Event | `detail` | When |
|---|---|---|
| `aura:ready` | `{ specimen, variant, viewId, found, scene, slot }` | the first frame is on screen; a scene's, once it has settled (measured itself and scrolled its slot into view) |
| `aura:parts` | `{ parts: [{ id, label }] }` | the parts this variant draws, back to front; again when they change |
| `aura:measures` | `{ measures: [{ id, label, value, token, part }] }` | once known, and again whenever any value changes, and only then |
| `aura:part` | `{ id }`, `id` null on empty space | a tap in Layers |
| `aura:lit` | `{ top, bottom, left, right }`: the lit slot's box as shares of the view's box, 0 to 1, from its top and its left edge (left and right stay put in right to left); null when nothing is lit | once a scene has settled, then each time the box moves by more than half a pixel (text size, density, direction, a state, a variant, a new scene or slot); null when a view that was lit stops being lit. A view never lit sends none |

`aura:measures` lists, piece by piece in stack order, each piece's width and height read from
its live box (ids `<part>.width` and `<part>.height`, labels "Width" and "Height", `token` null),
then the specimen's declared measures that belong to that piece. A declared width or height of a
piece takes the automatic one's place. A declared measure belongs to its own piece (a size, an
inset, a corner) or, for a gap, to whichever of its two pieces is later in the stack. It is left
out of a variant that does not draw every piece it names, or that is not in its `variants`.
`value` is a number in logical pixels of the component, rounded to 0.01, so it follows density,
text size, radius and reading direction; a corner's value is the theme's radius (boxes cannot
show one), at most half the piece's short side. A specimen or variant with no parts sends an
empty list.

### Keyboard

Each view has the default shortcuts and actions and its own traversal group. Tab and Shift+Tab
move through the specimen's controls in reading order, Enter and Space activate the focused one.
Tab past the last control (or Shift+Tab before the first) hands focus back to the page, to its
next (or previous) focusable element. A view with no focusable control is still one Tab stop:
the engine makes every view focusable, and the next Tab leaves it. In Layers the component takes
no pointer input.

A view takes the keyboard only when the hand puts it there: a press in it, or Tab from the page.
Until then nothing in it can be focused, so a component that asks for the keyboard as it opens
(a sheet, a full screen page) does not take it from the page or from another view. On the first
press, what asked gets it.

A press puts the keyboard in the view and on no control: the next Tab goes to the first control,
and Shift+Tab to the last. Where something asked for the keyboard as it opened, the press gives
it that. The engine reports a press as it reports Tab coming in, and would put
the keyboard on the first control with no ring to show it, so the view tells the two apart
itself (`_pressed` and `_ground` in `lib/src/gallery_app.dart`). `node harness/keyboard.mjs`
proves it.

### Scenes

A scene is a full phone screen written once from real components, with named slots where a
component stands (`lib/src/scene.dart` says how to write one).
Every scene is drawn on a phone: a status bar stands over its head (the clock, the camera's
housing, signal, wifi and battery), and the scene's top inset is the bar's height, so whatever
is at the head of the screen leaves room for it.

A scene is a picture: with a component lit in it, only that component answers. A scene can name
a few of its slots as live (`Scene.live`), and hold what they change. Shown plain, as on a
feature's page, those answer to the pointer and the keyboard: the Schedule's weeks and its
choice of days. Everything else on the screen stays a picture. A scene that plays a flow builds
itself in `LocalOverlay`: what it then opens over itself, a sheet, a list, a calendar, a toast,
opens inside the phone and answers to the pointer too.

When a whole workspace is live, put its local navigator inside the live slot. In
[Playground](../../packages/aura_gallery/lib/src/playground.dart) this keeps toast actions such as
Undo in the same keyboard and accessibility tree as the canvas. [Scene hit testing](../../packages/aura_gallery/lib/src/scene.dart)
still restricts ordinary scenes to their live slots.

An author looks at a scene from its one file, without the web bundle or the indexes:

```sh
node tools/scene-shot.mjs --file packages/aura_gallery/lib/scenes/<name>.dart[:<slot>[:<specimen>[:<variant>]]] --out <folder outside the repo>
```

It compiles that scene file and, when a specimen is named, that specimen's own file, and nothing
else, so authors working side by side do not stop each other. `--file` may be given more than
once; `--theme both`, `--wash`, `--state` and `--semantics` work as for scenes by id, and
`--text <scale>`, `--dir rtl` and `--density compact|spacious` draw it as the page's controls
would (the picture's name says which). Each run
writes its entry to `test/.scene-shot-<run>/` (git-ignored) and removes it when it ends; the
drawing is `test/scene_shot_runner.dart`, in Chrome. Authors do not run `tools/scenes.mjs`.

Whoever brings the scenes home runs `node tools/scenes.mjs`: it lists the scene files in
`lib/scenes.g.dart` and `site/lib/scenes.g.json`, and with `--check` also checks the site's picks
(`site/lib/scene-picks/`). After that, `node tools/scene-shot.mjs <scene id>[:<slot>…]` draws
listed scenes by id (`test/scene_shot.dart`, from the indexes).

### Overlays

A sheet, dialog, menu or toast stands in a scene's `overlay` slot, over the whole screen. Its
specimen has a second form for it, chosen by `args.slot == Scene.overlay`. Alone (`args.slot`
null) the specimen stays as it was. `lib/specimens/sheet.dart`, `confirm_dialog.dart` and
`toast.dart` show the pattern.

Alone, an overlay stands on a box for a phone's screen. `lib/src/stage.dart` has the pieces, so
a specimen does not write them again:

- `PhoneScreen`: the box, `phoneScreen` (360 by 720) unless given a `size`, with a hairline
  round it, paper behind (`paper: false` when the page brings its own) and a clip.
- `LocalOverlay(page: ...)`: a navigator of its own under `AuraOverlayScope.local`, so what the
  page opens opens inside the box, and Tab past either end goes on to the page around the view.
- `Scrim(AuraSheet.scrimOf)`: the scrim as the Layers piece `scrim`, in the colour the real
  route draws, read where it stands.
- `noop`: a tap that does nothing, for a control that must look live.

`args.byHand` is true on a stage or in a loupe, where the specimen is there to be tried. In a
tile or inline it is false, and a specimen that scrolls takes no pointer, so the page scrolls.

- **What it draws.** Its own layer and nothing else: the component open, its scrim if it has one.
  No box for the screen and no page of its own behind it. The scene is the page behind it.
- **Standing still.** Build the component itself, not its `show…` call: no route, so no entrance.
  Lay it out as its route lays it out at rest: a sheet at the foot of the screen, a dialog in the
  middle kept `s6` from the edges. A variant that is about opening (the sheet's `live`) draws its
  resting form here, and its pick is `null`. A sheet's body still rises into place once as the
  scene opens: that is the sheet's own reveal, and pictures are taken after it.
- **The scrim.** The one its route draws, in the same colour and strength, read from the
  component: `AuraSheet.scrimOf` for a sheet (the page dim, `aura.pageDim()`), and
  `AuraConfirmDialog.scrimColor` for a dialog (the page dim, halved under a glass dialog). Never rebuild it from `surfaces.scrim` by
  hand. A toast has none. The
  scene is not washed while the overlay is lit; the scrim does that.
- **What is lit.** An overlay covers the screen, so the page is told nothing is lit until the
  specimen marks its panel: wrap it in `SceneLit(part: 'surface', child: sheet)`, with the
  `AuraPart` id of the panel, or with no `part` when the child is the panel itself. Sheet does.
- **Above the bar.** `Scene.footOf(context)` is how far up the scene's navigation bar is drawn.
  A toast stands `s2` above it and `s4` in from each side. A page footer or a sheet footer in the
  scene is not counted, so do not put a toast over one.
- **Against a slot.** A menu opens from its trigger, and the trigger belongs somewhere on the
  page: a heading's end, the top bar's end. The pick names that slot, `"anchor": "<slot id>"`,
  beside `"slot": "overlay"`, at the top or for one variant. `Scene.anchorOf(context)` is where
  that slot stands, in the overlay's own pixels, or null with no anchor. Give it `part:` an
  `AuraPart` id to get one piece of what is in the slot instead (a section header's `row`, the
  top bar's `content-row`); the whole slot if there is no such piece. Place the trigger from it
  by the spec's distances, never by shares of the screen. It is measured after each frame and
  changes when the slot moves: text size, density, reading direction, the scene scrolling the
  slot into view (it does that for an anchor as for a lit slot, without the wash). One frame
  after a change the overlay has caught up. `lib/specimens/action_menu.dart` shows it.

  How it travels: the pick, then `site/lib/scenes.ts` (`sceneFor` keeps an anchor only for the
  overlay and only when the scene lists it), then `data-anchor` on the view's host (`Room.astro`,
  `UseReel.astro`, `room.ts` as the page changes, `aura-views.ts` at boot), then
  `gallery_app.dart`, which hands it to `SceneView(anchor:)`. The slot carries a key the scene
  finds it by.
- **Checking.** Draw every variant over the page it will stand on, in both themes, and each
  state with `--state`; with an anchor, give it with `--anchor` and draw it once larger
  (`--text 1.5`) and once with `--dir rtl`:

  ```sh
  node tools/scene-shot.mjs --file packages/aura_gallery/lib/scenes/<name>.dart:overlay:<specimen>:<variant> --theme both [--anchor <slot>] --out <folder outside the repo>
  ```

  Look for words cut off and for anything it covers that it should not. Then pick it in
  `site/lib/scene-picks/<component id>.json` with `"slot": "overlay"`. A variant can name a page
  of its own whose words suit it better, or `null` when it does not suit a phone.
  `node tools/scenes.mjs --check` fails an anchor the scene does not list.

A running dev server reads the picks and `site/lib/scenes.g.json` from disk each time it draws a
page, so a new pick or a new list shows when the page is loaded again. Nothing needs touching.

### Playground study

Open the [title menu](../../site/components/GalleryMenu.astro) at the top left of any Gallery page and choose [Playground](../../site/pages/playground/index.astro). Choose [Time Off](../../features/time-off/feature.json), [Schedule](../../features/schedule/feature.json), [Timecard](../../features/timecard/feature.json), [Clock](../../features/clock/feature.json), [Pay](#rebuild-pay) or one of the [five collection exercises](#exercise-collections) above Layers. You can open an example directly with `?example=schedule`, `?example=timecard`, `?example=clock` or `?example=pay`. Switching examples keeps a separate design, undo history and saved compositions for each until you reload the page.

**Tutorials** opens [Build Schedule](../../site/pages/playground/build-schedule/index.astro), a 15-lesson course, from the same menu. In Playground, both the menu and the book beside Undo and Redo open lessons in a separate tab to keep your design in place. For a fresh build, choose **Open Schedule in Playground** in the course, then **Start empty** once. Keep that tab open through the [phone](#rebuild-schedule-or-timecard) and [Duo](#rebuild-schedule-on-duo) lessons. Enter the first row of each table yourself. The copy buttons supply the remaining rows, ready to paste into the first cell of row 2. Completion marks track lessons on this browser. They do not save your design.

Choose [Design a feature](../../site/pages/playground/design-feature/index.astro) in Tutorials for the second course. Start with the [local workspace](../start.md#run-the-local-playground-workspace) unlocked as an author to follow along. The videos are silent and can also be watched in the static Gallery. Open the brief under the video to copy it. The first nine lessons follow [Expense claims](../guides/features.md#expense-claims-from-an-empty-workspace) from an empty table through a manager return, Finance approval and the [review handoff](../guides/features.md#compare-expense-claims).

- Lessons 10–14 use a saved Assignments design to practice wording changes, recovery, history and two-author editing.
- Lessons 15–17 compare single actions, inspect a result in a draft and share a failed replay. Lessons 18–20 demonstrate [read access](#share-an-action) and [proposals](#review-a-design-proposal) with registered local test clients. The external tools are optional.
- Lessons 21–30 are separate exercises. Try the screen guide, linked cards, States, review points, canvas edits, time ranges, conflicts, related records, service evidence and an engineering walkthrough. The [readiness review](../guides/features.md#whole-playground-review) covers the limitations of the recorded build.

The [course page](../../site/components/TutorialCourse.astro) and [player](../../site/lib/tutorials/player.ts) are shared. The [course settings](../../site/lib/tutorials/courses.ts) assign separate progress keys and media folders. For Design a feature, use the [lesson list](../../site/lib/tutorials/feature.json) and [recordings](../../site/public/tutorials/feature). The direct link under the Gallery base is `/playground/design-feature/index.html?lesson=08-review`. Test both courses after a build with `node --test --test-name-pattern="home opens Playground|Playground courses|Design a feature media" tools/gallery-desktop.test.mjs`.

When updating a Design a feature lesson, capture the whole 1440 × 810 browser viewport at twice its display resolution. Check that each frame is 2880 × 1620 before adding the 180-pixel instruction band. Keep the 2880 × 1800 result in proportion. Wait for embedded previews to render and frame the control being used. Identify any intentionally empty screen in its instruction. Check each chapter against the capture, including the bottoms of forms and any device previews.

To update a Schedule lesson, keep its ID stable in the [course list](../../site/lib/tutorials/schedule.json). Use that ID for its MP4 and WebP poster in [the course media folder](../../site/public/tutorials/schedule). Update the duration and step times in seconds. The [player](../../site/lib/tutorials/player.ts) uses the ID for links and completion marks. For example, `/playground/build-schedule/index.html?lesson=10-split-layout` under the gallery base opens the first Duo lesson. After building, run `node --test --test-name-pattern="home opens Playground" tools/gallery-desktop.test.mjs` to check the links and deferred video loading.

Choose **iPhone**, **Duo** or **iPad** below the canvas. The [responsive preview](../../site/lib/playground/viewport.ts) resizes the same design. The same controls let you change size, fold Duo or rotate iPad in Preview without losing your place or answers. Wide forms put the progress list beside the fields. For a distinct two-pane design, choose **Edit split layout** on Duo. Both trees share tables and undo history. Choose **Use responsive layout** to return to the main tree.

In the responsive layout, **Design** and **Preview** share the [Flutter renderer](../../packages/aura_gallery/lib/src/playground.dart). **Original** loads the reference from the selected feature manifest. On a custom screen, select its root and set **Compare with** to override the default pairing by screen order. Returning to Design clears preview answers and writes. [Schedule on Duo](#rebuild-schedule-on-duo) starts in the split layout with its own Original. Pay and the five exercises use fictional data and have no registered Original.

- Choose **+** beside Layers to add to the screen or current step. Choose **Add** beside a layer’s name in the Inspector to add inside it. The [component picker](../../site/lib/playground/picker.ts) shows only compatible parts. Type to filter, use ↑ and ↓ to move between results and press Enter to insert. Esc clears a search, then closes the picker.
- Use **＋ Screen** beside the example name to add a screen. On a narrow panel, this control shows a plus and chevron. Use the arrow keys on a screen or device selector to move between choices.
- New screens start below the device status bar. If you add **Top nav**, it handles this spacing. Without navigation, turn off **Start below status bar** only for content intended to extend under the clock and camera.
- Choose **Top nav** or **Nav pill** in Layers and assign a screen to each control you want to demonstrate. **Show unlinked gallery tools** keeps the gallery’s extra icons at default text size. An unlinked icon explains what is missing in Preview. These controls stay inside the prototype.
- Try **Compact** and larger text in the responsive layout. Compact uses Aura’s spacing and row density. A single-line input still has a 48 px control. Comparison cards move to another line when a full card no longer fits. In Design, choose a hidden record action in Layers to inspect it even when the current row is ineligible.
- On **Balances**, select the title of **Request time off** to edit the row. Its **Start** button opens the live request in Preview. **Design** returns to your selection. Append `?preview=request` to the Playground URL to open the live form directly. In **Original**, Start links the [Balances scene](../../packages/aura_gallery/lib/scenes/time_off_balances.dart) to the [request scene](../../packages/aura_gallery/lib/scenes/time_off_request.dart) inside Playground.
- Select a layer and expand **How to use** for guidance from its component spec and notes on its inputs. The **Default state** menu holds a supported state on the canvas. Changing layers or entering Preview releases that state. A button’s separate **State** property is part of the design.
- The [Inspector](../../site/lib/playground/inspector-sections.ts) shows the selected layer’s name and type. On complex layers the name setting opens first when available. Press F2 in Layers or choose **Edit layer settings** to [jump to the editable field](../../site/lib/playground/inspector-panels.ts). F2 in the Inspector returns to the layer. On a narrow screen, **Layers** and **Preview** also take you back to the tree or phone. Choose **Data** to connect fields, **Behavior** for destinations or **Visibility** for conditions. Open one section with Enter or choose **Expand all**. **Collapse all** restores the overview. The choice carries across layers during this session. **Checks** opens the setting that needs attention.
- The [Inspector](../../site/lib/playground/inspector-panels.ts) builds the selected type’s controls from the [catalog](../../site/lib/playground/catalog.ts). It keeps those controls in place while typing and remembers **How to use** per component type. The [page](../../site/pages/playground/index.astro) supplies guidance and specimen states for every type, so State studio works before a designer selects a layer. Follow the [measurement guide](../guides/quality.md#measure-playground-interaction) when changing this path.
- On an empty screen, choose a suggested component under **Layers** or **Browse components** for every compatible choice. Try adding **Collection** and choosing **Manage tables** to create its first data source. These shortcuts use the same [insertion rules](../../site/lib/playground/model.ts) and undo history as the picker.
- **Start empty** clears both layouts and the shared tables for an example. The button reads **Clear design** on a feature design and **Clear Time Off** in the Time Off editor. Schedule, Timecard, Clock and Pay keep one empty screen. Time Off retains the navigation, modal and three steps required by the [Step indicator](../../specs/components/05-banners-and-alerts/step-indicator.md). Select **Step indicator** to add more steps. **Reset** restores both layouts and their tables. Undo works for both actions.

In **Data**, the column headings, row numbers and row controls stay visible as you scroll. Use the arrows beside the field count to reach more columns. Select a cell to see where its field is used. Hover over a row or column heading or tab into it to reveal its actions.

#### Guided design

Open **Feature designs** with the folder above Layers, choose a feature and select **Guided design**. The screen starts with no components or records. Choose a number on the device or use the same buttons in **Screen guide** with the keyboard. You can turn the guide on or off while editing a responsive screen. Sheets, forms and split layouts keep their own editing controls.

Try building a list of training days.

1. Choose **1 Top bar** and give the screen a title. Choose **4 Content**, type “Timeline” and press Enter. Each visit to **Content** lets you add another compatible component.
2. Select **Set up timeline entries** in the Inspector. Enter a date, title and optional subtitle. Add a second row with the same date and choose **Apply**. Both entries appear under one day. **Undo** removes the new table, entry layers and bindings together. **Cancel** leaves the timeline as it was. You can also bind an existing table and add your own entry layers.
3. For a period selector, choose **2 Pinned rail**. Give it two values for a manual pair, or choose **Set up date ranges** on an empty rail and supply captions and dates. Pick the initial row. To filter the timeline, select the rail under **Date range from** on the timeline.
4. Add **3 View switch**, **5 Floating button** or **6 Navigation** if the feature needs them. Choose a filled place to edit it. Follow a warning to the setting or missing layer identified by **Checks**. Switch to **Preview** to try the design without guidance.

The [guide](../../site/lib/playground/screen-guide.ts) reads the layers on each screen. The [canvas buttons](../../packages/aura_gallery/lib/src/playground_screens.dart) and sidebar use the same [editor](../../site/lib/playground/editor.ts). [Table setup](../../site/lib/playground/table-setup.ts) opens the regular Data editor. Only authored work goes into the [saved design](#persistence-and-sharing). Reopen **Screen guide** after a reload to continue.

On a feature design, select the screen and choose **Compare with** to see a registered scene in **Original**. The comparison leaves the layers untouched. The [former Compose link](../../site/optional/lab/compose/index.astro) opens Playground with guidance, or without it for `?shape=open`. A registered scene named by `match` becomes the comparison. Old browser drafts stay in the browser and are not imported. See the [guided design review](../decisions/playground-workspaces.md#guided-design-review).

#### Build a flow

Choose **Build a flow** in the Inspector on a screen or full-screen modal. The [choices](../../site/lib/playground/journey-panel.ts) follow the selection. The flow preview updates as you choose fields and roles. Switch **I want to** or **Table** to explore alternatives. Each task keeps a separate draft for each table until you close the dialog. Only the visible combination is validated and applied. For a second approval, check the route and both outcomes before applying. On a narrow screen the path appears above the controls. Each **Apply** creates [ordinary layers and connections](../../site/lib/playground/journey.ts). One Undo removes the whole change. Continue through the Inspector, **Data** or **Flow** to change it. In Design a [full-screen modal](../../specs/components/09-overlays/full-screen-modal.md) appears [in place](../../specs/foundations/overlays.md#auraoverlayinplace-shown-open-for-galleries) so the editor keeps keyboard focus. Enter Preview to use the modal as a dialog.

1. **Show a list** lets you choose a table, title field, other fields and search. In **Search in**, choose **All fields** to match details such as a pickup window as well as the title. To change an existing search, select **Collection controls** in the list. **New table** opens [Data](../../site/lib/playground/table-setup.ts) with Name, Detail and Status and an empty row. Rename columns, add fields, enter records and apply. Cancel leaves the original screen unchanged.
2. Select the list and choose **Open details**. Choose a title and the fields to read for the selected row. Turn on the wide view if the list should stay beside the detail. Use **Wrap value** on a [Definition row](../../specs/components/08-lists-and-data/definition-row.md) for longer notes.
3. On the details screen choose **Edit a record**. Choose text, number, date or time fields. Date opens the Aura calendar. Time uses 24-hour entry. A field with named states starts with the corresponding choices. Use **Only allow when** to restrict an edit to matching records. **Create a record** adds a separate button for new rows. **Save as** on the [form](../../packages/aura_gallery/lib/src/playground_forms.dart) controls whether to edit, create or follow the link that opened it. Closing discards the draft.
4. **Change a value** adds a record action for matching rows. **And where** adds a second condition. Use **Fail once** to check retry. **Request approval** on a detail opened from a main screen creates the request, a link on that screen and a filtered list with two decisions. Choose the waiting and result values from the states you defined, or type them for a plain text field. The list starts with the original text fields. Check the title and details a reviewer needs. Open **Review buttons and empty message** to set the wording. Renaming a decision also updates a question that still matches the old label plus “?”. Custom questions keep their own wording. A [single-row confirmation](../../packages/aura_gallery/lib/src/playground_actions.dart) shows the collection’s **Row label** when set, unless it already shows a paired choice. The second condition also applies after submission, so choose a different field from the one the request updates. Add a separate change for withdrawal.
5. For a time conflict, choose **Block overlapping intervals**, the day and two bounds in decimal hours or local time. **Only within the same** limits the check to an exact key such as an asset ID. Include waiting and approved values in **Occupied values**. Touching intervals are allowed. The [rule](../../packages/aura_gallery/lib/src/playground_actions.dart) can give a blocked row a temporary status in Preview. Text, badges, definition values and text search then use that label. Conditions and writes still use the stored value. Check cancellation releases the interval.
6. On a detail, choose **Create a record → New related table…**. Name the table and its first field. Apply to add a list and a form. The [record ID](../../site/lib/playground/model.ts) links new rows to the selected parent even when two rows have the same label. Automatic links stay out of titles, answers and ordinary record updates. In Data, select a parent by its row and label. For an existing table, turn on **Link to current record** and choose a text field for the ID or a compatible unique parent key.
7. To resolve a ticket, create another form for its notes. Choose **Also update parent field** and set Status to Resolved. Require a note. Choose **Only allow when** and enter the working state. The [form](../../packages/aura_gallery/lib/src/playground_forms.dart) checks the current record again on save. Cancelling changes neither record. An individual navigation button can also carry its own row conditions in the Inspector.

Try [Facilities repairs](../studies/facilities-repairs.md) from an empty workspace. For an existing flow, try the [Equipment reservations revisions](../studies/equipment-reservations.md#revise-the-flow).

#### Calculate with related records

From the parent detail, choose **Build a flow → Create a record**. Choose a child table, **Link to current record** and **Record ID (automatic)**. Pick a text field for the link and leave it out of the questions. [Guided setup](../../site/lib/playground/journey.ts) adds a related list if this screen does not already show that link. Open details on that list to edit individual children. Two parents can have the same name.

- On the parent table in **Data**, choose **Add calculation**. Name it and choose the related records. **Count** uses the linked rows. **Sum** adds one number field. **Remaining** subtracts the count from a whole-number capacity on the parent. [Calculated fields](../../site/lib/playground/calculations.ts) are read-only. Use them in a definition row, on a review queue or in a second approval condition. Edit the calculation from its column header.
- To require at least one child before submission, choose **Require related records** when building the action. For a different minimum, choose **Minimum count from** in the Inspector. For an existing [Calculated total or record action](../../site/lib/playground/catalog.ts), choose **Related to this record by**. **Whole table** includes unrelated rows.
- In the child table, use **Allow changes when** on the link. Choose a parent field and enter allowed values separated by `|`. For enrollment, choose the parent’s remaining count under **Capacity**. This prevents new enrollments when full. Delete an enrollment to free a seat. A status change alone leaves the child in the count. [Preview](../../packages/aura_gallery/lib/src/playground_fields.dart) checks the parent again when saving a draft.
- For dates in the same table, set **Not before** on the end date. Equal dates are allowed. **Require answers** controls whether the designer permits an empty date. Choose **Dollars** for a number in US dollars. A Dollars format on an existing input or total also applies the cents rule to its source. Enter at most two decimal places. [Checks](../../site/lib/playground/checks.ts) identifies the row and field for a correction.

Try [Travel requests and class enrollment](../guides/features.md#travel-requests-from-an-empty-workspace) to check these rules through review.

#### Edit states and time ranges

- In **Data → States**, choose a text field. Review the names gathered from records, defaults, connected rules and saved copies. Add states that do not yet occur in the sample rows. **Use states** stages the names, then **Apply changes** commits the Data edit in one Undo step. [State bindings](../../site/lib/playground/states.ts) keep the same IDs across renames. Change the state here to update its uses together. Edit a single action’s **New value** to change where it leads. Review separately authored copy such as confirmation messages yourself.
- For a request, **Approval queue** links the sending action to the collection that offers the decisions. When blocking overlaps, choose **Approval action** so [Checks](../../site/lib/playground/checks.ts) can verify that the approved state occupies the interval. **Request approval** sets up both links automatically. An older design may need you to select the approval action once. Checks follows navigation from the first screen for each role. A permanently disabled or loading button cannot be the only route. A queue forced to start empty hides every request. Checks also flags two conditions on the same field with no shared value. Use `|` to list alternatives. Preview both decisions and a withdrawal to exercise the actual row conditions.
- For **Selected rows** and **All matching rows**, the [interval check](../../packages/aura_gallery/lib/src/playground_actions.dart) considers proposed reservations together. An overlap in the same group blocks the whole batch. Adjacent times and simultaneous reservations for different assets can go through.
- Use **Data → Time ranges** when a table has a text label and two Time or Number fields. Leave only the description in the display column. Choose the same Start and End fields used for conflicts. The [range](../../site/lib/playground/time-ranges.ts) appends to the label in list and detail readouts and search. Enter local times such as 09:30 or decimal hours such as 9.5. Use whole minutes on the same day. The calendar shows a 25-month window around the Gallery date or the existing value for a distant record.

#### Edit on the canvas

In **Design**, move the mouse over the device to see the layer boundary and its matching row in Layers. Hold Option or Alt for the visible width and height in logical pixels. For nested content the guides show the distances to the enclosing layer, in top, right, bottom, left order. The [canvas controls](../../site/lib/playground/canvas.ts) ask [Flutter](../../packages/aura_gallery/lib/src/playground.dart) for the painted hit path on demand. The split layout uses its rendered DOM elements.

- Click to select. Double-click inside a composition to isolate its nearest editable group in the responsive layout. Press Esc to return. A repeated row edits the shared template.
- Drag from **Layers** or the device and drop in either view. A dashed outline marks the source. The card beside the pointer names the layer and where it will land. A blue line means **Before** or **After**. It runs vertically in a horizontal layout. An outlined container means **Into**. In Layers, the line for **After** an expanded group sits below its last visible child.
- Try moving the Time Off section header below the sequence rail. Both have the label “Balances as of.” Check the component names on the card and the matching line in Layers. Press Esc to cancel or release and use Undo. A blocked drop explains the constraint and leaves the design unchanged. Fixed controls and timeline slots keep their positions. Use Layers for structural parts that have no separate hit target.
- When a component cannot go inside the current selection, search for its exact name in **Add** to see why. The [containment rules](../../site/lib/playground/model.ts) supply the explanation.
- For an unbound field, the Inspector can suggest a compatible column. Check the table name and first nonempty sample beside **Use**. If the column is empty, the field type appears instead. Suggested destinations show the screen type or form step count. Choose **Use** to apply the suggestion. The field stays in view as its settings appear.
- Formatted text such as currency or duration needs a numeric column. Switch the format to **As written** to see text columns again. **Checks** flags an existing binding if its column no longer fits the format.

#### Decisions with a required reason

In [Build a flow](#build-a-flow), choose **Request approval**. Set **Initial value for new records** to a state that permits the request, such as Draft. This sets the field default without changing existing rows. With [Preview roles](#preview-roles), give the request and review to different people. Enable **Require a reason for declining**. Choose the **Reason label** and **History table**. A correction form can use **Only allow when** to limit edits to declined records. Include the declined state in the request condition to allow resubmission.

The [builder](../../site/lib/playground/journey.ts) adds an ordinary related table and a list on the details screen. Each [decision](../../packages/aura_gallery/lib/src/playground_actions.dart) saves the status and one linked entry together. Approval needs no answer. A blank reason, cancellation or role switch while the sheet is open leaves the record unchanged. Two records may have the same host or title. The link uses the record ID. Use [Checks](../../site/lib/playground/checks.ts) after editing the queue, history fields, roles or alternate routes. The [proposal commands](../../site/lib/playground/proposal-operations.ts) use the same builder and accept `initialValue`, `reasonLabel` and `historyName` for approvals. Use `default` to change the starting value for future rows.

#### Conditional answers and a second review

In a Guided create or edit form, select **Require a field conditionally**. Choose **Field to require**, **When answer to** and **Answer matches**. Include both fields in the form. For example, ask for Distance only when Category is Mileage. The builder places Category before Distance. The [form](../../packages/aura_gallery/lib/src/playground_forms.dart) validates visible answers and clears the saved Distance when a correction changes the category. In the Inspector, **Show when** and the required setting remain editable.

Choose **Comparison** separately from the value. **Is** and **Is not** use exact alternatives separated by `|`. For numbers, dates and times, choose **Greater than**, **At least**, **Less than** or **At most** and enter a single value such as `500`, `2026-12-31` or `09:00`. Missing values fail ordered comparisons and **Is not**. [Checks and Flow](../../site/lib/playground/predicates.ts) share these rules with [Preview](../../packages/aura_gallery/lib/src/playground_data.dart).

In **Request approval**, choose three different preview roles for the requester and two reviewers. Require a reason for declining and choose **Add a second approval**. Name the second review screen and its waiting value. Choose **Second approval when → Amount**, **Greater than**, **Compare with → 500**. Give the forward button a clear name. The first reviewer can return any pending claim, approve up to and including 500 or send larger claims to the next reviewer. Both queues append the decision, reviewer role and any reason to one history per record. Preview roles simulate responsibilities within the design.

Use **Only allow when** on the correction form to protect the routing field during review. For a claim with two editable states, use Status **Is** `Draft|Returned`. Use both states on Submit as well. In the Inspector, changing the second condition on Approve or Forward [updates the other action](../../site/lib/playground/operations.ts) in the same edit. [Checks](../../site/lib/playground/checks.ts) flags overlapping routes, missing links, edits during review and shortcuts around the required decision. Both Preview and the retained player block conflicting writes.

[Proposal operations](../../site/lib/playground/proposal-operations.ts) support `conditionalField`, `conditionalOn` and `conditionalMatches` for create and edit. For the second approval, provide `secondReviewer`, `secondQueue`, `secondWaiting`, `routeField`, `routeOperator` and `routeValue`. The optional `routeLabel` names the forwarding action. The [scoped rule](../../tools/workspace/action-context.ts) exposes the comparison, required reason and history obligations without sharing any answer or history entry.

#### Map a feature

Choose **Flow → Actions** and search for a role, screen, action or status. Select a result to inspect its conditions, writes, confirmation, retry and [possible next actions](../../site/lib/playground/flow-actions.ts). Check the conditions on required answers and follow both outcomes of a staged approval. Follow a warning to its setting, including the default in Data. Choose **Edit action** or **Edit form** for the Inspector. Apply or cancel pending map edits before leaving. Where a starting record is available, choose **Start from → Preview action**. Otherwise use **Preview from start**. The [action list](../../site/lib/playground/flow-action-panel.ts) suggests paths from the authored rules. Preview tests the actual values and enabled actions.


Open **Flow** beside Layers. The [map](../../site/lib/playground/flow.ts) and [Checks](../../site/lib/playground/checks.ts) use the same active routes. Test with [Pay](http://localhost:4321/sub/path/playground/index.html?example=pay). Its two actions lead to separate forms. Use **−** and **+** to zoom, the percentage to fit, and the screen or step title to inspect it.

Choose **Full screen** next to the zoom controls to fill the browser tab. Fitted maps follow the available space, even when a new connection adds a row. Large designs can fit below 45%. Zoom in to edit an action and press the percentage to see all screens again. After you zoom manually, switching sizes keeps the same magnification and preserves your position where possible. **Exit full screen** restores the dialog with your pending changes intact.

Hover over an action or focus it with the keyboard to trace its destination. The [connection map](../../site/lib/playground/flow-map.ts) orders cards by the actions that open them. Screen numbers follow the original design. Return links to the same screen loop around its right edge. When zoomed in, drag the dotted background to pan.

- Drag an action onto a highlighted screen. The old route becomes dashed. The brighter line shows the proposed destination. Release outside a compatible card or press Esc to abandon the drag.
- You can also click an action, then select a screen or use the destination picker. **Connect action** exposes unused optional links. **No destination** disconnects a link. A ring marks each pending change. Esc leaves the current choice first. With no drag or choice active, Esc exits full screen or closes the regular dialog.
- **Apply changes** commits all staged links in one Undo step. **Cancel** discards them. Fixed navigation such as the Time Off request stays read-only. The split layout shows the two panes of its single screen. The map represents authored destinations. Conditional paths still need testing in Preview.

#### Try screen states

Choose **States** in the Inspector. [State studio](../../site/lib/playground/studio.ts) groups controls by the part of the screen or form step they affect. In [Directory](http://localhost:4321/sub/path/playground/index.html?example=directory), try **Loading**, **Empty**, **Error** and **Offline**. **Populated** uses the available rows. Change individual controls to combine states. The highlighted dropdowns show which controls have overrides.

Only controls present in the current design are available. For example, each date field has one menu, and Clock shows the actions for the current shift state. When a parent state hides an overridden child, the studio flags the hidden override. Restore the parent to see the child again.

Turn on **Long labels** to check wrapping. Look at employee names in the list and the linked identity on Profile, or shift titles in both panes of [Schedule on Duo](http://localhost:4321/sub/path/playground/index.html?example=schedule&device=duo). The preview lengthens displayed text. Filters, record links, times and amounts keep their original values.

Press and hold **Hold to compare** to see the authored design. With the button focused, hold Space or Enter. Release or press Esc to return to the scenario at the same scroll position. **As designed** clears the simulation. In Schedule, switching to **Empty** keeps the selected day in view.

Enter a name and choose **Save** to reuse the combination on this screen or step during this session. If an edit removes a required state, recalling the scenario displays a warning and applies none of its overrides. The saved copy stays available so you can undo the edit and recall it again.

Closing the tray, selecting a layer or entering Preview restores the authored values. Saving a design keeps its named scenarios. Unsaved examples last until reload. The simulation leaves source data and Undo untouched.

#### Persistence and sharing

Open **Feature designs** with the folder above Layers. Check where you are saving. The [local workspace](../start.md#run-the-local-playground-workspace) keeps working designs in PostgreSQL. The regular development Gallery edits examples in the checkout. A static Gallery plays the examples included in its build.

**Design in the local workspace**

1. Unlock the folder with your [local author key](../start.md#run-the-local-playground-workspace). Choose **New feature**. Enter a name, purpose and written brief. Choose [Guided design](#guided-design), **Blank design** or a copy of the current design. Closing an unfinished brief asks before discarding your input. Creating the feature saves the brief immediately. Open the folder to read the brief again.
2. A blue dot marks changes awaiting a workspace save. **Saved in this browser** confirms a recovery copy. Finish or cancel any open dialog and press Cmd/Ctrl+S. Name the design and choose **Save** on the first save. For a copy in a new feature use **Save as new**. Wait for **Saved to workspace** before asking a reviewer to open the link.
3. Reopen the design from **Local workspace** or use its link on this machine with the same service and database. The link includes `workspace=local`. Renaming a design keeps its link. A link to a [review point](#review-points) uses the same workspace. There is no publication or sync to another computer.
4. If a reply is lost, retry the unchanged save. If another tab saved first, [combine the changes](#combine-concurrent-edits) or choose **Save a copy** to keep a separate alternative. To start from a Gallery example, open it under **Gallery · Read only** and choose **Copy to workspace** or select an existing local feature. The copy keeps its source revision and has independent records.

**Compare and restore revisions**

1. Every confirmed workspace save creates a revision. To mark a milestone, open **Feature designs**, fill in **Checkpoint name** and choose **Save**. A checkpoint name leaves the design name and link unchanged.
2. With a saved design open, choose **Feature designs → Version history**. Pick the revisions under **From** and **Compare with**. With unsaved changes the current workspace revision appears beside **Your unsaved edits**. To keep competing work, choose **Back to designs**, enter a different design name and use **Save a copy**.
3. Choose a phone screen or Duo layout to see both versions using the current renderer. Phone thumbnails show the authored Design with controls for all roles. Use Preview to test each role’s access. The list covers changes throughout the design, including data, roles, scenarios and review points. Older saves may have no record of the original renderer or brief.
4. To restore, first save any open edits. Choose the earlier revision under **From** and the latest under **Compare with**. Check the changes and confirm the restore. This appends the earlier design as a new revision and keeps every intervening save. It leaves the feature brief alone. If someone saved meanwhile, choose **Refresh** and compare again. If the reply was lost, retry the same confirmation.

For a [whole workspace recovery](../start.md#back-up-and-restore-a-local-workspace), check the **Restored copy** name in the folder and save status before editing. The copy has its own local keys. Its links keep the original feature, design and review point identifiers. Use the copy’s local address.

**Recover work after an interruption**

Open the same local workspace, address and browser profile. Unlock with the original author key. In **Feature designs**, choose the feature and look under **Browser drafts**. Choose **Recover** to open the draft for editing or **Discard** to remove that recovery copy. Closing the recovery prompt leaves the confirmed design open. Review links always play confirmed work. **Lock this tab** clears the tab’s access key and leaves protected drafts available after unlocking.

An unconfirmed save may already have reached PostgreSQL. Retry with Cmd/Ctrl+S to reuse the request. If a newer revision blocks your save, use **Review changes** or give the draft its own name and choose **Save a copy**. Unsaved design changes are protected after they reach the editor, including before the first named save. Text in open dialogs, uncaptured Preview actions and edits to disposable examples stay outside recovery. If recovery is unavailable, save explicitly before leaving. Clearing site data removes local drafts. Confirmed designs stay in PostgreSQL.

The reviewer key opens confirmed briefs, designs, version history and review points read-only. Reviewers can also comment on a [fixed review](#compare-a-decision). Changes tried in Preview stay local to the session. Preview participants do not confer workspace permissions.

**Maintain examples in a checkout**

On a local branch with `npm run dev`, choose **New feature** to create an [In design workspace](../decisions/playground-workspaces.md#features-before-the-first-live-screen) with a name, purpose and description. Creating it saves the workspace immediately and opens an empty guided design. Save the design separately. For an existing feature, open a design, start with **Blank design** or **Guided design**, or save the current example under a new name. **Save a copy** gives a design and its fictional records a separate file. Choose **Examples** to return to your practice work.

- **Save locally.** Use the local Gallery on a checked-out branch. Finish or cancel any open dialog, then press Cmd/Ctrl+S. A blue dot marks unsaved changes. To rename, edit the name in the folder and choose **Save**. If another tab saved first, keep your edits with a new name or reopen the current file.
- **Review in Git.** Each design lives at `features/<feature>/<design>/design.json`. The [local writer](../../tools/design-store.mjs) checks the branch, file revision and 1 MiB size limit. It never stages, commits or pushes. Run `npm run wiki:sync` after adding or renaming a design, review the diff, and include the file and catalog update in the PR. Share the design link on the matching build or checkout. A static build can open and play its own designs. Local saves are disabled there.
- **Keep only authored work.** The [file format](../../site/lib/playground/document.ts) stores the regular and split layouts, bindings, synthetic records with stable row IDs, saved compositions, named scenarios and [review points](#review-points). Selection, device pose, undo and transient Preview results stay in memory. Examples remain disposable until saved. A design can be incomplete. A malformed or incompatible file cannot be opened for editing.

#### Combine concurrent edits

1. Open one saved link in [two local author profiles](../start.md#enable-a-second-local-author). The editor shows who else is viewing or editing this design. Each tab keeps its own undo history and protected browser drafts. The [presence service](../../tools/workspace/presence.ts) receives a random tab ID and editing status every three seconds. Inactive entries expire after twelve seconds.
2. Work independently. For example, change the heading on an assignment queue in one profile and the edit button on a detail screen in the other. Save the heading. Choose **Review changes** in the second editor or in **Feature designs**. If you have no local changes, compare and **Open latest**.
3. For a local edit, inspect **Saved since you opened**, **Your edits** and the proposed changes against the latest revision. The [merge](../../site/lib/playground/collaboration.ts) follows stable layer and row IDs. Independent changes carry over. For competing edits to an action, choose **My edit** or the saved version. Each choice keeps that action’s conditions and effects together. Check the resulting wording and rules before choosing **Save revision**. This starts a fresh editing session with the earlier saves still in **Version history**.
4. If someone saved again, **Refresh** and decide against the new comparison. A move competing with a deletion, a new broken link or an invalid layout can prevent a combined save. Close the comparison and use **Save a copy** to keep both designs for repair. **Open latest** replaces the open draft if all choices favour the saved version.
5. If the service disconnects, keep working in the open tab and check **Saved in this browser**. Choose **Reconnect** or wait for the next check. Retry a lost confirmation in the same comparison. After a reload, recover the original editor draft if needed and check history before repeating a decision. Unsaved comparison choices are temporary.

#### Compare a decision

Open **Feature designs → Compare & review**. The [review list](../../site/lib/playground/review-panel.ts) separates action comparisons, journey comparisons and recordings. Check the feature, design, revision and [decision on each side](../../tools/workspace/review-directory.ts) when two questions have the same title. A rejection on one side never chooses the other.

1. Save both alternatives to the [local workspace](../start.md#run-the-local-playground-workspace). Use two designs or two revisions of one design. Open **Feature designs → Compare & review → New comparison**. Give the question a name and choose phone or tablet and 100% or 150% text.
2. Choose a design, revision, action and starting record or [review point](#review-points) on each side. Check the record details, participant and intended outcomes. Use **Swap sides** to arrange them. A matching name alone can hide different assignees or dates. A single-record change can start from authored data. Service operations need a saved point where the action is available.
3. **Preview comparison** runs two independent sessions. Compare the expected result with the current record. Open **Record and next actions** for the starting context. Try the real screens or use the available actions with Tab and Enter. A confirmation still needs a response. Reset either side to its own starting data. **Edit pairing** returns to the choices. Use [Flow](#map-a-feature) for route changes.
4. **Save fixed review** pins the pairing and its player. **Copy fixed link** reopens those revisions on the same local service. The recipient needs their own workspace access. The starting role stays in the summary while the participant picker shows who is acting now. **Copy latest design link** opens the working design and follows later saves. **Brief and versions** shows what each side used. If playback is unavailable, check the [retained files](../start.md#back-up-and-restore-a-local-workspace).
5. Choose **Feedback on A** or **Feedback on B** beside the action to bring its thread into view. **Give feedback** also opens the form where you can choose either action. A reviewer can comment. An author can also approve or reject each side once, with a reason. **Refresh feedback** retrieves new comments without restarting either preview. If feedback arrives while you are deciding, refresh, check the new entry and post again. The [form](../../site/lib/playground/review-feedback.ts) retains the draft and original target. Closing or reloading with an unsent comment can prompt before discarding it. Decisions stay with this specific pairing, action and revision. They confer no approval on later edits, Gallery publication or component certification.
6. **Inspect latest** opens the current action in the Inspector. Return with **Back to review**. An author can adopt one compatible text or named state result in the latest draft. Map a different vocabulary explicitly. This changes the result alone and preserves intervening wording. Review any connection warnings, try Preview, then save or use Undo. A removed action or a changed rule needs a fresh comparison. Domain operations remain playable without copying business logic across designs.

#### Record a journey

1. Save a responsive design with local records in the [local workspace](../start.md#run-the-local-playground-workspace). Open **Feature designs → Compare & review → Record journey**. Choose a saved design, name the task, choose phone or tablet and a text size, then select **Start recording**. The player starts at the latest saved revision.
2. Before the first step, use **Add expectation** to choose an action and an expected result. For a decision, specify a numeric value to check a particular boundary. Choose **Keep expectation**. Add up to 24 checks. An optional [expectation](../../site/lib/playground/journey-expectations.ts) starts **Untested**. An observed attempt can verify it or fail it. Reset retains the plan and clears the observations. A fresh replay starts its own report.
3. Use fictional values. Work through the form, switch roles, try invalid answers and follow any retry. The [recorder](../../site/lib/playground/journey-panel-review.ts) lists form submissions, validation, record actions and Undo. Review the results before saving. **Reset journey** clears the current run. A recording holds up to 64 steps and 512 KiB of step data.
4. **Save journey** shares the submitted values and reasons with the workspace. **Copy journey link** gives another member the same revision and retained player. A reviewer follows the highlighted step and enters the answers in Preview. The [comparison](../../site/lib/playground/journey-contract.ts) checks participant, action, selected record, outcome, destination, changed records, history and available actions. For a rejected submission, new recordings compare the exact fields and [validation rules](../../site/lib/playground/journey-contract.ts). A step with fewer errors is a difference. Older recordings retain their original level of detail. The player starts with empty forms. Keystrokes and abandoned drafts stay out of the recording.
5. **Try latest revision** shows edits since recording. Repeat the task to see the first difference with expected and observed results. If the next action disappears, the player can identify a changed role, record, action or condition. Choose **I can’t continue** to report a blockage the player cannot infer. **Copy failed step link** shares the step, issue type, layout and both revision references. A member can reopen them even after another save. The link leaves out form values and the reviewer’s draft. **Replay pinned journey** restores the original revision. Replaying leaves the saved design and expectations untouched. See the [Visitor passes exercise](../guides/features.md#visitor-passes-from-an-empty-workspace). Use [Compare journeys](#compare-two-journeys) to review complete local tasks or [New comparison](#compare-a-decision) for a pair of actions, including simulated service actions.

For a numeric second approval, check both outcomes next to the cutoff. In [Travel requests](../guides/features.md#travel-requests-from-an-empty-workspace) that means $500 and $500.01. The player calls out untried values even when the recorded steps match. Engineering handoff separates expected and observed outcomes from gaps and distinguishes feedback before and after approval. It does not certify unrecorded paths.

#### Compare two journeys

1. [Record](#record-a-journey) two runs of a task in the same local feature. For a revision comparison, record A before editing the design, then save the changes and record B. Both journeys can start with an empty form. An author opens **Feature designs → Compare & review → Compare journeys**, names the comparison, selects two saved journeys and chooses **Save comparison**. Confirm the journey titles, revisions and original device settings in the picker. A comparison keeps the [two saved runs](../../tools/workspace/journey-comparisons.ts) in that order.
2. Choose a column of the [recorded step map](../../site/lib/playground/journey-comparison-panel.ts). Move with Left or Right, or use Home and End. A dash means the other recording has no matching step. **Review step** and **Next difference** offer the same evidence. Expand a step to inspect its actor, validation, changed records, history and next actions. [Alignment](../../site/lib/playground/journey-comparison.ts) follows the ordered actions and outcomes. An extra submission can appear on only one side. A 5 and B 6 can therefore describe the same return for correction. Each keeps its own original number. **Design changes** lists edits to the documents, including changes outside the recorded path.
3. **Live previews** takes you to two independent [retained players](../../site/lib/playground/journey-player.ts). Repeat each task with the recorded example values. **Compare on** and **Text size** set a common viewing condition. **Apply preview** restarts both sides. Reviewing a recorded step reads the saved evidence and leaves the live runs alone. A layout may offer extra actions. The [replay check](../../site/lib/playground/journey-replay.ts) reports each such difference and checks later steps while the actor, record, action, outcome, validation, destination and committed changes agree. Other differences stop verification for that side until reset. Use **Review current step** or **Review difference** to return to the corresponding evidence.
4. Choose the side and step beside **Copy step link**. The link identifies both pinned revisions, the selected original step, layout and text size. Recipients need workspace access. It carries no entered values or credentials. Use **Discuss A** or **Discuss B** to anchor a comment. **Refresh feedback** retrieves the latest discussion. Finish or clear a draft before changing its target. Check the applied layout and text size beside your comment. With pending display changes, keep the current preview to post without losing your draft, or clear it and apply the new view first.
5. An author can choose one journey or reject an alternative with a rationale. A rejection leaves the other side undecided. Choosing a journey closes the decision for this comparison. Further comments remain possible. Opening the comparison from the list returns to the chosen step and view. [Engineering handoff](../../site/lib/playground/review-evidence.ts) shows the choice, rationale and both revisions. Expand **Verify A** or **Verify B** for the replay checklist. After a choice only the chosen journey needs verification. **Copy handoff** includes the decision, feedback, revisions, checklist and a link to the chosen evidence or current step. Check the discussion before sharing it. Recorded sample cells and submitted return reasons stay in the workspace.

See the [Expense claims comparison](../guides/features.md#compare-expense-claims), [review and handoff limits](../guides/features.md#readiness-after-the-gallery-update) and [backup instructions](../start.md#back-up-and-restore-a-local-workspace). A choice records a decision. Editing the source design remains a separate author action.

#### Walk through a fixed decision

Open a [fixed review](#compare-a-decision) and choose **Start walkthrough**. Run the first action and inspect the observed response. Choose **Next · Try B**, try the second and select **Next · Handoff**. A replay starts that side from its pinned state. The walkthrough never records an approval.

Open **Engineering handoff** to see the chosen revision, rationale and a side-by-side table of changes. When both actions were approved separately there is no single choice. Expand **Acceptance example** and **Open service questions** for a side before building it. Use **Pinned identifiers** for exact references and **Decision history** for reasons. Choose **Replay A** or **Replay B** to reproduce the behaviour and **Ask about A** or **Ask about B** to discuss it. The [walkthrough](../../site/lib/playground/review-walkthrough.ts) follows the author's order. For two revisions of one action the handoff lists the change chronologically.

Try reopening a resolved repair. Check its new status, verify a repeat is unavailable and check a second ticket. To demonstrate an operation with two different service responses, pair saved starts for the same action under normal and ineligible conditions. [Observed outcomes](../../site/lib/playground/review-handoff.ts) come from Preview. Validate the actual service separately. Older retained players may have less detail.

#### Share an action

**Feature designs → Share an action** appears for authors when an operator has [enabled a local reader](../start.md#connect-a-local-reader). If policy forbids data transfer, continue with Preview or a fixed review inside Playground.

1. Choose a saved design and revision. The selected action can prefill the [same picker used for comparisons](../../site/lib/playground/review-builder.ts). Confirm the action and starting point or record. Unsaved edits stay in the editor.
2. Choose a registered recipient and check the person, organisation and client. Select 5, 15 or 30 minutes from preview. Choose only the label, rule, participant, evidence, checks or direct record fields needed. A rule includes configured values. Selecting a rule alone does not include the current record's cells. Evidence may include examples written into the source description.
3. Choose **Preview data**. **Your selection** identifies the saved decision for you. Check **Data the client can read**, including any private wording. **View exact JSON** shows the complete result. For example, choose Reopen repair on Loose handle and share the rule and Status. The name of the issue stays outside that result unless included in a permitted value. Choose **Edit selection** to revise it or **Allow read access** to approve that exact preview.
4. Review **Active shares**. Changing a selection, changing Preview roles or saving a later revision leaves existing shares fixed. Revoke the current share before replacing it for the same recipient. Use **Refresh** after another author session changes access. Expiry and **Revoke** stop future reads. They cannot recall any data already received.

The [projection](../../tools/workspace/action-context.ts) supports a single playable decision, up to 12 direct local fields and 32 KiB of approved data. Linked records, computed time ranges, raw service records, workspace listings, review comments and full documents are outside the read. [Action checks](../../site/lib/playground/findings.ts) describe the selected starting action. Run full Checks and Preview in Playground to test the rest of the journey. The client cannot change the design, comment or approve a decision.

#### Review a design proposal

**Feature designs → Proposals** is available to workspace authors with a [registered proposal client](../start.md#connect-a-local-proposal-client) or submitted history. Use this when you want an editable alternative and policy permits sharing one whole saved design. For a question about a rule, consider [sharing one action](#share-an-action) instead.

1. Start with **New feature**, a brief and **Blank design** or **Guided design**. Save the empty canvas under a name, or use an existing saved design. This gives the proposal a specific starting revision and an Undo destination.
2. Select **Proposals → New access**. Choose a design, revision, registered person, organisation, client and duration. **Preview access** shows the supported operations and the initial design and checks. Examine **View exact JSON** for screens, records, rules, saved answers and other text before allowing access. The client receives no separate feature brief, revision history or review discussion. The clock starts at preview.
3. The client can inspect Inspector settings, build an isolated alternative and submit it. A submission stays in the workspace for review. Unsubmitted changes disappear when access ends. While the proposal list is open it checks for new submissions. Use **Refresh** to check again.
4. **Review proposal** shows the proposer, starting revision, changed screens, data, rules, checks and submitted operations. Use **Play latest version** to try the current design and **Play proposal** to try the alternative from the beginning or a saved point. Try the action, repeat it and check a second record. Return to the comparison. A simulated interaction alone cannot establish service support.
5. Save open edits before adopting. **Adopt proposal → Confirm adoption** appends the reviewed version and opens it in the normal editor. **Decline proposal** leaves the design unchanged. When the latest revision changes, review the refreshed comparison before deciding again. A conflicting edit, a changed dependency or lost permission can block adoption. An author can decline a blocked proposal and request a new one.
6. **Revoke** stops client access and prevents future adoption under that permit. Data already read and submitted history remain. With integrations disabled, authors can still inspect history and edit adopted work. Under **Past decisions**, choose **Review or undo** to compare and play the versions immediately before and after adoption, even if the design has changed since. To reverse an adoption, choose **Undo adoption → Confirm undo**. This appends the pre-adoption design as another revision. If someone has since saved a change, compare it in **Version history** first.

The [review panel](../../site/lib/playground/proposal-panel.ts) shares the history comparison and live Preview controls. The [command interpreter](../../site/lib/playground/proposal-operations.ts) uses existing editor operations. The [decision store](../../tools/workspace/proposals.ts) checks workspace membership, dependencies and the exact comparison again inside the save transaction.

For local record designs, [proposal operations](../../site/lib/playground/proposal-operations.ts) also support `money`, `notBefore`, `fieldRule`, `calculation`, a related `create` and `requireRelated`. Use `aura_operations` to see the accepted arguments. Use stable field IDs. A client can describe the calculation while a grant for selected sample cells still excludes the linked records and derived values.

#### Review a domain binding

Open [Swap and cover](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=requests) from **Schedule → In design**. The [editable request](../../features/schedule/requests/design.json) uses one incoming screen for Sam and Priya. The [reference bench](feature-designs.md) still holds the full workflow.

1. Select **Scheduled hours** in Layers and open **Domain** in Inspector. The illustrative shift spans eight hours and reports 7.5 scheduled hours. Change the total in **Data**. The total and interval have independent bindings.
2. Map a column in **Data** or open **Domain → Sources and rules** and choose a **Binding** and **Source**. Each connected layer follows the column. Inspect the deadline to see its input and formatting. Select a consumer to jump to the layer. **Checks** flags changed and unavailable definitions. Review the definition before updating a stored reference.
3. Select **Accept** or **Decline** in Layers or Flow. Check the role, invitation, service and shift information. **Unverified** describes missing evidence. **Blocked** describes a missing prerequisite. **Conflict** marks a disagreement between the paired reply rule and the current missing-times fallback. These are simulations using fictional examples.
4. Open **States** and recall a named scenario. In **Preview**, switch between **As designed** and **Buildable today**. Use **Review conditions** to compare service versions, permissions and offers. The summary follows the current person and screen. Changed settings are highlighted. **Restore defaults** starts over with the original service settings. Check whether Maya can start from scratch separately from Sam’s prepared invitation. Try a reply and **Restart request**. Returning to Design discards the reply. Named scenarios capture the chosen conditions when saved.
5. Under **Viewing as**, decline as Sam and switch to Priya. She can still accept. Switch back to see Sam’s own response. Restart, accept as Sam, then switch to Priya. Her invitation has closed. Rotate iPad or fold Duo in Preview to check the same outcome. Changing conditions or leaving Preview starts a fresh run. The saved file contains none of those replies.

The [first checkpoint](../decisions/playground-workspaces.md#foundation-checkpoint) covers prepared invitations. The [domain decision](../decisions/design-provenance.md) tracks the open question about missing times.

#### Play a Cover request

Open [Swap and Cover journey](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover) in Schedule and choose **Preview**. Start with the [Swap and Cover bench](http://localhost:4321/sub/path/features/schedule/requests/index.html) alongside it when reviewing a conversion. The [editable design](../../features/schedule/cover/design.json) and the bench share the [Schedule model](../../features/schedule/requests/model.ts).

1. As **Maya**, open **Fri, Dec 18** on the timeline and scroll to **Can’t work it? → Ask for cover**. Choose Sam, then open **Another team**. Check that Sam stays visible under **Also chosen**. Return to **My team**, choose Priya and continue. Maya’s week goes from 34 hours to 26 and from three days off to four. Add an optional note and send. Open **Pending requests → You asked**. The request opens as a page. Close it to return to Schedule.
2. Switch to **Sam**. The **Incoming requests** Quick Link has a count of one. It opens the invitation directly. Compare the week before and after accepting. Scroll down to see the shift, labor allocation and optional note. **Accept → Go back** returns to the sheet. Decline, then switch to **Priya** and accept her invitation.
3. Priya now sees **Pending requests → You accepted**. Her detail opens over the list. Close it to return to the list. **Manager decision → Approve** moves Friday from Maya to Priya. Rejection leaves it with Maya. Open a new decision from Schedule and check that the card clears after reading.
4. Choose **Restart request** and ask both again. Leave Sam’s confirmation open, switch to Maya and cancel. Sam can no longer answer. Try accepting as Sam first instead. Priya’s offer closes. Maya can still cancel while waiting for approval.
5. **Review conditions** changes permissions and service capabilities. A change starts a fresh run. With **Buildable today**, try sending on the old service, then reading the shift on the new service. The old service cannot send. The new service lacks the recipient’s shift times. The [reply conflict](../decisions/design-provenance.md#first-proof-in-schedule) remains open.

To check the picker, try **Review conditions → Teams → My team only**. The team switch disappears. **Recipients → One coworker** disables other choices after the first. **Search → Fail once** offers a working retry. **No eligible coworkers** lets Maya return to her shift. Typing an unmatched name has its own message. Changing a condition restarts the run. Close a draft and open the same shift to resume the choices and note. Switch to Tom or Lena after sending to either of them to follow their invitation.

**Build the same interaction.** Start empty under Schedule. In **Data**, use the [document’s tables](../../features/schedule/cover/design.json) as a reference for the fictional shift references, coworker IDs, weeks and mapped columns. The simulation checks these IDs against the [reference roster](../../features/schedule/requests/model.ts). Use your own labels, column IDs and screen names.

- Pin a **Sequence rail** for the week and link a **Timeline** to it and to Scheduled / Not scheduled. Group by a Date column mapped to `shift.scheduledDate`. Bind the title to `shift.label`, the subtitle to start and end, the badge to `request.shiftBadge` and the value to `shift.hours` with Hours formatting. Use `shift.openable` for the tap condition. The shift sheet reads that row. Bind its header date and the start and end in its work card. Connect **Domain → request.findCover** to the button that opens the picker.
- Use two **Full-screen modal** pages on the shift table. Bind the subtitle to the day and append start and end times. Set **On close** to the shift sheet on both pages. Give review a **Back** button using **Go back**. This returns to the filtered picker.
- On the first page add one **Select many** Collection. Map `eligible.key` and `eligible.name`. Filter by `eligible.available` matching `yes`, sort on `eligible.order` and use the name for the row label. Add an Avatar and Text. In **Collection controls** search by name, filter by team and use segments with **My team** first. Further filter by manager. The team selector uses the groups the service offers, even when a search returns no names.
- Bind the selection limit, empty details and error to the shift. Connect an in-page **Try again** button to `request.retrySearch`. Pin Continue to the footer and show it **With a selection**. Use `{first}` in the label and `{count}` in the multiple selections label. Add a **Close page** button for **With no available choices**.
- On review, use an unfiltered **Show selected rows** Collection with **Names in a line** and the name as its row label. Bind the two figures to before and after values. Use a **Week strip** with the selected date marked **Removed**. Limit the first-acceptance Inline alert to multiple selections from the coworker table. Use a multiline Form field for `request.askerNote` with the limit from `shift.noteLimit`. Put a natural-width text Back button before **Send request** in the footer. Connect Send to `request.cover` with Schedule as its destination.
- Place **Quick links** between the week selector and the segmented control. Give each Quick link the shift table and filter by `request.queue`. Set **Incoming requests** to match `Incoming requests`, enable **Show matching count**, and open a sheet on the same table. A single match carries its row. For **Pending requests**, match `You asked|You accepted`, leave the count off and open a list sheet. Empty links collapse in Preview. Set **Open for multiple matches** on the incoming link to a sheet with a Collection of the invitations. The same link can open one record directly or a list for two or more.
- Add a Collection for each group in the pending sheet. Filter each on its queue, group by the same column and leave its empty message blank. Open a full-screen modal for a request you sent and the incoming sheet for one you accepted. Show replies and notes on the requester’s page. Bind a segmented **Step list** to `request.currentStep` and connect **request.cancel**.
- In the incoming sheet, use **Show when populated** on a Layout for the forecast. Bind a **Week strip** to `request.offerDay` and mark `shift.workingDate`. Use the same shift plan and labor allocation cards as the shift sheet. Save the optional note to `asked.replyNote`. Connect **request.accept** and **request.decline** to buttons at the foot of the sheet. Both return to Schedule.
- Only new outcomes use cards above the Timeline. Use Collections filtered by `request.notice` and leave the empty messages blank. See the [comparison and limits](../decisions/playground-workspaces.md#cover-checkpoint).

**Design** keeps the authored actions editable. **Preview** starts this journey on Schedule and preserves one visit per person across device changes. Restart, changing conditions or leaving Preview clears the simulated request. Saved conditions restore the service settings. To reopen a specific handoff, add a [review point](#review-points).

#### Play a Swap request

Open [Swap and Cover journey](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover) and choose **Preview → As designed**. Both paths start on the same timeline. Restart to clear the simulation. To keep both requests open, choose a different shift for each.

1. Open **Fri, Dec 18**, scroll to **Can’t work it?** and choose **Ask to swap**. Compare the workday marks with the dots for available shifts. Choose Sam’s Saturday shift. Review the change from 34 to 30 hours and the three days off. Scroll to check the East depot and Loader assignment before sending.
2. Switch to **Sam → Incoming requests**. He would work Friday and give up Saturday. His week goes from 36 to 40 hours, with five consecutive days. Accept and compare both timelines. **Manager decision → Approve** exchanges the shifts. **Reject** leaves both as they were.
3. Restart and choose Sam again. Tap Sunday the 20th and check **Also chosen** before adding Tom. Review shows two possible totals for the week of the 13th. Only the first acceptance proceeds. Each recipient sees their own exchange.
4. Try **Review conditions → Search → Swaps only**, open **Ask for cover** and choose **Ask to swap instead**. Under **Buildable today**, availability of return shifts is still missing from the service (gap 3).

**Build the Swap path.** Reuse the [Cover flow](#play-a-cover-request) and its shift, people and week tables. Add a return-shift table using the [editable design](../../features/schedule/cover/design.json) for the reviewed fields. Each `offer.key` must resolve to one scheduled shift. Keep the same shift reference when changing teams or dates.

- Use a navigation row bound to `request.findSwap`. Group the selection Collection by day. Bind the date filter in **Collection controls** to `offer.date`, the starting week to the shift date and workday marks to `shift.workingDate`. Add the team and manager filters from Cover.
- On review, show the names in a line. Add two **Show selected rows** Collections. Set **Show for** to **One selected row** for the full card and **Multiple selected rows** for the compact list. Both need a visible day or date and time span. Use **Selected dates in** on the Week strip and **Stack for multiple selections in** on the figures. Bind both to the return-shift table. Connect **Send request** to `request.swap`.
- Bind the incoming sheet’s second row to `request.returnDate`, `request.returnSpan` and `request.returnHours`. Hide the row when the date is empty. The same sheet handles Cover. Preview blocks acceptance if a swap omits the return day or times. See [the comparison and remaining gaps](../decisions/playground-workspaces.md#comparison-with-the-bench).

#### Review points

Open [Sam’s cover invitation](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=sam-cover) or [Sam’s swap invitation](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=sam-swap). In Cover, decline as Sam and open **Priya → Incoming requests**. Priya can still accept. Choose **Replay** to give Sam the decision again. **Restart request** returns to Maya’s schedule. Switching people or folding Duo during a run keeps the same request.

1. Open a feature design in the local workspace or Gallery. In **Preview**, reach the screen you want to review. For a handoff, submit the request, switch participants and open the invitation. Use fictional records and answers. A captured point stores submitted text with the design. Workspace saves stay in the local database. Gallery saves go into the checkout.
2. Choose **Review points**, name the moment and select **Add point**. An optional **Reviewer tip** tells your teammate what to try. It appears in the list and beside the device. Choose **Save design** or press Cmd/Ctrl+S in the dialog. For the first save, name the design in the library. After saving, choose **Copy link** beside the point. A local link opens the latest confirmed design and requires workspace access. A Gallery link follows the design and point IDs in the receiving checkout or static build. Share the matching revision with it.
3. **Edit** lets you rename the point or **Replace with current view** while keeping the link. If **Checks** reports a broken point, verify the screen, source rows, operations and destinations. Restore the missing reference or select **Repair → Open Preview to replace**. Reach the intended screen with the correct record and participant. Choose **Replace** beside the point name, then **Replace with current view**. **Remove** retires its link. Undo is available back in Design.

A point opens a responsive screen, sheet or full-screen page. Finish the current form, selection or confirmation first. Scroll position, unsubmitted answers, custom split layouts and manager events stay outside the point. Each **Replay** starts fresh. After inspecting Design, use **Replay** in Preview to return to the last point and its tip. Ordinary use of Preview leaves the design unchanged.

**For designs with local records**, try the [pending camera request](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-desk&point=22c03c5a-b49f-4517-9f75-a46cd42989d2), [failed projector update](http://localhost:4321/sub/path/playground/index.html?feature=equipment-reservations&design=workshop-desk&point=1551ac2c-d144-4fa6-8195-bb0de872a86e) or [resolved repair](http://localhost:4321/sub/path/playground/index.html?feature=facilities-repairs&design=repair-desk&point=5b65b947-3e4a-463d-a0ad-244a4c4f45ea). The [recorder](../../packages/aura_gallery/lib/src/playground_review.dart) includes the current role, screen, record, return path, list filters, search text, failed attempts and [committed record changes](../../packages/aura_gallery/lib/src/playground_data.dart). Use fictional data. Review the summary before adding or replacing a point. A new ticket and its notes stay together. Replaying twice starts with one copy of each.

The [player](../../site/lib/playground/record-review.ts) checks the referenced data and workflow before loading changes into a fresh Preview. New record points also check the starting screen’s lists, even without Preview edits, and the exit, button state and field bindings along the return path. You can reorder rows, rename roles and reword confirmation questions. A renamed state keeps its identity, but a literal search for “Pending” can stop matching after a rename. That change, removing a confirmation, editing reviewed records or changing action rules can invalidate a point. **Checks** keeps the point available for repair. Recreate the moment in Preview and replace it to retain the original link.

**For designs with a domain provider**, capture a screen with an available decision or a receipt from a result table. [Replay](../../site/lib/playground/points.ts) repeats submitted operations under the saved conditions, resolves receipts by identity and checks which decisions remain available. The provider supplies the participants. See [Sam’s cover invitation](#play-a-cover-request).

The [design format](../../site/lib/playground/document.ts) uses version 4 for Preview roles or record handoffs, version 3 for named states, version 2 for earlier review points and version 1 for basic designs. Earlier points retain their original behavior until replaced.

#### Preview roles

In a responsive design without a domain provider, open **Data → Preview roles**. Name two or more roles and choose **Use roles → Apply changes**. The first role starts each fresh Preview. Use **Available to** on record actions, buttons or forms to limit them to a role. The default is all roles. In **Build a flow → Request approval**, explicitly choose **Who can request** and **Who can review** (including **All preview roles** when appropriate) to connect the queue and both decisions in one step.

Switch **Viewing as** in Preview. Each role retains its own navigation and drafts. Both see committed changes immediately when they return. Choose **Restart preview** to clear all changes. A [review point](#review-points) starts with the role that captured it. Other roles begin at the first screen with the shared records. Roles demonstrate the proposed experience. Service permissions and concurrent updates still need a domain implementation.

#### Design samples

Open [Swap and Cover](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover) in **Design**. Select **Pending requests** in the screen list and expand **Design sample** in the Inspector. With **Sam’s cover invitation** selected, **Maya** sees the request she sent. Switch **View as** to **Sam** to see the empty sheet. His invitation awaits an answer in **Incoming requests**. On **Your request**, keep Maya and switch the point to **Sam’s swap invitation** to see the return shift and the status of the exchange.

- Choose **Table rows** to edit against the underlying example data. Choose a [review point](#review-points) with a workflow and a participant to show that moment on the current screen. Use **Show row** to pick a matching authored record.
- If a collection or its children have no matching rows in a sample, choose **Change sample** in the Inspector. For example, find **Past invitations** in Pending requests and try **A past request** as Sam. The selected layer stays editable throughout.
- When the point opens a generated record such as a receipt and the screen uses that same table, the sample follows the record by identity. The Inspector shows its position for the selected participant in place of **Show row**. The same receipt can be Maya’s second and Sam’s first. Choose **Table rows** to restore the original binding.
- The sample belongs to the screen. Selecting another layer leaves the sample in place. Select a hidden action in **Layers** to inspect it, then select the screen again to see only available actions. The diamond identifies conditional layers.
- Save the design to keep the point and participant references in Git. Editing the sample changes neither the source records nor the starting state in Preview. Replacing the point updates each screen that uses it. Removing it returns those screens to table rows in the same undo step.
- If a reference breaks across revisions, **Checks** opens the affected sample. Choose another point or **Table rows**. If the recorded steps can no longer run, repair the review point. The Inspector indicates when it has fallen back to table rows.

#### Review a changed request

Try the following [review points](#review-points) in **Preview**. Each opens just before Sam answers. Press **Accept** and confirm, then switch people. Watch for information that belongs only to the person who saw the error.

| Start | What to check |
|---|---|
| [Sam loses eligibility](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=eligibility-changed) | Sam sees the service explanation and no reply buttons. Maya gets no update card. |
| [Maya gets a receipt](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=cancellation-receipt) | Open the cancellation on Maya’s timeline and choose **Ask someone else**. Her note carries over. The new search excludes Sam. |
| [Priya replies first](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=reply-race) | Sam learns his answer arrived too late. Only Maya sees who accepted. Priya sees her own acceptance. |

To check expiry, open [Sam’s swap invitation](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=sam-swap), switch to **Maya** before replying and choose **Let time run out**. Open the update and choose **Ask again**. To check a refusal instead, replay the invitation, decline as Sam and open **Maya → Pending requests**. When everyone has declined, Maya can start again if both cancellation and a new request are available.

Replay and accept as Sam. Switch to Maya and choose **Let time run out** while approval is pending. The deadline still applies when manager decisions are disabled. Check that the original shifts stay in place. A competing reply requires another eligible participant with an unanswered invitation. If there is only one, Preview explains why acceptance proceeds normally.

**Build the response.** Add a **Banner**. Bind its title, message and optional tone to the current row. The tone column takes `neutral`, `info`, `success`, `warning` or `danger`. A missing or unknown tone uses the chosen fallback. Set **Show when populated** to the response title. In Layers a diamond marks a conditional layer. Select it to edit it even when the sample has no response. For a stopped process, use **Step list → Segments → Stopped status from**. For the next request, connect a button to the relevant repeat operation in **Sources and rules** and choose a new task page that uses the same table. The [provider](../../features/schedule/cover-flow.ts) supplies the allowed answers to carry forward. Newly selected people and shifts belong to the new visit.

#### Review concurrent requests and history

Use **Preview → As designed** in the [Swap and Cover journey](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover). Maya can offer Wednesday and Friday at the same time. If a deadline or decision could refer to either request, open a specific request before applying the event.

| Review point | What to try |
|---|---|
| [Two invitations for Sam](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=two-invitations) | Switch to Sam and open **Incoming requests**. Open Wednesday, type a reply and close. Friday has its own reply. Decline Friday and reopen the link. It now goes directly to Wednesday. |
| [A past request](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=closed-requests) | Close Friday’s detail with the top corner button. In **Pending requests → Closed**, open Wednesday. Add a review point on this receipt. Replay it and check the shift and the note. |
| [Ask after a decline](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=previous-decline) | Choose **Ask someone else**. Sam is last on Saturday with a Declined badge. Maya can choose him again. Try a different shift to check that the badge belongs to this search. |
| [Missing shift times](http://localhost:4321/sub/path/playground/index.html?feature=schedule&design=cover&point=missing-times) | Sam can read his own return shift. The offered shift shows the request symbol and a warning. Compare the remaining Decline action with [the open rule question](../decisions/design-provenance.md#first-proof-in-schedule). |

**Try a refused Send.** Set **Review conditions → Next submission → Refuse once** before sending a Cover or Swap request. The review keeps the selection and note. Check that the recipient sees no invitation. Try again or change the choice. Repeat with **Fail without a message** and **Return two messages**.

**Build the recovery.** In the full-screen review, turn on **Banner → Show operation errors** and use its title as the fallback. Set **Show button** to **Before a refusal** for the original actions and **After a refusal** for the recovery actions. Connect retry to the same operation as Send and use **Go back** to edit the choices. Select the banner in Layers to see the recovery in Design.

**Build the list and receipt.** Use the [authored tables](../../features/schedule/cover/design.json) as a mapping guide. Map one reviewed identity per result table, `history.key` for receipts and `event.key` for replies. In Preview the [provider](../../features/schedule/request-history.ts) supplies the current reader’s rows. The example rows are for authoring. Check the following bindings.

- Sort receipts by `history.order` descending and group by `history.group`. Filter on `request.direction` to open a requester page or an invitation sheet. Match `event.parent` to the receipt key to show only its responses. In **Design sample**, try **A past request** with Maya and Sam.
- To order repeat searches, sort on `eligible.order` for Cover and `offer.order` within each date for Swap. Bind the Badge label and **Show when populated** to the corresponding **Prior reply** field.
- Hide **Request history** under **Permissions** and repeat a cancellation. Only readable receipts can appear under **Closed**. The Pending link itself needs an open request that the reader sent or accepted. A missing receipt also suppresses the outcome card. See the [scope of mobile history](../decisions/playground-workspaces.md#concurrent-requests-and-receipts).

#### Revise wording and layout

In the Layers panel use **Find and replace** beside **Find screens and layers**. A search term carries into the dialog. Enter replacement text and choose whole words or matching case as needed. Review the original and proposed text grouped by screen. Clear the checkbox for any exception, such as a distinct “Assignment saved” confirmation. **Replace selected** changes all matching occurrences in each selected field together. Use one Undo to reverse the batch.

The [wording operation](../../site/lib/playground/wording.ts) respects Inspector visibility and length limits on both authored layouts. It leaves sample records, bindings, role definitions, saved component copies and rules alone. Edit those through their own controls.

For a list that opens details, select the queue screen, linked detail or connected edit form in Design. In **Wide screens** choose **Side by side** or **One at a time**. **Preview list on iPad** opens the corresponding queue. Check the selected record, switch to phone in the middle of a form and search for an empty result. The [layout choice](../../site/lib/playground/adaptive-layout.ts) belongs to the source list. Both sizes use the same actions and data.

#### Work with several screens

- Add a screen from the menu beside the design name. The [screen and layer search](../../site/lib/playground/layer-search.ts) appears above the editable screen list. It searches the current layout, including folded branches, conditional layers, authored messages and bound field names. Insertion allows 120 layers per screen. The file budget remains 1 MiB.
- In Swap and Cover, enter `sending cover try again button` in **Find screens and layers**. Use the arrow keys to browse results, Enter to select or Esc to clear. The retry button opens in its screen with its parent branches expanded. Inspect **Visibility** to see **After a refusal** and **Domain** to review **Send cover request**. Searching and inspecting leave the design unchanged.
- When a Quick Link opens a list for multiple matches, [Checks](../../site/lib/playground/checks.ts) looks for values its destination omits if all the relevant lists use the same filter field. Several lists can cover the matches together. For a domain operation, each answer needs a distinct source fact. [Preview and replay](../../site/lib/playground/provenance.ts) block conflicting mappings until the designer reconnects or removes the duplicate question.
- On Duo, choose **Edit split layout** and add another layout with **＋ Layout**. Select a phone screen’s root layer and choose **Duo layout** in Inspector. Several screens can use the same split layout. Choose **Responsive** to keep the phone composition on Duo. Automatic keeps the existing device behavior. An assigned layout is an editing destination. Folding a responsive preview preserves its current route.
- If a screen, step or overridden layer disappears, open **Checks** and choose **Repair** on its scenario. Choose a new destination and review any missing overrides before reconnecting. A scenario with domain conditions needs a destination with a domain action. A deleted Duo destination is also flagged. You can save the draft while deciding where to reconnect it.

#### Reuse a composition

Build a card or layout once, then choose which parts can change wherever you use it. Try the Payment summary in [Pay](http://localhost:4321/sub/path/playground/index.html?example=pay) or Employee identity in [Directory](http://localhost:4321/sub/path/playground/index.html?example=directory).

1. Select a **Card** or a **Layout** made of card content. Choose **Set up inputs**, give the composition a name and enable the Text, Badge, Avatar or Definition row layers you want to expose. Give each enabled input a unique name and choose **Make reusable**. The values, answers and fields on the original supply the defaults. A lock marks an input used by a linked copy. You can still rename it.
2. On the destination screen, open **+** or add inside a compatible container. Choose the original under **Linked compositions**. **Show in Add** controls whether an original is listed. Turning it off keeps existing links. A source cannot itself contain a linked composition.
3. Select the new instance and choose **Connect inputs**. Keep the original, enter text, choose a field from the current row or select a form answer. A Definition row also accepts a different label. An answer can have fallback text. **Apply inputs** creates ordinary **Input override** layers in one undo step. You can edit them individually. When the original is available, **Use original** restores just the value. The **Restore original** arrow beside an input also clears its replacement label and fallback. Other inputs stay as you set them.
4. Choose **Edit original** to change shared spacing, content or input names. Expand **Used in** to jump to an instance. Renaming a connected input keeps its links. Removing a connected layer opens [Review connections](#check-a-playground-design).
5. To branch a design independently, choose **Save a copy**. Insert it from **Saved copies**. Its layers have their own identities and still read from the same tables. Save the design to keep these copies after reload. Linked originals belong to the current layout.

To try [field matching](../../site/lib/playground/compositions.ts), add a Visitors table in Directory with Position and Name columns. Add a collection bound to Visitors, then add Employee identity inside it. Open [Connect inputs](../../site/lib/playground/inputs.ts) and choose **Use 3 matches**. Both the initials and name use Name. The second line uses Position. Suggestions require an unambiguous local match by input or original field name. They never apply automatically. **Checks** flags links that still depend on rows from the original table.

#### Check a Playground design

In **Design**, open **Checks** in the Inspector. The [review controls](../../site/lib/playground/review.ts) include the responsive layout and authored Duo layouts. A small amber mark identifies affected layers. **Inspect** takes you to the relevant property. **Data** selects the cell to correct. Results update after each edit, including Undo and Redo. To [assess feature design readiness](../guides/features.md#assess-feature-design-readiness), exercise the intended paths in Preview as well.

- Checks flag missing action destinations, incomplete or conflicting rules, missing table links, impossible numeric ranges and invalid date windows. Try reversing the minimum and maximum on a number field.
- **Standalone screens** have no path from the first screen through the configured navigation controls. They are valid for independent studies such as Clock’s Today screen. This check follows the authored links. It cannot prove that every data-dependent path will be available during a session.
- For a collection linked to a detail screen, turn on **Expect one match per value** when a nonempty value must lead to exactly one record. In Directory, change the third employee’s ID to match the first. **Checks** points to that duplicate, and Preview withholds ambiguous results. Leave the setting off for one-to-many relationships such as direct reports.
- If changing a source, moving a layer or editing a rule would drop dependent fields or conditions, **Review connections** groups the affected controls by screen and layer. **Next** jumps to the next unresolved choice. Select a replacement or explicitly disconnect each one. When replacing a shared composition, choose the original first. Changing that choice clears the pending input assignments for that instance. **Cancel** or Esc keeps the original design. **Apply changes** saves the complete edit as one Undo step. Field names and row numbers never establish identity between tables.

The [checks](../../site/lib/playground/checks.ts) use the same field options as the [document model](../../site/lib/playground/model.ts). The [review controls](../../site/lib/playground/review.ts) keep proposed changes separate from the live preview. Exercise the affected flows in Preview as well, particularly after modifying a filter or a guard.

#### Build with your own records

1. Open **Data** beside Layers. Create a table, name each field and choose Text, Number, Date or Time. Enter dates as `YYYY-MM-DD` and times as `HH:mm`. Use [States and Time ranges](#edit-states-and-time-ranges) to connect labels to rules. Add a row, then type or paste a block of spreadsheet cells starting in the first cell. Define the columns before pasting. **Apply changes** saves the edit as one undo step. Selecting a cell shows which layers use its field. Renaming a field preserves the connection. Before deleting a field or changing its type, check the message beside **Apply changes**. Display bindings can disconnect with a warning. If the change would remove a filter, relationship, total, action rule or form write, cancel the edit and clear or rebind the named property in the inspector first. For USD values use at most two decimal places.
2. For a balance list, make a Policies table with a text field for the name and a number field for hours. Add a Layout and set **Repeat rows from** to Policies. Inside it, add a horizontal Layout with a dot and two Text layers. Choose **Read from** on each text layer and add a suffix to the hours. A separate horizontal Layout can repeat the same table with one bar Shape. Set **Size by** to the hours field to draw a proportional bar. To show a single record in a layout, choose **First row** or **Last row**.
3. For history, make a Requests table with a date and a title field. Add a Timeline, choose the table and set **Group by day**. Add an Entry, then a Title and choose its field. Rows with a date and title appear together by day. Add Subtitle, Badge and Value as needed. The badge can change tone for one matching value. Choose a Range picker explicitly to filter dates.
4. For the request flow, add fields to steps. Select the Select field inside Request type to bind its options and trailing values to Policies. In the confirmation card, set each Definition row to read a form answer. Choose **Submit** on the final button, choose Requests as the destination and map day, selected option and any extra fields. Preview writes temporary rows. Returning to Design discards them.

#### Rebuild Schedule or Timecard

Open the [worked designs](../../site/lib/playground/examples.ts) for exact layer settings. To build another version, choose **Start empty** and create the screens first with **＋ Screen**. Give each a name so you can choose it in **Open screen**. For Schedule, add one sheet. For Timecard, add a day sheet, a missing punch sheet, an approval sheet and a full-screen modal, in that order.

1. **Create two tables.** The first holds date ranges with a caption, From and Through dates. The second holds events with a Day, Title, numeric Start and End, and Status. Use decimal hours, so 8:30 AM is `8.5` and 5 PM is `17`. Leave missing times blank. Selecting a cell shows its uses across screens. Moving a row keeps it selected. Deleting it clears links to the row.
2. **Build the main screen.** Add Top nav, Sequence rail, Segmented control, Timeline and Nav pill. Connect the rail to the ranges, map both dates, choose **Show row** and pin it. Connect the timeline to events, map Day, choose the rail and segmented control, and add an Entry. Bind its Title, Subtitle, Badge and Value separately. A duration needs Start and End. Add a fallback number field for leave hours.
3. **Choose what the second segment shows.** For Schedule, choose **Days without rows** and enter “Not scheduled”. A day with a shift and leave shows both entries. For Timecard, choose **Matching rows** and flag Status equal to “Missing out punch”. Turn on **Show as tappable** for Entry, choose the day sheet and send flagged rows to the correction sheet. In Schedule, set **Open only with** to Start so leave rows stay put.
4. **Compose the day sheets.** Set **Screen underneath** to the main screen. Choose the events table and a preview row. Opening the sheet from a timeline supplies the tapped row. Add a Sheet header bound to Day. Inside a Card, place Text in a Layout and add a Step list with individual Step labels. A second Card can hold the labor allocation heading and Definition rows.
5. **Correct a punch.** Add a numeric Scheduled end field. In Sheet actions, label the secondary action “Use scheduled”, copy Scheduled end to End and format it as a clock time. Set the primary action to **Save row** and **Clear on save** to Status. Preview recalculates the total and removes the exception. The authored cells stay unchanged.
6. **Sum and approve.** Place an Action row after the pay period rail and set **Date range from** to that rail. Under **Total intervals from**, select Punches and map Day, Start and End. Only complete intervals count. Open the full-screen modal and bind it to the same pay periods. Add a Big number and Section containers with List rows. Use **Week 1** and **Week 2** for the subtotals. Set the footer Action row to **Confirmation** and point it at the approval sheet. To vary the initial state by period, choose an Approval field under **Complete when filled**. On the sheet, add the header, total, section headings, five Binary choices and Sheet actions set to **Validate & confirm**. Closing keeps partial answers for that period. Reversing approval clears them.

#### Rebuild Schedule on Duo

Open [Schedule on Duo](http://localhost:4321/sub/path/playground/index.html?example=schedule&device=duo) or its [cover](http://localhost:4321/sub/path/playground/index.html?example=schedule&device=cover). In **Preview**, select a day and choose **Fold**. The cover shows that day. Tap **Schedule** to see the week, choose another day and unfold. **Original** runs the [gallery preview](../../features/schedule/preview.js) independently of your edits.

1. Choose **Start empty**. In **Data**, create the Weeks and Schedule tables described [above](#rebuild-schedule-or-timecard). If you already built the phone layout, switch devices and reuse its tables instead. Select **Split screen**, choose Schedule, bind **Date of each record** to Day and choose the December 11 row. Set **Open cover on** to Detail.
2. Add a **List pane**. Add **Top nav** with Schedule, MA and Today. Add **Range navigation**, choose Weeks, bind From and Through, select the second week and limit the visible ranges to three. The phone example also has a fourth week. Add a **Date list**, connect it to the range and set its missing record text to “Day off” and “No shift”.
3. Inside the list, bind **Title** to Title, **Subtitle** to Start and End with “Full day” as fallback, **Value** to their duration with Leave hours as fallback, and **Badge** to Status. The list supplies a row for each date even when no record exists.
4. Add a **Detail pane** with Schedule as the back label. Add a **Date heading** with badges for scheduled and in-progress shifts. Add a **Card** set to Fill space. Bind Title, Subtitle and Value as in the list. Set the value suffix to “hours”.
5. In the card, bind a **Step list** to Start and End. Add the five **Step label** layers separately. Read In and Out from the two fields. Show Now on the starting date, Meal for durations of at least six hours and Break when the end hour is at least 15. Add an **Empty state** that hides when Start is filled. Give leave and missing records separate messages.
6. Add a second **Card** that appears only with Start. Add a **Heading** and two **Definition rows** for Location and Department. The [worked layout](../../site/lib/playground/examples.ts) shows the example values. To vary them by shift, add two columns in Data and set **Read from** on each row.

#### Rebuild Clock

Open [Clock in Playground](http://localhost:4321/sub/path/playground/index.html?example=clock). **A shift** is a working simulation. **Today** is the gallery’s snapshot two minutes into a shift. Its shortcuts and filters stay in their original state. Both screens read the same **Day plan** row. Try changing Meal hour to 13 in **Data**. The slide records 1 PM, the countdown changes and the step list moves the meal. **Undo** restores noon.

1. Choose **Start empty**. Add a second Screen and name the two screens A shift and Today. In **Data**, make a Day plan table. Add Location as text, then numeric start and end hours, meal hour and length, break hour and length, minutes so far and exception count. Use decimal hours for times and whole minutes for lengths. Select the same table and row on each Screen. See the [worked example](../../site/lib/playground/examples.ts) for the fields and values.
2. On A shift, leave **Start below status bar** on. Add a medium **Badge** with a dot and **Follow action state**. In a column Layout with 8 px spacing, place a **Big value** set to Timer and a **Latest event** note. Add a Today subheading and an **Activity list**. Add a **List row** inside it to display the action, time and bare icon.
3. Add an **Action stack** to the screen and bind its starting hour to the plan. Add four **State** layers in the order below. The first state opens in Preview. Add each **Action** under its starting state, choose its destination and set its time rule. For a choice of several actions the first gets the primary button.

| State | Timer | Action → next state | Time rule |
| --- | --- | --- | --- |
| Off the clock | Hold total | Clock in → On the clock | Planned start hour |
| On the clock | Add to total | Clock out → Off the clock | Planned end hour |
| On the clock | Add to total | Meal out → On meal | Planned meal hour |
| On the clock | Add to total | Break out → On break | Planned break hour |
| On meal | Time in state | Meal return → On the clock | After meal minutes |
| On break | Time in state | Break return → On the clock | After break minutes |

4. Add **Slide confirm** and an **Icon button** to the stack. Give each action an icon and confirmation message. **Design** shows a frozen history along the shortest configured path to a selected state. **Preview** starts fresh. Choose an action and drag the thumb across to record it. The close button cancels a pending choice. Only confirmed actions enter the list. Returning to Design discards preview events.
5. Build Today with **Top nav**, **Quick links** with two child links, a status and location row, and a **Big value** set to Interval. Subtract Minutes so far from the difference between Start hour and Meal hour. Bind a Text layer formatted as Clock time to Meal hour. Add a segmented control and five individual step labels. Bind Now to Start hour plus Minutes so far. For the meal and break, bind the hour and range length and turn on **Include duration in label**.
6. Add two section headers, a **Sequence rail** bound to the three pay periods and a **Timeline** with **Keep screen gutters**. Use the [entry bindings](#rebuild-schedule-or-timecard) on the upcoming and recorded rows. Set the attention field to Status and flag “Missing out punch”. Finish with a **Floating button** bound to Minutes so far and a **Nav pill**. The [activity renderer](../../packages/aura_gallery/lib/src/playground_activity.dart) reads the configured actions and records. Only **Original** uses the [shift](../../packages/aura_gallery/lib/scenes/clock_shift.dart) and [dashboard](../../packages/aura_gallery/lib/scenes/time_dashboard.dart) scenes.

#### Rebuild Pay

Open [Pay in Playground](http://localhost:4321/sub/path/playground/index.html?example=pay). Try **Preview** with a sample account and a percentage. Choose **Apply** and reopen the form. The summary and controls should agree. Close an edit to discard it. Returning to **Design** clears both flows. Use invented data only. The [worked example](../../site/lib/playground/pay.ts) uses masked sample accounts and filing status labels from [IRS Form W-4](https://www.irs.gov/pub/irs-pdf/fw4.pdf). It does no tax calculation, filing or bank verification.

1. Choose **Start empty**. Name the screen Pay. Create two **Multi-step form** screens with **＋ Screen** and name them Direct deposit and Federal withholding. Add two **Action row** layers to Pay. For each, set **Open screen** to the corresponding form. A button on another screen can also open a form. Choose **Go back** on a button to return through the screens you visited.
2. In **Data**, make one text column in each of two tables. Enter fictional account names with masked endings in one and sample filing statuses in the other. In each form, select the first step and add a **Form field**. Choose **Select from table** and bind the table and option label. Give each form its own question and help.
3. For Direct deposit, add a Choices field for Checking and Savings. In the next step, make a Deposit field with options `All | Percent` and starting answer `All`. Add a Number field for Share of pay. Set minimum to 1, maximum to 99 and display to Percent. Under **Show when**, choose Deposit and enter `Percent` for **Equals**. Leave Equals empty to match any nonempty answer. Conditions in one form can only read earlier fields. Other screens see applied answers.
4. For Federal withholding, use a Choices field with `Yes | No` and start on `No`. Select the step indicator and add an Amount step before Review. Make the step visible when the choice equals `Yes`. Inside it, add a Number field displayed as Dollars with minimum 0.01. Test both routes. Change Yes to No after entering an amount. Review should ignore the previous amount and Back should skip its step.
5. In each footer, set buttons to **Next**, **Back** or **Submit**. Turn on **Disable until valid** to prevent advancing with missing or invalid values. Submit reads visible fields, updates the current preview and returns to the caller unless you choose another destination. No real payroll data is sent or stored.
6. Make the deposit review with a **Card** and three **Definition row** layers. Use **Answer from** on each row. The text value is its fallback when an answer is empty. For example, use “Full paycheck” when the percentage is hidden. On the card, [set up inputs](#reuse-a-composition) named Account, Type and Allocation. Name the card Payment summary and choose **Make reusable**.
7. On the withholding review, choose **Payment summary** under **Linked compositions**. Use **Connect inputs** to replace the labels and bind the values to filing status, the extra withholding choice and the dollar amount. Give the amount a fallback of $0.00.
8. Add linked summaries on Pay and set **Show when** to the corresponding account or status. Change the spacing on the original to check every instance. Try changing **Elevation** on just one instance.

#### Exercise collections

Choose an example under **Exercises**, then **Preview**. These [five documents](../../site/lib/playground/exercises.ts) use the same layers and tables available from **Start empty**. They have no feature manifests. Use invented data. File names, contact actions, loading, connectivity and requests are simulated locally. **Design** discards preview edits and cancels pending work.

| Exercise | What to try |
| --- | --- |
| [Expense report](http://localhost:4321/sub/path/playground/index.html?example=expenses) | Add a meal, enter the attendees and pick a sample receipt. Change the rail fare to 191. The report total passes the $250 limit and blocks submission. Remove the expense, then undo. |
| [Benefits enrollment](http://localhost:4321/sub/path/playground/index.html?example=benefits) | Compare plans and select Family. One dependent brings the deduction from $72 to $86. Remove the last dependent and check the eligibility warning on review. |
| [Shift marketplace](http://localhost:4321/sub/path/playground/index.html?example=marketplace) | Monday’s 10 AM shift overlaps your shift. The noon shift starts as yours ends. Choose it, select an offer and confirm. In **My requests**, accept or reject the pending request. |
| [Employee directory](http://localhost:4321/sub/path/playground/index.html?example=directory) | Find Leo, open his manager, then follow a direct report. Unfold Duo or rotate iPad with a profile open. The list and detail share the same selection. |
| [Approval inbox](http://localhost:4321/sub/path/playground/index.html?example=inbox) | Select two requests. **Approve** deliberately fails once. Retry and undo the batch. **Decline** uses a delay. Check **Reviewed requests** before and after a decision. |

For an optional collection, clear **Empty message**. When no rows match, Design and Preview omit the list and its spacing. Filters, loading states and error messages still get space. Select the collection in **Layers** to edit it while it is hidden. For example, the two outcome lists in **My schedule** sit between Quick Links and the day filter. They only need room when a request has an outcome.

For one shared message across several collections, clear each list’s **Empty message**. Add a **Layout** beside the collections and turn on **Only when sibling collections are empty**. Compose its heading, guidance and any action inside it. A list displaying its own empty message, loading indicator or retry controls keeps the shared message hidden. Select the layout in **Layers** to edit it even while a list is populated.

Bound **Text** set to **As written** follows the same rule when both the field and **Missing value** are blank. A layout or card containing only hidden layers collapses with them. To keep a line visible, supply a missing value.

To build a collection from scratch, choose **Start empty** in an exercise.

- In **Data**, set a **New row default** under a column when every new record needs a starting value. A new sample row starts with those values. A [record form](../../packages/aura_gallery/lib/src/playground_forms.dart) in Preview supplies them only for columns without a submitted answer. A cleared answer stays empty. Existing rows, edits and cancellations are unaffected. Use **Starting answer** for a value people should see and edit.
- In the Inspector, use **+ Add** on a collection to build the row. **Row label** names the row for screen readers and selections. Add visible fields with **Text** or **Definition row**. Searching for “search” finds **Collection controls**. If the Layers picker targets the screen, it can offer to add the control inside the selected collection.
- In a step, choose **Form field → Text** for a required or saved answer. **Text field** is a standalone input. On duplication, **Review connections** identifies the copy. Assign its answer to an unused column or disconnect it. The original keeps its column.

1. In **Data**, create a table with a name, a numeric amount and a status. Add a few rows. Add **Collection**, choose that table and build one row with a **Layout**, **Text** and **Badge**. Bind each value to a column. **Compare** places the rows side by side. Add one **Collection controls** layer for search, filtering or sorting. Groups follow the first appearance in the table. Sort works within each group.
2. To edit a record, add a **Record form** screen. Bind **Create or update rows in** to the same table. Add **Form field** layers, set the control type and map each **Save answer to** to a distinct compatible field. Set **On row press** to **Open** and choose the form. With the default **Save as** setting, opening the same form from an unbound screen button adds a row. A **Delete row** button in its footer appears for existing rows. A **Simulated attachment** uses pipe-separated sample names.
3. **Calculated total** counts matching rows or sums a numeric field. To add a per-person cost, count the second table and choose the rate on the first. **Only rows where** matches any of the pipe-separated values. A blank match selects blank cells. Apply the same rule to lists, totals and actions that represent the same subset. Search and filter chips affect only their own list.
4. For linked details, bind a **Full-screen modal** to the same table. Choose it as the collection destination. A collection directly on a screen can keep the list beside that modal on wide devices. On the detail screen, filter a child collection by matching one of its fields to the current record. In Directory the manager’s employee ID matches the current profile’s manager ID with [one expected match](#check-a-playground-design). Direct reports use the reverse match. Use a unique, stable ID so a rename or two identical names cannot change the relationship.
5. Add **Record action** to a row or detail, or set **Act on** to all matches or selected rows. For a batch, choose **Select many** on the collection. Changing the search or filter clears the selection. Set a total limit, minimum count or overlap check as needed. Intervals use numeric hours on the same day. For a paired update, choose a unique option label, store it in a separate field and use **Follow saved choice** on the later decision. The two changes share one undo.
6. Test alternate paths with **Starting state** on a collection and **Simulate** on an action. Loading resolves automatically. Error and offline views offer Retry. A failed action leaves the data unchanged. Successful edits update other views of the same table. A later change invalidates the previous undo.

The [collection renderer](../../packages/aura_gallery/lib/src/playground_records.dart) handles display and queries. The [record actions](../../packages/aura_gallery/lib/src/playground_actions.dart) apply rules and the [preview data model](../../packages/aura_gallery/lib/src/playground_data.dart) keeps row identities stable through edits and deletion. Add a new exercise by exporting a labeled document factory in the [exercise list](../../site/lib/playground/exercises.ts). The picker and [blank-canvas checks](../../tools/playground.test.mjs) discover it there.

#### Stress-test a Playground design

For an independent exercise use **Feature designs → Schedule → Blank design**. Give each reviewer the [Shift handover brief](../studies/shift-handover.md#written-brief-for-the-usability-exercise) without showing either solution. Record unassisted progress separately from retests. Open [the saved design](../../features/schedule/shift-handover/design.json) in Playground after the exercise.

Start with a written task and **Start empty**. Try it once without looking at an example. Record which steps require guessing, duplicating a rule or adding a feature-specific layer. The [rebuild tests](../../tools/playground.test.mjs) have a recipe, so they can verify the result even when a new author would struggle to find the controls.

| Change | Check |
| --- | --- |
| Isolate a row. Drag one of its children to the outer edge of the row in Layers. | The layer stays in the isolated row. Leave isolation before moving it to another group. |
| Zoom in on Pay in Flow. Hold a link and scroll without moving the pointer. | The highlighted screen and the footer follow the new target. Esc cancels the drag and keeps prior staged edits. |
| Give two employees the same name and rename their manager. | Each profile still opens the right person. Check both directions of the link. |
| Increase a report past its limit, then try changing Amount to text in Data. | Submit stays blocked in Preview. The [table editor](../../site/lib/playground/tables.ts) identifies a broken dependency before applying the type change. |
| Open an expense and type immediately. Then click a search field and type. | Opening a record leaves the merchant intact. A direct click accepts the search. |
| Try a long name, a long badge, 150% text and a narrow pane. | The name stays readable and the badge can move below it. Check the action, error and empty states as well. |
| Change device during a draft. Leave Preview during a delayed action. | The draft survives resizing. The next preview starts clean and the authored table is unchanged. |
| Paste a few hundred fictional rows, search for the final row, clear the filter and scroll. | Check input latency and long frames separately from correctness. The [collection renderer](../../packages/aura_gallery/lib/src/playground_records.dart) builds every matching row. |

#### Extend the study

Declare a component’s controls, accepted children and binding types in the [catalog](../../site/lib/playground/catalog.ts). The [workspace](../../site/lib/playground/workspace.ts) groups them for the library and Inspector at build time. New parts and properties appear automatically under Content unless assigned a more specific group. Map it to an Aura widget in the [layout renderer](../../packages/aura_gallery/lib/src/playground_layout.dart). The [screen renderer](../../packages/aura_gallery/lib/src/playground_screens.dart) handles navigation and questions. The [form renderer](../../packages/aura_gallery/lib/src/playground_forms.dart) resolves field IDs, conditions, local answers and named overrides. Keep new examples in the document layer. The [interval renderer](../../packages/aura_gallery/lib/src/playground_intervals.dart) formats dates and computes totals. The [document model](../../site/lib/playground/model.ts) checks containment, compatible field types and references. The [table editor](../../site/lib/playground/tables.ts) edits a copy until Apply. Keep sample data and Time Off day calculations in the [local adapter](../../packages/aura_gallery/lib/src/playground_data.dart). Only the example imports the gallery’s records. The calendar, answer keys, duration choices and working-day calculation still belong to the Time Off study.

The [Duo renderer](../../site/lib/playground/split.ts) reads the authored layers and records. It shares [display styles](../../features/schedule/preview.css), the [device frame](../../site/components/DeviceShell.astro) and [fold animation](../../site/lib/preview/device-motion.js) with the gallery. Keep feature data and starting bindings in the example. The [device controller](../../site/lib/playground/duo.ts) handles the active pane, focus and fold reversal. For responsive Flutter screens the [shared transition](../../site/lib/preview/device-motion.js) keeps the outgoing pixels while the existing view resizes. The new face waits for the matching bitmap size and a paint frame. Check both halves before the animation hands back to the live view. Use the [shared select styling](../../site/styles/gallery-select.css) for editor and Quality dropdowns. Keep room for the chevron and test keyboard focus in narrow inspectors and table headers.

Run `npm run gallery`, `npm run build` and `node --test tools/playground.test.mjs` from the repository root. The [Chrome tests](../../tools/playground.test.mjs) read each worked design as a recipe, start empty and recreate the tables, layers and bindings through the editor. They compare the Time Off request and all seven Schedule and Timecard phone scenes with the originals at default size, including filters, scrolling, the suggested out punch and the approval flow. For Clock they exercise an incomplete slide, cancellation, six actions, the total and the scrolled dashboard. They also check live seconds, state rewiring and edits to the shared plan. On Duo they compare all 21 dates and both cover views against the live Schedule feature at logical screen size. They also exercise interrupted folds, reduced motion and shared edits. The Pay checks rebuild both forms, change branches and validate the linked results across device sizes. One test builds a timeline of concert dates to exercise an unrelated schema, empty state and undo.

#### Compare Swap and Cover with the bench

Use the [scene acceptance criteria](../decisions/playground-workspaces.md#acceptance-criteria-for-every-converted-scene). For example, if a sheet is shorter, check that the same information is readable, actions remain reachable and the designer can recreate the sheet using Aura’s supported choices. A height difference alone needs no change.

After the gallery and site builds above, run `node tools/playground-comparison.mjs`. Open the temporary `index.html` path it prints. The [Chrome walkthrough](../../tools/playground-comparison.mjs) takes each employee frame from the [original storyboard](../../features/schedule/requests/screens.ts) and plays the [editable journey](../../features/schedule/cover/design.json) using Preview, review conditions and ordinary clicks. The report puts the original on the left and Playground on the right. A missing capture leaves a gap and fails the run. The route checks alone cannot verify the text, controls or appearance. Inspect the pairs at 360 × 720 and check other devices, text sizes and motion separately.

To try the shared controls on a different design, open [the Inspector](../../site/lib/playground/catalog.ts).

- Under **Timeline → Entry → Badge**, choose **Bring submitted status into view**. A successful operation returning to the board can reveal the matching status on the same table.
- On a **Date block**, use **Icon when date is missing** to bind the symbol to a column. A valid date still takes precedence.
- For a **Form field** with **Text → Multiple lines**, tap the last empty line and type. Playground reserves four editable lines through [Text Input](../../specs/components/02-inputs-and-forms/text-input.md). An unsent reply follows its participant and request, including when another request uses the same shift.
- Use **Step list → List → All steps upcoming** for a plan before work begins. Leave **Current step** unbound. For an interrupted process choose **Segments → Stopped status from**. A populated field shows the outcome in place of the usual title and counter. The [step indicator](../../specs/components/05-banners-and-alerts/step-indicator.md) still speaks the position.
- In a **Layout** row, choose **Align row contents to top** to align a person's avatar with the first line of a long note. Set **Divider above** to **After leading item** to start the line after an avatar or date block.
- On a **Collection**, set **Heading above results** to introduce a list. For a search failure, bind **Search error from** and enter **Search error title** to show a titled banner with the service message.

### Tools

- `window.auraGallery.stats()` reports `{ frames, views, builds }`. The view count includes
  parked engine views. Run `npm run gallery`, `npm run build` and
  `node --test tools/view-pool.test.mjs` from the repository root to check reuse,
  collection of outgoing hosts and idle rendering in Chrome.
- `window.auraGallery.timeDilation(factor)`: slows every animation, for reviewing motion.
- `site/lib/specimens.g.json`, what the site lists: written by `node tools/specimens.mjs` from
  `test/manifest_test.dart`; `--check` fails when it is stale. Per specimen: `variants` (`id`,
  `label`, `caption`), `states` (`id`, `label`), `layers` (two or more parts declared),
  `measures` (any part or declared measure).

Harness pages (`harness/pages/`): `views.html` (eight views on one engine), `inline.html`
(specimens in `inline` mode), `order.html` (the order views mount in), `layers.html`,
`measures.html` (`?specimen=`, `?variant=`, `?state=`, `?layers=on`; lists the measurements the
view sends), `keyboard.html` and `fit.html`. `harness/run.mjs` drives `views.html` and `inline.html` and prints what
it proves; `order.html` is opened by hand; `harness/layers.mjs`, `harness/measures.mjs` and `harness/keyboard.mjs` drive the
others. They use Playwright, so run `npm install` in the repository's `tools/` folder first.
