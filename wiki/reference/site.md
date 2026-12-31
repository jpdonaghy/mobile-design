[Aura wiki](../index.md)

# The site

Paths in this guide are relative to `site/` unless they start from the repository root. See the [maintenance guides](../index.md) for task instructions and the [component layout decision](../decisions/component-page.md) for the approved structure.

The gallery and the documents of Aura, built with Astro. Every page is static.
Run it from the repository root with `npm run dev`.

## What is here

- `pages/` holds the pages. A component page is `pages/components/[id]`. Its spec is
  one level down, at `pages/components/[id]/spec`. Foundations, Board, Decide, Room,
  Parts, Field and Logo each have a folder.
- `components/` holds the Astro parts the pages share, such as `ComponentPage`,
  `Room`, `Exploded` and `UseReel`.
- `lib/` holds the scripts and data. Many pages have one script of their own here.
- `styles/` holds the style sheets. `aura-tokens.css` is generated.
- `decide/` holds one card for each decision that can be drawn.
- `layouts/Demo.astro` is the frame of every page.

`../chrome/` is the gallery's own glass material and controls. It is live: the site
imports it from many files. It is not the design system.

The site is always dark. Light and dark apply only to the components drawn on it.

## Find a page

Open the page name in the masthead. Home returns to the main search page.
Foundations, Components and Features open the same search field with the matching
filter selected. Select that filter again to see everything. The menu marks the
current page or its parent section, including on a written spec. Arrow keys move
between choices. Home and End go to the first and last. Escape closes the menu.

[Gallery navigation](../../site/lib/navigation.ts) supplies the names and routes
for the Lab index, Design and Review. Put a new study under [optional/lab](../../site/optional/lab/)
and add it to `studyPages` to list it in Lab and search. Use [the host URL helpers](../../site/lib/paths.ts) for links, including
links to the home page. [Catalog entries](../../site/lib/items.ts) come from specs,
features and designs. The [masthead menu](../../site/components/GalleryMenu.astro)
uses the same search groups. The [shared choice](../../site/components/PickerChoice.astro)
shows a preview and the current selection in both masthead menus.

Search **Button** for the live page or **Button spec** for its written reference.
The same rule covers Foundations. **Dark mode** finds Theming. **Schedule requests**
finds Swap and cover by its feature and design IDs. A design card names its
destination, including on small screens. Search **Tutorials** to choose a course
directly. The menu keeps a single Tutorials entry. Add a course to the
[course catalog](../../site/lib/tutorials/courses.ts) with its own name and summary.

Use `documentTitle` on [Demo](../../site/layouts/Demo.astro) when the short
masthead label needs more context in tabs and history. Keep a unique title and
one main heading for every content page. The [chrome search contract](../chrome/contract.md)
describes optional reference links and compact labels for custom catalogs.

For example, open Components, search for Button, then open its spec. Components
should still be marked in the menu. Check a narrow phone as well as a desktop.
On phones, section links sit in a second row so Search and Back remain reachable.
The [desktop and phone checks](../../tools/gallery-desktop.test.mjs) exercise this
navigation after a build. Use the [gallery type roles](fonts.md) for new pages.

### Section links and select menus

Keep section targets in the same place when the selection changes. The [section
rail](../../site/styles/phones.css) reserves space for the page title and the return
button together. The glass track is 44 px tall. Its links accept presses across
48 px, including the ends of the track. Check both edges after arriving from
search, especially at 740 and 1000 px where a long title competes for space.

Use a labelled single `select` in Playground and the Quality filters. The
[gallery picker](../../site/lib/gallery-select.ts) opens the same glass panel for
fields added at runtime, including fields inside dialogs. Keep options, disabled
states and change handlers on the field. The panel reads them on each open and
commits through the field's `input` and `change` events. Long choices can use more
room than a narrow table cell. The picker loads the [option panel](../../site/lib/gallery-options.ts)
on pointer approach or focus so the editor can start without it. Keep the [field styles](../../site/styles/gallery-select.css)
and picker import together when adding a new gallery control area and extend the
shared selector in both. Leave controls inside live specimens to Aura.

After building, run `node --test --test-name-pattern='component section links|gallery select panels' tools/gallery-desktop.test.mjs`.
Try Tab and Escape inside Feature designs. Escape should close the menu, keep
the dialog open and return focus to the field without changing the design.

