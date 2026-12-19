[Aura wiki](../index.md)

# Flutter gallery

Paths in this guide are relative to `packages/aura_gallery/` unless a repository path is given. Start with [Components](../guides/components.md) or [Features](../guides/features.md).

The gallery's live renders: one Flutter web engine per page visit, one view per host element.
Web only, multi-view. See `lib/main.dart` for the contract and `web/flutter_bootstrap.js` for the
page side.

From the repository root, `npm run gallery` builds the bundle (the first command below) and copies
it to `site/public/flutter`, where the site serves it. By hand, from `packages/aura_gallery/` (no CDN, everything
relative to the bootstrap script's URL):

    flutter build web --release --no-web-resources-cdn --no-wasm-dry-run
    flutter build web --release --wasm --no-web-resources-cdn --no-tree-shake-icons   # skwasm + CanvasKit fallback

Needs Flutter 3.50.2 or later: 3.47.x draws every view at the size of the last view rendered in
a frame (a race on the shared offscreen surface, fixed in 3.50).

Harness (plain pages, an exact-keys static server under `/sub/path/`, the Chrome on this machine):

    node harness/run.mjs [--bundle build/web] [--query renderer=skwasm] [--tag name]
    node harness/server.mjs   # then open http://127.0.0.1:4870/sub/path/harness/views.html

Review loop with hot reload and restart: start the harness server (or the site's dev server, see
`web_dev_config.yaml`), run `flutter run -d web-server --pid-file /tmp/aura.pid`, open the page
through http://127.0.0.1:4871/sub/path/…?bundle=/ and send `kill -USR1` (reload) or `-USR2`
(restart) to the pid after an edit.

## The page-side contract

Everything a page does with a view, and everything a view says back. A page that keeps to this
needs nothing else.

### Boot and views

- Before the bundle loads, set `window.auraGalleryConfig` (`lib/src/config.dart`): `fonts`, a list
  of `{ family, weight, url }`; `fontFamily`, the family to use (the first font's by default);
  `semantics`, true to build the semantics tree at start.
- Load `flutter_bootstrap.js` once per visit. `window.auraGallery.app` resolves to the app.
- The gallery borrows one `data-aura-surface` element per visible or preloaded host.
  `site/lib/aura-views.ts` calls `app.addView` only when the pool is empty. Flutter Web
  keeps a hot-restart listener for every removed view, so the gallery avoids `removeView`
  during navigation. The number of engine views follows peak simultaneous demand.
- The outer `data-aura-view` host owns the attributes and receives the events. After a
  batch of attachments or detachments the page dispatches `aura:views-changed` on
  `document`. Flutter drops parked surfaces from the widget tree. A new host gets fresh
  specimen state, focus and a new `aura:ready` signal, even if the dimensions match.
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
