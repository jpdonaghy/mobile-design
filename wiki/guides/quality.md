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

A page can pass the size check and still pause on the first tap. Profile the release build with motion on. Start at Switch and Date picker, then compare a direct load with an arrival from [search](../../site/lib/continuity.ts) or a [feature](../../site/lib/preview/passage.js). The latter paths can mark variant tiles lazy before the page arrives.

1. Count the mounted Flutter surfaces when the [stage](../../site/components/Room.astro) first reports ready. Measure first input and a repeat separately. Check that the switch changes or the calendar accepts the day.
2. Change Flat to Glass, then Day to Night and back. Record the input delay, longest main-thread task and longest gap between compositor frames as separate measurements. The [environment](../../packages/aura_gallery/lib/src/environment.dart) reaches all listening [views](../../packages/aura_gallery/lib/src/gallery_app.dart). Offscreen views can affect the visible one.
3. Compare the first trip to Variants or Use it when with a return trip. Check the [observer margin](../../site/lib/aura-views.ts) and whether a [usage reel](../../site/components/UseReel.astro) brings in a whole row. In local trials, mounting everything up front slowed changes on Stage. Waiting for the first visible pixel moved work into the [section transition](../../site/lib/preview/section-travel.js). Check both paths before changing the loading policy.

Read the computed duration in the built page. The optimizer can express a millisecond token in seconds. The [duration reader](../../site/lib/choreography.ts) handles both units. The [dock](../../site/lib/dock.ts) currently reads its own token with `parseFloat`, so its release timing can differ from development.

## Measure Playground interaction

After `npm run build`, run `node tools/playground-performance.mjs`. To compare a change, first copy the previous `dist` to a separate folder outside the project. After rebuilding, pass that folder as the final argument. The [probe](../../tools/playground-performance.mjs) alternates builds in fresh Chrome contexts on the same machine. It opens Schedule Requests, Schedule Cover and Equipment reservations Workshop desk five times per build.

Compare median page load and the first frame with both the saved design and Flutter host ready. Layer selection measures synchronous click handling, its 95th percentile and the time to the next animation frame. The memory columns show JavaScript and browser embedder heap use after garbage collection, initially and after repeated selections. They exclude much of the browser’s process and GPU memory. Keep other browser work idle during comparisons. Treat timings as local evidence.

Use `node --test tools/playground.test.mjs` to check editing, focus, preview and [State studio](../reference/gallery.md#try-screen-states) independently. To reproduce a browser issue against an earlier build, set `PLAYGROUND_BUILD` to the frozen directory. The [rebuild exercises](../../tools/playground.test.mjs) enter fixed sequence rail captions before binding table rows. When comparing an older saved design to a rebuild, they require the declared initial value for each omitted [backward-compatible property](../../site/lib/playground/catalog.ts).

## Check the dashboard itself

After `npm run quality`, run `node --test tools/quality.test.mjs`. The [dashboard tests](../../tools/quality.test.mjs) compare coverage to search, check links and thresholds, then exercise filters, keyboard selection, navigation and stale results in Chrome. For live refresh, leave a filtered view open in development while editing a usage list. Confirm the evidence changes, the selection survives and the Chrome status returns to checked.