## Review pages

[Board](../../site/optional/board/index.astro), [Decide](../../site/optional/decide/index.astro)
and [Gallery quality](../guides/quality.md) share a [review header](../../site/components/ReviewHeader.astro).
Board groups foundations and components by build order. Its filters count the current
specs. Select **In review** and reload to check that the address keeps `?status=review`.
[Status labels](../../site/lib/status.ts) are shared with the specimens and written
references. Board and Decide use the [same decision list](../../site/lib/decisions.ts)
for the open count. A local `now.json` no longer supplies Board content.

## A component page

A page is made from the spec, the specimen list and three optional kinds of file.
Nothing here needs an index. Each kind is found by a glob.

**Exploded model.** Add `lib/exploded-models/<id>.ts` with a default export of a
`Model` (see `lib/exploded-types.ts`). Copy a short one such as `badge.ts`. The page
shows it when the file exists. The ids of its pieces are the ids the widget gives its
`AuraPart`. `npm run pieces` lists the components that name their parts and have no
model yet. Nothing checks that a model's pieces match the widget. `button` and `switch`
have models that only the lab shows (`STUDY_ONLY` in `lib/exploded-models.ts`).

Check a new model at `#parts` in both specimen themes. Use **Assemble** to see the
front and **Explode** to inspect the stack. Select a part, then select a measurement
to keep its redline highlighted. Press Escape to return to the part. The
[shared view](../../site/lib/exploded.ts) fits the model's `frame` and dimension
anchors together. Place measurements at the edges of the part they describe.
For adjacent short dimensions, use `level: 1` to move the second line outward,
as in [Date picker panel](../../site/lib/exploded-models/date-picker-panel.ts).
Keep all states in the [shared segmented control](../../site/components/Exploded.astro)
so the selection uses the same adaptive ink as its glass.

**Scene pick.** A scene is a Dart file in `packages/aura_gallery/lib/scenes/`. After
adding or changing one, run `node tools/scenes.mjs`. Then say where a component
stands with `lib/scene-picks/<id>.json`. The shape is described at the top of
`lib/scenes.ts`. Without a file the component stands alone in every phone. Run
`node tools/scenes.mjs --check` to find a pick that names a scene, slot or variant
that does not exist.

**Usage pictures.** The file `lib/use-pictures/<id>.json` is optional. It says which
variant to draw for the component itself and for each component named under "Use it
when" and "Not when". The shape is at the top of `lib/use-rows.ts`. Without a file the
first variant is drawn. A variant name that does not exist falls back to the first
one on the page; `node tools/pieces.mjs --check`, one of the gates, fails on it.

A full-screen specimen can declare its logical size in the component spec's front matter,
for example `galleryScreen: [360, 640]`. Other specimens use the common frame. A new
family automatically uses the blue ramp unless it has a custom hue.

The section navigator reads the stops on the page. Link to `#stage`, `#variants`,
`#variant-<id>`, `#parts`, `#use`, `#avoid` or `#related` where available.
An exploded model waits until its section approaches the viewport.

**Inspect anatomy** shows the components in the current variant. The stage
matches the spec's direct component dependencies against Flutter widgets inside
the specimen. The surrounding scene and hidden widgets are excluded. A new
public widget following the `AuraExampleName` and `example_name.dart` convention
is picked up by `node tools/specimens.mjs`. Rebuild with `npm run gallery` after
changing the generated Dart index. No screen coordinates are needed. The
Related section still lists every declared dependency and reverse dependency.

## Gallery publishing

To publish under a different sub-path, run `SITE_BASE=/sites/example/aura npm run build` and serve the contents of `dist/` at `/sites/example/aura/`. The [Astro configuration](../../astro.config.mjs) trims trailing slashes and passes the same base to [spec links](../../site/lib/spec-markdown.mjs) and [site URLs](../../site/lib/paths.ts). For this example, `grep -rl "/sub/path" dist` should find nothing. Leave `SITE_BASE` unset for local development and verification. An unset or empty value keeps `/sub/path`.

For a product team, build without Review and Lab using

```sh
SITE_BASE=/sites/example/aura SITE_HIDE=board,decide,quality,lab npm run build
```

