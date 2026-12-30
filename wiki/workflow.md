[Aura wiki](./index.md)

# Project workflow

See [the wiki maintenance rules](schema.md) when changing how the project works. The [component layout](decisions/component-page.md) applies to every gallery specimen.

A design system: its specification, a Flutter reference implementation, and the gallery and
documentation site that shows every component live. The gallery is also where components are
reviewed and certified, by eye.

## Layout

```
specs/                   the specification, the source of truth; see wiki/reference/specs.md
  foundations/           tokens and rules: color, type, spacing, radii, motion, interaction
  components/<family>/   one spec per component; front matter holds id, status, deps
  decisions.json         what the owner has been asked and what he picked: the queue and the record
tokens/                  one token file; the Dart theme and the site's CSS are generated from it
packages/aura/           the Flutter reference implementation (package:aura)
packages/aura_gallery/   the Flutter web app the site embeds; see wiki/reference/gallery.md
  lib/specimens/         one specimen file per component
  lib/scenes/            whole phone screens made of real components
site/                    the gallery and docs (Astro, static)
  lib/scene-picks/       the scene and the place a component stands in
  lib/use-pictures/      the pictures under "Use it when" and "Not when"
  lib/exploded-models/   a component's parts, drawn apart
  decide/                one card per decision the owner is shown
  pages/lab/             the owner's studies; they stay unless he says otherwise
chrome/                  the gallery's own glass material and controls; see wiki/chrome/overview.md
features/                feature designs: a flow worked out as data before it is built; see
                         wiki/reference/feature-designs.md
tools/                   generators, the gates, the guard, screenshot and measuring scripts
reviews/                 the owner's review notes, one file per component
wiki/                    guides, reference, decisions and the component builder brief
```

## Rules that always hold

- **General purpose.** The project names no origin company, product, repository or ticket.
  `node tools/guard.mjs` enforces it and runs first in `npm run verify`. The names it looks for
  are in `tools/guard.local.json`, which is local and git-ignored; without that file it checks
  nothing and says so. The raw material this was built from stays outside the repository; only
  sanitized text comes in.
