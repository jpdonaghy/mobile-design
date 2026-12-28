[Aura wiki](index.md) · [Catalog](catalog.md) · [Maintenance rules](schema.md)

# What drives the gallery

A change to one source can appear in several places. Use the first column to find the owner of a change and the second to see what to verify.

| Source | What depends on it | Evidence |
|---|---|---|
| [Specification](reference/specs.md) | The ID chooses the route. The summary feeds search. Dependencies determine layers and Related. Purpose lists become usage examples. | [Spec reader](../site/lib/specs.ts), [search items](../site/lib/items.ts), [usage examples](../site/lib/use-rows.ts) |
| [Flutter widget and specimen](guides/components.md) | The widget defines behavior. The specimen provides the variants, labels and states a reviewer can try. Widget bounds let the gallery identify visible children. | [Export generator](../tools/exports.mjs), [specimen generator](../tools/specimens.mjs), [bounds](../packages/aura_gallery/lib/src/component_bounds.dart) |
| [Foundation](guides/foundations.md) | A reference can change independently of an interactive exhibit. Token tables feed Flutter, JSON and CSS. | [Exhibit](../site/components/Foundation.astro), [token generator](../tools/tokens.mjs), [icons](../tools/icons.mjs) |
| [Feature definition](guides/features.md) | The screen list controls order. Scene slots identify the components to inspect. Device mappings choose which scene to show. | [Feature loader](../site/lib/features.ts), [scene generator](../tools/scenes.mjs), [device controls](../site/lib/preview/devices.js) |
| [Feature design](reference/feature-designs.md) | The optional bench tests a flow against facts, rules and gaps before a scene exists. | [Design registry](../features/index.ts), [checks](../tools/designs.mjs) |
| [Domain provenance](decisions/design-provenance.md) | Schedule’s bench traces display values, actions and hidden controls to the business evidence. The [Schedule adapter](../features/schedule/domain.ts) shares these sources with [Playground](reference/gallery.md#review-a-domain-binding). | [Facts and gaps](../features/schedule/requests/catalog.ts), [rules](../features/schedule/requests/rules.ts), [workflow](../features/schedule/requests/model.ts), [requirements](../features/schedule/requests/requirements.json), [decisions](../features/schedule/requests/decisions.ts) |
| [Presentation](reference/site.md#presentation-themes) | Search prints and the background can change while the same component remains on stage. | [Artwork](../tools/art/prints.mjs), [theme selection](../site/lib/presentation.ts), [desktop tests](../tools/gallery-desktop.test.mjs) |

## Resolve conflicting guidance

The [approved component layout](decisions/component-page.md) supersedes early phone and glass studies. Those studies retain their own controls and ports. Use [the current site](reference/site.md) for production behavior. An approved gallery layout says nothing about the certification status of an individual widget.

Use [the decision register](../specs/decisions.json) for open design questions and the [review workflow](workflow.md#status) for certification. Keep the wiki focused on the reasoning and the steps people need to repeat.