Use any subset of those four names. An unknown name stops the build. Leave `SITE_HIDE` unset or empty for the full gallery, including local development and `npm run verify`. Hiding `quality` also omits both JSON reports. Hiding `lab` omits its entire tree and the Room, Parts, Field and Logo studies. The Field component stays at `components/field/`.

The [route integration](../../tools/gallery-routes.mjs) registers only the selected pages and endpoints in [site/optional](../../site/optional/). Use the [filtered navigation lists](../../site/lib/navigation.ts) for links from other pages. The [navigation tests](../../tools/gallery-navigation.test.mjs) run with `npm test`.

A component spec creates the route and search entry. Add the Flutter specimen and run
`node tools/specimens.mjs` when it is ready. The same page then offers Stage and Variants.
A Foundation spec gets a gallery page and a separate full reference. Its headings and
token names are searchable. Dedicated exhibits can use the shared Foundation layout.

Each feature lives in `features/<id>/feature.json`. A minimal example using an existing scene is

```json
{
  "name": "My week",
  "summary": "Review the week ahead.",
  "screens": [{ "scene": "schedule", "label": "The week" }]
}
```

To use a different scene for a form factor, add a `layouts` object to the screen.
Its optional keys are `duo`, `cover`, `ipad` and `portrait`, each naming a registered
Flutter scene. Reuse the same scene ID to combine views on a wider device. The gallery
supplies the frame, rotation, fold, fallback and inspection from scene slots.
After adding scene files run `node tools/scenes.mjs` and rebuild the Flutter bundle.
Schedule's optional web illustration lives beside its definition. A real layout wins
over the illustration for its profile.

Run `node tools/catalog.mjs --impact <id>` before a removal to see incoming dependencies.
Update the listed references, remove the source, and regenerate any affected indexes.
Run `node tools/catalog.mjs` and `npm run build` to check the result. The desktop checks
in `tools/gallery-desktop.test.mjs` exercise the built site with the Flutter bundle.

## Decide

The page reads `specs/decisions.json`. A decision can be drawn when its status is
`open` or `decided` and it has options. It gets a card when a file
`decide/<id>.astro` exists, which is given one option at a time. A file
`decide/<id>.reference.astro` may show something to compare with.

The page draws a card only for a batch that still has an open decision, and for the
newest batch. Older decided cards show as a line under Settled. The dots' colours have
a card of their own (`components/DotColoursCard.astro`). A decision with no file is
left out with no message, and the Board counts only the ones that have a file. A pick
is written to the record by the dev endpoints, so it works under `npm run dev` only.

## Presentation themes

The [gallery layout](../../site/layouts/Demo.astro) opens in **Draft** by default. Choose **Afterlight** or **Draft** in the masthead. On small screens use the dotted sun or compass button. The choice applies to the gallery art and all search cards. It is independent of the theme of the live components. The gallery remembers the choice in `aura.presentation` when local storage is available. A direct link with `?presentation=draft` or `?presentation=afterlight` previews that choice without changing the saved preference.

Both themes follow the same scene order and holds. Draft fades between two static SVG drawings on the main search page. It has no particle worker, WebGL drawing or per-frame script. The gallery pauses the rotation while hidden or searching. Reduced motion keeps the word still on the main page and switches directly between the scroll endpoints on other pages. The Lab keeps its own experimental backgrounds.

### Prism glass

Prism is the gallery finish for both presentations. Each subject has two reflected colors and a light direction in `styles/prism.css`. Afterlight rounds the reflection around the rim. Draft cuts the same highlight into shorter, straighter strokes. The gallery keeps the shared chrome kit's lens, contrast protection and solid mode. The moving search tiles stay opaque. Phone frames keep the backdrop behind the live render.

`lib/prism.ts` updates the lighting when the scene changes or crosses the threshold between Signature and the subject. Draft shares its existing animation timing and pause controls with the highlights. No extra render loop or canvas sampling is needed. The [glass study](../studies/glass.md) compares the built site with the earlier treatments.