- **Specs lead.** Code follows the spec. If the spec is wrong or silent, fix the spec first.
- **Guide downstream adoption.** Every framework change includes [guidance for app and custom component authors](#downstream-adoption) in the same change.
- **Tokens only.** No literal color, size, radius, duration or type style in a component. Read
  the theme. The type family is a theme input; the licensed typeface is local and git-ignored.
- **Show, then say little.** A component's gallery page leads with the live component and its
  variants, then redlines, then when to use it and when not to. The written spec sits behind one
  link. Words on any gallery page are few and plain: short sentences, everyday words, no class
  names in running text, no design-system jargon, no dashes used as pauses, no "not X but Y" turns.
- **The gallery performs.** It is a showcase: every page has a showpiece that is live, playful and
  worth showing someone. Motion may open a page; it moves with weight, on one clock, without bounce
  or distortion, and holds still under reduced motion. A component with layers gets an exploded view:
  its pieces taken apart along one axis, each drawn whole with air round it, each named and
  selectable. Choosing a piece brings it to a still, flat stage where its redlines are drawn
  exactly. It is one drawing, it answers the hand everywhere, and nothing in it cuts. Components
  name their parts with `AuraPart` so the gallery can do it.
- **In a phone, in a row.** A rendered component is only ever shown inside a phone shaped card.
  A page's variants, and the cases it fits and does not, each stand in one, in a row the page's
  own scroll goes through: one phone in the middle, one each side. Where there is a scene (a
  whole screen made of real components) the component stands in it, lit. A component with no
  scene yet stands alone on the screen.
- **The site is dark.** Light and dark belong to the components shown on it, never to the site's
  own surfaces.
- **Done means certified.** A component is finished when the owner has certified it in the
  gallery, not when its tests pass.
- **Contradictions go to the owner, shown, a few at a time.** Do not settle a visible
  disagreement between sources yourself, and do not describe it in prose only: render the
  options side by side on the gallery's Decide page, at most five per batch, and only those
  blocking the next wave. Record the pick in `specs/decisions.json` (the queue and the record) and amend the spec.

## Downstream adoption

When changing a shared widget, primitive, token, theme, interaction or host contract, update the relevant consumer guide before review. Start from the [Flutter package](reference/flutter.md) or the affected foundation. Link the guidance from the place an adopter will look. For example, see [glass in custom components](guides/glass.md).

1. Identify affected consumers. Explain what updating Aura gives an existing app automatically and what custom implementations must do. State when no migration is needed. Keep Gallery-only behavior separate.
2. Show the smallest working example using the public API or link an existing one. Cover changed defaults, compatibility, fallbacks and migration steps where relevant.
3. Give a repeatable check and the expected result. Run it against the implementation. For visual or performance work, identify the device or renderer used and any remaining gaps.
4. Link the guidance and evidence in the review handoff. A builder working in an isolated checkout reports the adoption details. The integrator updates the wiki during harvest and runs [verification](guides/verification.md#choose-the-smallest-useful-check).

## Status

Each spec's front matter carries one `status`:

| Status | Means |
|---|---|
| `spec` | Specified, not built |
| `built` | Widget, specimen and test exist; gates pass |
| `review` | In the gallery, waiting on the owner |
| `certified` | The owner certified it; its golden is frozen |

A certified component has no "Reconciliation notes" section left: each note was merged into the
spec body, decided, or dropped. Changing a certified component needs a stated reason and goes
back to `review`.

`node tools/wave.mjs built <id...>` and `review <id...>` move a spec forward. Certifying is the
owner's: he does it in the gallery, and the dev server writes it, with his notes, to
`reviews/<id>.md`.

## The wave loop

Work moves in waves: five to eight components that do not depend on each other, taken in
dependency order (`deps` in front matter; foundations, then primitives, then upward).

1. **Prep.** Read the wave's specs. Resolve their reconciliation notes. Raise what needs the
   owner as decision cards.
2. **Build, in parallel.** `node tools/wave.mjs start <dir> <id...>` makes a checkout for each
   component in a folder outside the repository, as this tree is now, uncommitted work included.
   One `aura-builder` agent per checkout. It writes only its own files (below) and reports by its
   final message. A sweep across a family takes one checkout for several components:
   `<name>=<id>,<id>` in place of an id.
3. **Bring home.** `node tools/wave.mjs harvest <dir> <id...>`, then `node tools/exports.mjs` and
   `node tools/specimens.mjs`. Amend the specs with what the builders found wrong or silent.
4. **Gate.** `npm run verify`, then a review of the result against the spec before the owner
   sees it: every variant and every state, with the chosen and the focused ones opened by hand in
   the gallery. A golden cannot show what a click leaves behind: `npm run pictures -- press` does.
   A change to anything shared is checked by pictures of the pages it touches, taken before and
   after and compared (`npm run pictures -- take`, `compare`).
5. **Review.** `node tools/wave.mjs review <id...>`, then `npm run gallery`. The owner opens the
   room, tries every axis (palette, density, radius, card style, light and dark, reading
   direction, text size), then certifies or leaves notes in `reviews/<id>.md`.
6. **Certify.** Notes are fixed; on certification the golden is frozen and status flips.
7. **Clear up.** `node tools/wave.mjs clean <dir> <id...>`.

## Who does what

| Model | Work |
|---|---|
| Fable | Planning, token and theme design, primitive APIs, gallery design, contradiction triage, the review before the owner's |
| Opus 5.5 | Primitives; large components (`size: L`) |
| Sonnet 5.5 | Standard components, specimens, docs pages, reading passes |
| Haiku 5.5 | Mechanical sweeps: renames, front matter, link and guard checks |

## File ownership

A builder writes only these, for its component `<id>`:

```
packages/aura/lib/src/components/<id>/        the widget
packages/aura_gallery/lib/specimens/<id>.dart its specimen: the variants the gallery shows
                                              (hyphens in an id become underscores in file names;
                                              the file declares `final Specimen specimen = ...`)
packages/aura/test/<id>_test.dart             its test
```

Everything shared belongs to the orchestrator: tokens, theme, primitives, specs, the test and
gallery helpers, and every generated index (the package's export list, the specimen index, the
site's list). Indexes are generated, never edited by hand. Each builder works in its own checkout
(`tools/wave.mjs`), so nobody's half-written file breaks another's gates; the orchestrator brings
the files home, runs the gates on the whole and commits the wave when the owner asks. The
builder's brief is [Component builder](reference/builder.md).

What a component's page is made of, beyond what its builder writes, is the orchestrator's too:

| Piece | Where | How it is written |
|---|---|---|
| Its place in a scene | `site/lib/scene-picks/<id>.json` | [Flutter gallery](reference/gallery.md), Scenes and Overlays; `node tools/scenes.mjs --check` |
| Usage pictures | `site/lib/use-pictures/<id>.json` | the header of `site/lib/use-rows.ts` |
| Exploded model | `site/lib/exploded-models/<id>.ts` | `site/lib/exploded-types.ts`; part names are the widget's `AuraPart` ids |
| A decision card | `site/decide/<decision id>.astro`, and its entry in `specs/decisions.json` | `site/decide/types.ts` |

## Tests

Three kinds, and no others without a reason:

1. **Theme rules.** One file: the axes are independent, unknown palettes fall back, equal inputs
   give equal themes.
2. **One test per component.** The golden of its specimen sheet in light and dark, plus the few
   dimensions its spec states. Enforced once the component is certified.
3. **Logic, where there is logic.** Formatters, date policy, reducers, thresholds. `logic: true`
   in front matter marks the specs that have some.

The helpers are in `packages/aura/test/support/aura_tester.dart`. `expectSameParts` proves that
choosing something moves nothing.

## Commands

Start with [verification by task](guides/verification.md). Use `npm run gallery:refresh` after changing Flutter specimens or scene registrations. Use `npm run gallery:sync` for changes to specs and feature definitions. It checks references and refreshes the [catalog](catalog.md).

```sh
npm run dev       # the site, at http://localhost:4321/sub/path/index.html
npm run verify    # every gate in one run: the guard, generated files, both analyzers, the
                  # Flutter tests, every specimen loaded in a browser, the site's check, the build
npm run guard     # the origin guard alone
npm run board     # every spec by layer, size and status; add -- --next --loose for what is
                  # ready to build (without --loose it waits for certified deps)
npm run pieces    # which components still lack an exploded model or a place in a scene
npm run specnames # the classes specs name that the package does not have (specs/unbuilt.json)
npm run pictures  # -- take <name> [id...], compare <a> <b>, press <name> <id> <x> <y> [key...]:
                  # pictures of component pages from a frozen build, kept in .pictures/
npm run tokens    # regenerate tokens, Dart token files and site CSS from the foundation specs
npm run gallery   # build the Flutter bundle into site/public/flutter (needs Flutter 3.50.2+;
                  # tools/flutter.sh uses the SDK pinned in ./.flutter when there is one)
node tools/gates.mjs       # the gates: --list names them, --fast skips the slow ones, or name some
node tools/specimens.mjs   # regenerate the specimen index after adding a specimen file
node tools/exports.mjs     # regenerate the package's export list after adding a component
node tools/scenes.mjs      # regenerate the scene lists and check every scene pick
node tools/icons.mjs       # regenerate the icon names from the iconography spec
node tools/wave.mjs        # a wave's checkouts: start, harvest, built, review, clean
node tools/designs.mjs     # what each feature design's screens reach; --check is the gate
```

Every generator takes `--check`, which writes nothing and fails when a file on disk is stale.
