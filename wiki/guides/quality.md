[Aura wiki](../index.md) · [Verification](verification.md) · [What drives the gallery](../sources.md)

# Review gallery quality

Open **Gallery quality** from Review in the [masthead](../reference/site.md#review-pages), from Board or through search. Each column represents one published catalog page. Select a check to narrow the list. Choose a page to inspect its evidence, open the relevant section or read its spec. The URL keeps the filters and selection. With focus in the page list, use the arrow keys to change pages or Home and End to jump to either end. Tab moves on to the details.

Choose **All pages** to find pages with no findings. Search by name, family or file path. Expand **Source files** for the relevant repository paths. Click a path to select it for copying. For [Foundations](foundations.md), this includes the lesson and interaction when present. For [components](components.md), look for the widget, specimen, test and optional example mappings. For [features](features.md), look for the definition, device preview and scenes.

For example, choose **Usage**, select **Components** and search for a component. If an alternative has no illustration, follow the link to **Not when**. Check whether the named replacement has a live specimen and a link in the Purpose list. Sometimes there is no replacement to show. Use [component guidance](components.md) to decide whether a change helps.

## What updates

- **Development.** With `npm run dev` running, the [watcher](../../tools/quality-watch.mjs) notifies the open dashboard when gallery inputs change, including uncommitted edits. It reads [the catalog](../../site/lib/quality.ts) again and requests an isolated build after edits settle. Chrome measures changed pages in the background. Ordinary page visits do not start scans.
- **Content.** The dashboard compares the wiki with the [same catalog generator](../../tools/wiki-catalog.mjs) used by the wiki command. After adding, editing or removing a spec or feature definition, run `npm run gallery:sync` to validate references and refresh the wiki. A content edit can be previewed immediately.
- **Generated sources.** Run `npm run gallery:refresh` after changing Flutter widgets, specimens or scene registrations. The [build record](../../tools/flutter-state.mjs) compares the Dart sources, fonts, shaders, web files and package manifests with the compiled bundle. A stale, missing or unverified preview leaves Chrome checks pending. If the indexes are current and only the build record is missing, `npm run gallery` is sufficient.
- **Static preview.** `npm run build` includes current catalog data and any matching local measurements. `npm run verify` and `npm run quality` also run the [Chrome scan](../../tools/quality-scan.mjs) and refresh the static report. A deployed copy reflects its build. It has no connection to your working tree.
- **Freshness.** A [source fingerprint](../../tools/quality-state.mjs) covers the relevant files. A mismatch hides old browser evidence. A new scan can reuse results for unchanged rendered markup, assets and Flutter bundle. Changes to embedded search data alone only require recalculating transfer size. If a check cannot finish, review the error from `npm run quality`. Make sure the [tool dependencies](../start.md#run-it) and Chrome are installed.

## Read the evidence

A clear check means the measured condition was met. Review items call for judgment. Issues are automated findings that need investigation. Pending checks have no current result. N/A means the page does not use that capability. The ratios count clear checks out of applicable pages. Certification remains a separate [owner decision](../workflow.md#status).

| Check | Evidence and scope |
|---|---|
| Artwork | The [print generator](../../tools/art/prints.mjs) distinguishes original, measured, traced and custom prints from the generic fallback. Source files identifies the drawing or image. A new dark golden can replace a fallback while the dev server is running. Check appearance in Draft and Afterlight separately. |
| Anatomy | Registered child widgets, published or study-only exploded models, and component slots in each feature scene. Layers without a model are review candidates. Inspect actual placements and variants on the page. |
| Usage | The same [usage rows](../../site/lib/use-rows.ts) that supply live examples. Missing lists and alternatives without a renderable target need a look. Spec-only components show text coverage. Foundation practice rules link to their example sections. |
| Accessibility | Component specs are checked for a dedicated heading. Chrome runs axe on the main content at 1440 × 900 in Afterlight with reduced motion and WCAG 2.0/2.1 A and AA tags. Inspect the rule and first affected selector. Test keyboard flow, Flutter semantics and other states manually. |
| Performance | Compare gzip bytes, authored elements in the main region and eager Flutter hosts against each page’s first local measurement. For saved designs, compare the editor and each document separately. Review increases over both 15% and 2 KiB for bytes, both 15% and 50 elements for markup, or any extra eager host. These indicators do not measure CPU, GPU or frame time. |

The baseline and latest report live in the ignored `.quality` directory. Use `npm run quality:baseline` only after reviewing and accepting a new reference for **all** pages. A fresh checkout establishes its own reference. Existing findings are advisory. A failed measurement fails the verification gate.

## Check contrast on glass

The dashboard checks the main content. It misses the sticky header, and axe can leave
contrast unresolved over images and filters. After `npm run build`, run the
[browser checks](../../tools/gallery-desktop.test.mjs) against the local build.

```sh
node --test --test-name-pattern='exploded.*contrast' tools/gallery-desktop.test.mjs
```

Open **Segmented control**, move between **Stage** and **Exploded** in both directions
and open search over the white drawing. Check selected and inactive sections, focus,
the narrow icon row and filter names. Try both presentations, dark components and
solid glass. Sample the background under each label with the foreground hidden,
including the selection thumb, and blend translucent ink over that pixel. Aim for
at least 4.5:1 for ordinary text and 3:1 for essential icons and large text per
[Aura accessibility](../../specs/foundations/interaction-and-accessibility.md).
The [glass roles](../chrome/contract.md) apply to gallery controls. Flutter apps
need no migration.

## Check which page a design opens

A [feature design](features.md#explore-a-flow-before-implementation) may have both an editable document and a review bench. For example, select **All pages**, choose **Performance** and find **Swap and cover**. **Open Playground** opens the editable design. **Open bench** opens the [Schedule bench](../../site/pages/features/schedule/requests/index.astro). Both share the [catalog ID](../../site/lib/print-id.ts) `schedule-requests`. The [scanner](../../tools/quality-scan.mjs) visits both destinations, so its page count can exceed the catalog count.

The [comparison keys](../../tools/quality-state.mjs) keep three independent histories.

| Key | Measurement |
|---|---|
| `bench:schedule/requests` | Bench HTML, authored elements and eager Flutter views |
| `playground:editor` | Shared editor HTML, [statically imported JavaScript](../../tools/quality-scripts.mjs), authored elements and eager Flutter views |
| `playground:schedule/requests` | Compressed size of the [design document](../../features/schedule/requests/design.json) served from the Playground library |

An editor increase appears once above the dashboard. A document or bench increase appears in the corresponding design’s details. JavaScript counts include each local entry script and static dependency once. Dynamic imports, Flutter runtime downloads, fonts and images fall outside that figure. Earlier ID-only design baselines did not record which destination they measured. The first scan preserves those entries and starts each new history separately. Other pages retain their existing comparisons.

## Measure component interactions

After `npm run gallery` and `npm run build`, run [the interaction benchmark](../../tools/gallery-performance.mjs) in local Chrome. Pass an earlier built directory to interleave three runs per build. Capture standard error separately for progress. The JSON includes the browser version, renderer, medians and individual samples.

```sh
node tools/gallery-performance.mjs /path/to/earlier/dist --check > /tmp/aura-interactions.json
node tools/gallery-performance.mjs --runs 1 --cpu 4 > /tmp/aura-slowdown.json
node tools/gallery-performance.mjs /path/to/earlier/dist --materials --isolated --cpu 4 > /tmp/aura-materials.json
node tools/gallery-performance.mjs /path/to/earlier/dist --materials --shaders --cpu 4 > /tmp/aura-delivery.json
node --test tools/gallery-dock.test.mjs tools/view-pool.test.mjs
```

- At 1440 × 900 and 2× device scale, exercise the real Switch and Date picker in Flat and Glass. Count mounted views at Stage readiness. Compare first and repeat taps and verify that the selected pixels change. Time the switch to Glass, both directions of the theme wipe and initial and repeat trips between Variants and Use it when.
- `--materials` starts in Flat, checks two taps, then measures Glass, Flat and Glass again through the real picker. Run with plain preview first, then add `--isolated` to serve both releases with the [development headers](../reference/gallery.md#rendering-on-a-worker). For Wasm, `threaded` records whether the loader allowed the raster worker. [View tests](../../tools/view-pool.test.mjs) check the actual worker across navigation.
- A short main-thread task can coincide with a busy raster worker. Compare the scene after each change, including reversals, reduced motion and keyboard selection. The dock can finish before the new pixels arrive. Keep the previous frame visible until the next one is ready.
- Compare `firstGap` from the press to the first compositor draw with `laterGap`, the largest interval between subsequent draws. A zero later interval means there was no second draw inside the measurement window. A moving dock can keep Chrome drawing throughout a long Flutter task.
- Open an individual sample to investigate `task`. Its start relative to the press is `taskStart`, which can be negative for the input task. Within that task, `flutterCallback` counts time in callbacks attributed to the Flutter app and `skwasmCallback` counts callbacks attributed to the Skwasm library. They include synchronous waits. Overlapping time counts once, with Skwasm taking precedence. Other work stays unattributed. Worker time is outside this scope. Compare individual samples because the medians can come from different tasks.
- Times are milliseconds. `sinceReady` measures how soon the input followed Stage readiness. `delay` measures pointer dispatch. `paint` is the longest Event Timing duration for that press, with zero denoting no event at the browser’s 16 ms reporting threshold. `drawn` measures time from pointer down to the first compositor frame following a Flutter frame **after release** for a tap, a rebuild for an appearance change or a ready selected phone for navigation. It estimates a visible update. The probe separately checks the selected pixels after each tap. `settled` also includes the intentional dock, theme or scroll motion.
- For a tap, inspect at least the first 150 ms of motion. `gap` includes intervals between renderer compositor draws, even when Chrome reports no drop. `drops` counts unique frame identifiers and `dropSignals` includes repeated reports for the same frame. When a gap appears, inspect the surrounding raster tasks and missing tiles before attributing it to script or an idle frame.
- `--check` returns a failure if a current median exceeds 50 ms for a renderer task or 33 ms between compositor frames, including the first interval after input. Inspect dropped frames and individual runs too. Repeat on Safari and slower hardware before adopting these as release gates. CPU throttling approximates slower script execution and does not model a device GPU.
- Review [the loading policy](../../site/lib/scene-loading.ts) from direct entry, [search](../../site/lib/continuity.ts) and a [feature](../../site/lib/preview/passage.js). Check the centre and neighbouring phones throughout a cold jump and after retargeting. Change material or theme while away and verify the selection, focus and latest appearance on return. Keep glass, device scale and full motion enabled. Exercise reduced motion and keyboard navigation separately.
- Hold a control for longer than the one-second idle delay. Only Stage should be mounted until release. The [view tests](../../tools/view-pool.test.mjs) check this and selection on return. The [dock tests](../../tools/gallery-dock.test.mjs) check that changing the phone theme leaves an unchanged [edge glow](../../site/lib/edge-aura.ts) intact and that a new set of dot colours replaces its texture.

## Measure the first glass frame

Run the [shader probe](../../tools/gallery-shaders.mjs) separately from the interaction checks. It instruments WebGL 2 in local Chrome with single-threaded Skwasm. Its wrappers affect timing. Keep the page, motion, backdrop and device scale the same in both builds.

```sh
node tools/gallery-performance.mjs /path/to/earlier/dist --shaders --fresh --runs 3 > /tmp/aura-glass.json
```

- Compare a direct Glass visit and the first change from Flat for Switch and Date picker. `ready` is always measured from navigation. `submitted` and `transferred` start at navigation for Glass and at the material press for Flat. They mark the first draw with the lens program and the transfer of a bitmap drawn by that lens canvas. The display may present it later. A fallback can make Stage ready before glass arrives.
- Combine `--materials --shaders` for a separate single-threaded diagnostic with the same two taps and three material choices as the regular benchmark. Each material row lists `stageFrames` with the elapsed time from the choice and whether the transferred bitmap contains a lens. Compare the first Stage transfer (`stageTransfer`) with the first matching one (`transferred`). A non-lens frame can be the loading fallback on the way to Glass. A return to Flat should finish without a lens. Check the actual pixels too. The [dock test](../../tools/gallery-dock.test.mjs) checks the final scene after rapid changes.
- `programs` and `characters` count lens fragments used through that transfer and their combined source length. `compile` and `link` sum synchronous calls and status queries through each variant's first submission. The per-sample `variants` list continues for 400 ms after transfer to catch later coverage programs. Compare matching variants and inspect individual values for outliers. Older reports measured only the first variant.
- `--fresh` launches Chrome with a new profile for each trial. With the default settings trials use fresh contexts within one browser. Neither mode clears the OS graphics driver cache. Keep the first observation from an unfamiliar GPU separate from repeated trials. A browser process restart alone cannot establish a cold driver time. The shader probe runs on the main thread and cannot instrument an isolated worker.
- Confirm the selected label, clear background, cut corners, shadows and joined lenses in both Chrome and WebKit, including a press and a fractional scale. Check the first interaction with the [regular benchmark](#measure-component-interactions) and the fallback with the [Flutter glass tests](glass.md#verify-the-result).

## Measure Playground interaction

After `npm run build`, run `node tools/playground-performance.mjs`. To compare a change, first copy the previous `dist` to a separate folder outside the project. After rebuilding, pass that folder as the final argument. The [probe](../../tools/playground-performance.mjs) alternates builds in fresh Chrome contexts on the same machine. It opens Schedule Requests, Schedule Cover and Equipment reservations Workshop desk five times per build.

Compare median page load and the first frame with both the saved design and Flutter host ready. Layer selection measures synchronous click handling, its 95th percentile and the time to the next animation frame. The memory columns show JavaScript and browser embedder heap use after garbage collection, initially and after repeated selections. They exclude much of the browser’s process and GPU memory. Keep other browser work idle during comparisons. Treat timings as local evidence.

Use `node --test tools/playground.test.mjs` to check editing, focus, preview and [State studio](../reference/gallery.md#try-screen-states) independently. To reproduce a browser issue against an earlier build, set `PLAYGROUND_BUILD` to the frozen directory. The [rebuild exercises](../../tools/playground.test.mjs) enter fixed sequence rail captions before binding table rows. When comparing an older saved design to a rebuild, they require the declared initial value for each omitted [backward-compatible property](../../site/lib/playground/catalog.ts).

## Check the dashboard itself

After `npm run quality`, run `node --test tools/quality.test.mjs`. The [dashboard tests](../../tools/quality.test.mjs) compare coverage to search, check links and thresholds, then exercise filters, keyboard selection, navigation and stale results in Chrome. For live refresh, leave a filtered view open in development while editing a usage list. Confirm the evidence changes, the selection survives and the Chrome status returns to checked.