The static route `pages/art/[file].ts` builds the drawings and both 2× WebP prints for each result. Only the selected presentation's nearby cards request images. New pages use their summary and automatically trace an available dark Flutter golden. A geometric illustration covers an entry without a golden. Captions, crops and custom emblems are optional overrides. The full description remains searchable. Seven controls use measured variants from `tools/art/geometry/reference`. Run `node tools/art/geometry/capture.mjs` after a gallery build to refresh those references. Check against the visual study when a specimen or reference sheet changes.

Run `node --test tools/presentation.test.mjs` after `npm run build` to check the artwork and try switching, navigating and searching in Chrome.

### Continuity

Choose a search result to see its drawing settle into the live phone. Afterlight carries the print in a short trail of particles. Draft uses the drawing's construction lines. Pages without a visible phone use a shorter transition to their heading. Switch opens on On and Rating opens on Rated to match their prints.

Use the back arrow, Escape or browser Back to return to the same query, group and tile. Reversing mid-flight follows the same path. The gallery remembers up to 32 recent search positions in the current tab, cleared on reload. Direct links keep their usual starting state. Reduced motion skips the animation.

[Continuity](../../site/lib/continuity.ts) coordinates the existing search dialog, Astro history and Flutter's reported bounds. The [renderer](../../site/lib/flight.js) samples just the selected print and draws on one temporary canvas cropped to the path. Only the last drawing is cached for the return. The [Continuity study](../studies/continuity.md) shares that renderer and adds slow motion and replay for review.

The gallery uses the [motion tokens](../../specs/foundations/motion.md) for search.
A phone enters over `routeEnter` plus one `stagger` (280 ms) and returns over
`routeEnter` (240 ms). A heading uses `routeEnter` and `routeExit` (240 and 200 ms).
The study and component previews keep their own timing. When measuring responsiveness,
include the wait for the live view and the time to restore focus. The animation
duration alone excludes both. These changes apply to the gallery. Flutter apps
need no migration.

Try **Schedule requests**, open search again and choose **Workshop desk**.
Back should restore the first design with the second query and card selected.
The [editor](../../site/lib/playground/library.ts) checks its browser history entry
before applying an asynchronous load so it cannot rewrite the page just returned to.

Run `node --test tools/continuity.test.mjs` after building the gallery with Flutter. This exercises both presentations, interrupted navigation, keyboard search, mobile layout and reduced motion in Chrome.

### Afterlight

The gallery chooses a random subject from the eight in `lib/afterlight/catalog.ts` on each page visit. It remembers the last choice in the tab to avoid an immediate repeat. Switching presentation or changing a device keeps the current subject. The Lab retains its own experiments.

The main search page holds Signature for five seconds, moves into a scene over 3.75 seconds, holds the moving scene for seven seconds, then reverses the transition. Each return to Signature starts the next five-second hold. The loop follows gallery order, pausing while the search dialog is open or the tab is hidden. Reduced motion, the still renderer and `?release=off` keep Signature in place. A `?backdrop=` override pins one drawing.

Willow, Passage and Northern Lights use the full width of the canvas. On ultrawide displays only the scenery beyond the central subject expands. Scenes use 65% opacity on the main search page and 50% elsewhere in the gallery. Signature has its own brightness.

On a component page with a hero, scroll down to release Signature into the subject. Scroll back to gather the name. To inspect that transition without the phone cards, open `field/index.html?backdrop=northern-lights` under the gallery base path. Append `#artwork` to open directly on the scene. The other subject names are `shorebreak`, `passage`, `willow`, `event-horizon`, `moon-jelly`, `totality` and `wish`. Saved links using `water`, `maple` and `hole` still work.

The worker builds only the selected subject. It prepares Signature origins only for pages with a transition. The GPU animates the uploaded points at up to 30 fps, or 20 fps below 650 CSS pixels. A hidden tab or a resting hero needs no animation. Reduced motion switches between still endpoints. Canvas 2D provides a still drawing when WebGL 2 is unavailable.

## Switches

These go in the address. The first block is read by an inline script in
`layouts/Demo.astro` before the first paint.

