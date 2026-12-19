[Aura wiki](../index.md) · [Foundation catalog](../catalog.md#foundations) · [Verification](verification.md)

# Curate Foundations

Start with the change a reader should understand. An edit to the full reference, a change to the gallery demonstration and a change to a shared token have different audiences and checks.

## Find the right source

| Change | Source | What to check |
|---|---|---|
| Correct a rule, explanation or table | [Foundation spec](../catalog.md#foundations) | Read the full reference. Follow its links and try searching for the changed term. |
| Improve the headline, short rule or example links | [Shared Foundation exhibit](../../site/components/Foundation.astro) | Check the introduction, In practice links and next Foundation. |
| Change an interaction | [Exhibit components](../../site/components/foundations/) and [exhibit behavior](../../site/lib/exhibits.js) | Exercise the control with keyboard and pointer, change themes and respect reduced motion. |
| Edit the color wheel or type explorer | [Color](../../site/pages/foundations/color/index.astro) or [Typography](../../site/pages/foundations/typography/index.astro) | Verify the visualization against the generated tokens. Check text scaling. |
| Change a token or icon | The relevant Markdown table in the spec | Regenerate the outputs and check affected components. |

For example, changing a sentence in [Motion](../../specs/foundations/motion.md) only updates the reference. The explanatory sentence on the exhibit is in the shared template. A duration change flows into Flutter and CSS after regeneration.

## Add a Foundation

1. Create `specs/foundations/<id>.md` with `id`, `kind: foundation`, `name`, a plain-language `summary` and `status: spec`. Keep the ID distinct from component and feature IDs. Use meaningful second-level headings. A filename and an ID can differ, as in [Glass](../../specs/foundations/glass.md).
2. The [route collector](../../site/lib/specs.ts) builds the default exhibit, the reference page and its search record. The shared template uses the summary and links to sections. Start there. Run `npm run wiki:sync` and preview the result.
3. For an interactive lesson, give the reader one choice with a visible consequence. Reuse an exhibit when possible. Register the short title, lead, practice rule, real component IDs and exhibit in the shared template. A dedicated `site/pages/foundations/<id>/index.astro` takes precedence when an original layout is warranted. The full spec remains available.
4. Run `npm run build` and the [Foundation checks](verification.md#desktop-checks). Follow links to the reference and examples, then return through search.

## Regenerate a token or icon

Run only the generators the change needs.

```sh
npm run tokens
node tools/icons.mjs
node tools/gates.mjs tokens icons
```

The [token generator](../../tools/tokens.mjs) reads the Foundation tables and writes JSON, CSS and Dart. When adding a new token table, check its parser and output mappings. The [icon generator](../../tools/icons.mjs) reads iconography and the Flutter SDK. It updates the gallery’s glyph data and Dart enum. Review the generated diff and run `npm run gallery` to refresh live Flutter examples after Dart changes.

If a generated file looks wrong, correct the source table or generator. Follow the [Flutter package guide](../reference/flutter.md) for theme tests and [component maintenance](components.md) to review downstream examples.
