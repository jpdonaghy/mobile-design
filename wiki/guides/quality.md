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
| Performance | Compare gzip HTML bytes, authored elements in the main region and eager Flutter hosts against each page’s first local measurement. Review increases over both 15% and 2 KiB for HTML, both 15% and 50 elements for markup, or any extra eager host. These indicators do not measure CPU, GPU or frame time. |

The baseline and latest report live in the ignored `.quality` directory. Use `npm run quality:baseline` only after reviewing and accepting a new reference for **all** pages. A fresh checkout establishes its own reference. Existing findings are advisory. A failed measurement fails the verification gate.

## Check the dashboard itself

After `npm run quality`, run `node --test tools/quality.test.mjs`. The [dashboard tests](../../tools/quality.test.mjs) compare coverage to search, check links and thresholds, then exercise filters, keyboard selection, navigation and stale results in Chrome. For live refresh, leave a filtered view open in development while editing a usage list. Confirm the evidence changes, the selection survives and the Chrome status returns to checked.