| Switch | What it does | Read in |
|---|---|---|
| `?theme=light\|dark` | theme of the components | `layouts/Demo.astro` |
| `?presentation=afterlight\|draft` | gallery art and search illustrations | `lib/presentation.ts` |
| `?dir=rtl` | reading direction | `layouts/Demo.astro` |
| `?glass=solid` | glass off | `layouts/Demo.astro` |
| `?adapt=off` | glass keeps the page theme | `layouts/Demo.astro` |
| `?guard=0..1` | text guard on glass | `layouts/Demo.astro` |
| `?t=<n>` | holds the canvas still | `layouts/Demo.astro` |
| `?redlines=on` | redlines open | `layouts/Demo.astro` |
| `?act=<n>` | starts on that variant | `layouts/Demo.astro` |
| `?density` `?radius` `?card` `?material` `?motion` | the system's axes | `layouts/Demo.astro` |
| `?text=<scale>` | text size | `layouts/Demo.astro` |
| `?face=open` | the open typeface on specimens | `layouts/Demo.astro` |
| `?dots=canvas` | use the still canvas renderer | `lib/afterlight/backdrop.ts` |
| `?release=off` | keep Signature in place | `lib/afterlight/backdrop.ts` |
| `?reveal=off` | cards stand where they are | `styles/rise.css` |
| `?wheel=off` | the page's own wheel | `lib/wheel.ts` |
| `?hue=one` | one ramp for the water in the motion Lab | `lib/particles.ts` |
| `?shoot=off\|often` | shooting stars in the motion Lab | `lib/dots.ts` |
| `?startScene=event-horizon` | start the main search loop with Signature, then Event Horizon, then continue in gallery order | `lib/afterlight/cycle.ts` |
| `?backdrop=<subject>` | pin a drawing for still review on Search or select a subject on a gallery page | `lib/afterlight/catalog.ts` |
| `?edge=off` | no light round what is lit on a phone | `lib/edge-aura.ts` |
| `?size=<n>` | dot size in the motion Lab | `lib/dots.ts` |
| `?colours=<name>` | the dots' colours in the motion Lab | `lib/particles.ts` |
| `?tune=` `?tunepanel=` | retune capsules or panels | `layouts/Demo.astro` |
| `?fps=1` | loads the frame gauge for this page only | `lib/gauge.ts` |
| `?logo=<letter or name>` | which logo fan | `lib/head-logo.ts` |
| `?slow=on` | slow glass, lab glass only | `lib/lab-glass.ts` |
| `?wash=0..1` | how far scenes wash back, lab scenes only | `lib/lab-scenes.ts` |
| `?bg=` `?scheme=` | backdrop and glass scheme, lab front page only | `optional/lab/index.astro` |
| `?tilt` `?hole` `?shadow` `?grain` `?view` `?light` | black hole study | `lib/blackhole.ts` |
| `?habit` `?wind` `?leaves` `?wood` `?moon` `?seed` | maple study | `lib/maple.ts` |
| `?tilt` `?yaw` `?gap` `?outTilt` `?outYaw` `?most` | exploded view tuning | `lib/exploded.ts` |

`?hue` means two things. In the motion Lab, `?hue=one` colours the water. On the black
hole study, `?hue=blue` or `amber` colours the hole.

Most of these are written down only here and in comments in the files above.

## Lab pages

These are the owner's studies. They stay unless he says otherwise.

| Page | What it is |
|---|---|
| `lab/` | glass settings side by side |
| `lab/backdrops/` | glass samples over every kind of backdrop. The measuring tools use it |
| `lab/blackhole/` | the black hole backdrop behind a page |
| `lab/maple/` | the maple backdrop behind a page |
| `lab/motion/` | the gallery's ways of moving, each behind a switch |
| `lab/glass/` | the liquid glass drawn by the Flutter gallery |
| `lab/scenes/` | every scene in a phone, with its slots. Where scenes are looked at before a page uses one |
| `lab/when/` | ways to draw the usage cards. One was picked and is in use |
| `lab/exploded/` | the exploded view on the button, the switch and the date picker |

Open Lab in the masthead or search for a study by name. The Lab index also links to
Room, Parts, Search field study and Logo. The exploded study links its three examples.
The old Compose address redirects to Playground.

## Dev plumbing

- `tools/dev-endpoints.mjs` is loaded by `astro.config.mjs`. Under `npm run dev` it
  takes two posts: `__aura/decide` writes a pick to `specs/decisions.json`, and
  `__aura/review` writes a note or a certification to `reviews/<id>.md` and the spec.
  A built site has neither.
