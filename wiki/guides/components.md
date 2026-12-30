[Aura wiki](../index.md) · [Component catalog](../catalog.md#components) · [Approved layout](../decisions/component-page.md)

# Add or update a component

**A spec creates the page. A specimen makes it live.** The specimen is a small Flutter example that defines the variants and states reviewers can try. The shared template supplies the phone frames, section links, scroll indicator, usage lighting, settings and links to related components.

## Change an existing page

| I want to change | Edit | Then |
|---|---|---|
| Name, summary, dependencies or usage text | The component’s linked Markdown spec in the [catalog](../catalog.md#components) | Run `npm run gallery:sync`. Check the page, search and [Gallery quality](quality.md). |
| A variant, state or caption | The Dart specimen | Run `npm run gallery:refresh`. Confirm the variant anchors and states. |
| Behavior, layout or accessibility | The spec, Flutter widget and test | Run its test, rebuild the live gallery and review both themes. |
| Which example appears in a phone | A scene pick or usage picture mapping | Run `node tools/gates.mjs scenes pieces`. Check the affected examples. |
| Where a component appears in **In the wild** | The [feature screen and its scene slots](features.md#connect-a-screen-to-its-components) | Check the link in both directions. There is no component-side list to maintain. |
| Exploded drawing or measurements | The component’s exploded model | Check every selectable part against the widget. |

For a certified component, record the reason for the change and return it to review. [Certification belongs to the owner](../workflow.md#status).

For a component with a glass form, follow [the Flutter glass guide](glass.md) to choose a shared primitive and verify that its backdrop and labels stay current during interaction.

## Add a component

1. Pick a stable hyphenated ID such as `date-picker`. Check the [catalog](../catalog.md) for conflicts. Choose the family folder and start with the [Date picker spec](../../specs/components/03-calendars-and-time/date-picker.md). Set `kind`, `family`, `name`, `summary`, `status: spec`, `size` and direct `deps`. See [front matter](../reference/specs.md#front-matter) for optional fields. Declare an ID once. Search and routing discover it.
2. Under `## Purpose` write a short `**Use when**` list and a `**Don't use when**` list. Link to the better component in each alternative when one exists. The gallery reads those links and draws the first referenced component with a specimen. The phone reel needs at least two examples in total.
3. Build the [widget](../../packages/aura/lib/src/components/date_picker/date_picker.dart), [specimen](../../packages/aura_gallery/lib/specimens/date_picker.dart) and [test](../../packages/aura/test/date_picker_test.dart). Replace hyphens with underscores in Dart paths. The public class is `AuraDatePicker` and the specimen file declares a top-level `specimen`. Choose the first variant deliberately. It is also the default illustration for usage examples. If you are only adding a spec, run `npm run gallery:sync`, review [unbuilt names](verification.md#diagnose-a-missing-section) and preview the text page with `npm run dev`.
4. Run the commands below from the repository root. Substitute the Dart filename and gallery ID for your component.

```sh
npm run gallery:refresh
(cd packages/aura && ../../tools/flutter.sh test test/date_picker_test.dart)
npm run dev
```

Open [Date picker](http://localhost:4321/sub/path/components/date-picker/index.html). Try Stage, the variant pager and the section links. Compare visible children in **Inspect anatomy** with the current variant. Check usage examples, Related and Full spec. See [verification](verification.md) before sharing.

## Add detail only where it helps

| Extra | Worked example | If omitted |
|---|---|---|
| Show the component in a real scene | [Button scene pick](../../site/lib/scene-picks/button.json) | The specimen stands alone in the phone. |
| Choose a different variant for a case | [Date picker pictures](../../site/lib/use-pictures/date-picker.json) | The first variant of the relevant specimen appears. |
| Draw separate layers for inspection | [Badge model](../../site/lib/exploded-models/badge.ts) | The Exploded section and its link stay hidden. |
| Change the logical size of a full-screen example | `galleryScreen: [360, 720]` in the spec | The shared screen size applies. |

**Inspect anatomy** uses the visible Flutter children and direct component dependencies. Follow the public class naming convention so the [type generator](../../tools/specimens.mjs) can recognize each child. The surrounding scene is excluded. **Exploded** is a separate, authored illustration of the component’s parts. Keep its IDs aligned with `AuraPart`. Run `npm run pieces` for the list of optional work.

For the complete build and review process see the [builder brief](../reference/builder.md), [gallery contract](../reference/gallery.md#scenes) and [site reference](../reference/site.md#a-component-page).
